"use client";

import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { fetchAuthedBlob, errorMessage } from "@/lib/api";

/** Loads a proof photo through the API with the signed-in token. */
export function AuthedImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const { t } = useT();
  const [shot, setShot] = useState<{ src: string; url: string } | null>(null);
  const [failure, setFailure] = useState<{ src: string; message: string } | null>(null);
  const url = shot?.src === src ? shot.url : null;
  const err = failure?.src === src ? failure.message : null;

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    void fetchAuthedBlob(src)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setShot({ src, url: objectUrl });
      })
      .catch((e: unknown) => {
        if (!cancelled) setFailure({ src, message: errorMessage(e) });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (err) return <p className="text-sm text-red-700">{t(err)}</p>;
  if (!url) return <div className={`skeleton rounded-2xl bg-slate-100 ${className ?? "h-40 w-full"}`} aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element -- the bytes come from an authenticated API response
  return <img src={url} alt={alt} className={className ?? "h-44 w-full rounded-2xl object-cover"} />;
}
