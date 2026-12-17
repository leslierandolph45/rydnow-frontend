"use client";

import { Camera, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { prepareDisposalPhoto, proofGpsError, proofUploadMessage, LOW_ACCURACY_M } from "@/lib/waste";

import { useT } from "@/lib/i18n";
export type ProofShot = {
  photo: File;
  latitude: number;
  longitude: number;
  accuracy_m: number | null;
  captured_at: string;
};

type Fix = { latitude: number; longitude: number; accuracy_m: number | null };

function readFix(highAccuracy: boolean): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error(proofGpsError(null)));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy_m: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        }),
      (err) => reject(Object.assign(new Error(proofGpsError(err.code)), { code: err.code })),
      { enableHighAccuracy: highAccuracy, maximumAge: highAccuracy ? 0 : 60000, timeout: highAccuracy ? 8000 : 8000 },
    );
  });
}

/**
 * Live camera photo with a required GPS fix and the device time.
 * Used for loading a tricycle and for the disposal photo.
 */
export function ProofCapture({
  title,
  hint,
  submitLabel,
  testId,
  onSubmit,
}: {
  title: string;
  hint: string;
  submitLabel: string;
  testId: string;
  onSubmit: (shot: ProofShot, onProgress: (pct: number) => void) => Promise<void>;
}) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [capturedAt, setCapturedAt] = useState("");
  const [fix, setFix] = useState<Fix | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function locate() {
    setLocating(true);
    setGpsError(null);
    try {
      try {
        setFix(await readFix(true));
      } catch (first) {
        const code = first instanceof Error && "code" in first ? Number((first as { code?: number }).code) : 0;
        if (code === 2 || code === 3) setFix(await readFix(false));
        else throw first;
      }
    } catch (e) {
      setFix(null);
      setGpsError(e instanceof Error ? e.message : proofGpsError(null));
    } finally {
      setLocating(false);
    }
  }

  async function onFile(file: File) {
    setUploadError(null);
    setFix(null);
    try {
      const ready = await prepareDisposalPhoto(file);
      setPhoto(ready);
      setCapturedAt(new Date().toISOString());
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(ready);
      });
      await locate();
    } catch (e) {
      setPhoto(null);
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setUploadError(e instanceof Error ? e.message : "That photo could not be used.");
    }
  }

  async function send() {
    if (!photo || !capturedAt) return;
    if (!fix) {
      await locate();
      return;
    }
    setBusy(true);
    setUploadError(null);
    setProgress(0);
    try {
      await onSubmit({ photo, latitude: fix.latitude, longitude: fix.longitude, accuracy_m: fix.accuracy_m, captured_at: capturedAt }, setProgress);
      setProgress(100);
    } catch (e) {
      setUploadError(proofUploadMessage(e));
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3" data-testid={testId}>
      <div>
        <p className="font-bold">{t(title)}</p>
        <p className="text-sm text-muted">{t(hint)}</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="sr-only"
        data-testid={`${testId}-camera`}
        aria-label={t(title)}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onFile(file);
        }}
      />
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local camera preview
        <img src={preview} alt={t("Photo preview")} className="h-48 w-full rounded-2xl object-cover" />
      ) : (
        <Button type="button" block size="lg" variant="gold" onClick={() => inputRef.current?.click()}>
          <Camera className="h-5 w-5" />{" "}{t("Open camera")}</Button>
      )}
      {preview && (
        <button type="button" onClick={() => inputRef.current?.click()} className="text-sm font-semibold text-brand-700">{t("Take the photo again")}</button>
      )}
      {locating && <p className="text-sm text-muted">{t("Getting your location…")}</p>}
      {fix && (
        <p className="flex items-center gap-2 text-sm text-emerald-800">
          <MapPin className="h-4 w-4" />{" "}{t("Location attached")}{fix.accuracy_m != null ? t(" · about {round} m", { round: Math.round(fix.accuracy_m) }) : ""}
        </p>
      )}
      {fix && fix.accuracy_m != null && fix.accuracy_m > LOW_ACCURACY_M && (
        <Notice tone="gold">{t("GPS accuracy is about {round} m, which is rough. You can still send the photo. The office may review it.", { round: Math.round(fix.accuracy_m) })}</Notice>
      )}
      {gpsError && (
        <div className="space-y-2" data-testid={`${testId}-gps`}>
          <Notice tone="red">{t(gpsError)}</Notice>
          <Button type="button" size="sm" variant="secondary" onClick={() => void locate()} loading={locating}>{t("Try location again")}</Button>
        </div>
      )}
      {progress != null && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" data-testid={`${testId}-progress`} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-brand-700" style={{ width: `${progress}%` }} />
        </div>
      )}
      {uploadError && (
        <div className="space-y-2">
          <Notice tone="red">{t(uploadError)}</Notice>
          <Button type="button" size="sm" variant="secondary" data-testid={`${testId}-retry`} onClick={() => void send()} loading={busy}>{t("Try again")}</Button>
        </div>
      )}
      {photo && (
        <Button type="button" block size="lg" variant="success" data-testid={`${testId}-submit`} onClick={() => void send()} loading={busy} disabled={!fix || locating}>
          {t(submitLabel)}
        </Button>
      )}
    </div>
  );
}
