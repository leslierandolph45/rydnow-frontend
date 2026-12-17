"use client";

import { Home, Landmark as LandmarkIcon, LocateFixed, MapPin, Search, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { GHANA_POST_RE } from "@/lib/format";
import { coordsOfResult, resolvePickedPlace, type PointKind } from "@/lib/place";
import type { GeoPlaceResponse, PlaceResult, Point } from "@/lib/types";
import { Map } from "./Map";
import { useLocation, useQuery } from "./providers";
import { Button, Field, Input, Notice, Sheet, Skeleton } from "./ui";

import { useT } from "@/lib/i18n";
function newSession() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

function resultKey(r: PlaceResult) {
  return (r.name || "").trim().toLowerCase();
}

export function PlaceField({ label, value, onPick, tone = "blue", placeholder, kind = "place" }: { label: string; value: Point | null; onPick: (p: Point) => void; tone?: "blue" | "gold" | "stop"; placeholder: string; kind?: PointKind }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left ring-1 ring-line hover:ring-brand-300" aria-label={`${label}: ${value?.address || placeholder}`}>
        <span className={`h-3 w-3 shrink-0 rounded-full ${tone === "gold" ? "bg-gold-400 ring-4 ring-gold-100" : tone === "stop" ? "border-[3px] border-brand-900 bg-white" : "bg-brand-700 ring-4 ring-brand-100"}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{t(label)}</span>
          <span className={`block truncate text-[15px] font-semibold ${value ? "text-ink" : "text-muted/70"}`}>{value?.address || t(placeholder)}</span>
          {value?.landmark && <span className="block truncate text-xs text-muted">{t("Near {landmark}", { landmark: value.landmark })}</span>}
        </span>
      </button>
      <PlacePicker open={open} onClose={() => setOpen(false)} title={t(label)} initial={value} kind={kind} onPick={(p) => (onPick(p), setOpen(false))} />
    </>
  );
}

export function PlacePicker({ open, onClose, title, initial, onPick, kind = "place" }: { open: boolean; onClose: () => void; title: string; initial: Point | null; onPick: (p: Point) => void; kind?: PointKind }) {
  const { t } = useT();
  const [mode, setMode] = useState<"search" | "map">("search");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const { pos, denied } = useLocation();
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [gps, setGps] = useState("");
  const [directions, setDirections] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [addressLocked, setAddressLocked] = useState(false);
  const sessionRef = useRef(newSession());

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode("search");
    setQ("");
    setErr(null);
    setPicking(false);
    setAddressLocked(Boolean(initial?.address));
    setAddress(initial?.address ?? "");
    setLandmark(initial?.landmark ?? "");
    setGps(initial?.ghana_post_gps ?? "");
    setDirections(initial?.directions ?? "");
    sessionRef.current = newSession();
  }, [open, initial]);

  const results = useQuery(() => api.places.search(debounced), [debounced], { enabled: open && mode === "search" });
  const saved = useQuery(() => api.places.list(), [], { enabled: open });
  const google = useQuery(
    () => api.geo.autocomplete(debounced, pos, sessionRef.current),
    [debounced, pos?.lat, pos?.lng],
    { enabled: open && mode === "search" && debounced.length >= 2 },
  );

  useEffect(() => {
    if (!open || mode !== "map") return;
    const c = center ?? (initial?.lat != null && initial.lng != null ? { lat: initial.lat, lng: initial.lng } : pos);
    if (!c) return;
    const id = setTimeout(() => {
      api.geo.reverse(c.lat, c.lng).then((r) => {
        if (!r.available || !r.address) return;
        setAddress((prev) => (addressLocked ? prev : r.address));
        if (r.name && !addressLocked) setLandmark((prev) => prev || r.name);
      });
    }, 400);
    return () => clearTimeout(id);
  }, [open, mode, center, pos, initial, addressLocked]);

  const local = results.data?.results ?? [];
  const seen = new Set(local.map(resultKey));
  const googleResults = (google.data?.results ?? []).filter((r) => r.name && !seen.has(resultKey(r)));
  const merged: PlaceResult[] = [...local, ...googleResults];
  const searching = Boolean((results.loading && !results.data) || (debounced.length >= 2 && google.loading && !google.data && merged.length === 0));

  async function pickResult(r: PlaceResult) {
    setPicking(true);
    setErr(null);
    const id = String(r.id ?? "");
    let details: GeoPlaceResponse | null = null;
    // OSM ids already contain coordinates. Google needs a details call, then an OSM fallback.
    if (id && (r.source === "google" || !coordsOfResult(r))) {
      const session = sessionRef.current;
      details = await api.geo.place(id, session);
      if (r.source === "google") sessionRef.current = newSession();
    }
    let resolved = resolvePickedPlace(r, details, [], kind);
    if (!resolved.ok && r.source === "google") {
      const q = (r.address || r.name || "").trim();
      if (q.length >= 2) {
        const found = await api.geo.autocomplete(q, pos, sessionRef.current);
        resolved = resolvePickedPlace(r, details, found.results ?? [], kind);
      }
    }
    setPicking(false);
    if (!resolved.ok) {
      setErr(resolved.error);
      requestAnimationFrame(() => document.getElementById("place-search")?.focus());
      return;
    }
    onPick(resolved.point);
  }
  function confirmPin() {
    const c = center ?? (initial?.lat != null ? { lat: initial.lat, lng: initial.lng! } : pos);
    if (!c) return setErr(t("Move the map to place the pin."));
    if (address.trim().length < 3) {
      setErr(t("Add a short description so the rider can find you, e.g. “Blue gate opposite Total, Madina”."));
      requestAnimationFrame(() => document.getElementById("pp-address")?.focus());
      return;
    }
    if (gps && !GHANA_POST_RE.test(gps.trim())) {
      setErr(t("GhanaPostGPS looks like GA-123-4567."));
      requestAnimationFrame(() => document.getElementById("pp-gps")?.focus());
      return;
    }
    onPick({ address: address.trim(), lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)), landmark: landmark.trim(), ghana_post_gps: gps.trim().toUpperCase(), directions: directions.trim() });
  }

  function resultIcon(source: PlaceResult["source"]) {
    if (source === "saved") return <Star className="h-5 w-5 text-gold-500" />;
    if (source === "landmark") return <LandmarkIcon className="h-5 w-5 text-brand-600" />;
    return <MapPin className="h-5 w-5 text-brand-700" />;
  }

  return (
    <Sheet open={open} onClose={onClose} title={t(title)} label={t(title)} footer={mode === "map" ? <Button block size="lg" onClick={confirmPin}>{t("Use this point")}</Button> : undefined}>
      {mode === "search" ? (
        <div className="space-y-4 pb-3">
          <label className={`flex h-14 items-center gap-2 rounded-2xl bg-surface px-4 ring-1 focus-within:ring-2 ${err ? "ring-red-600 focus-within:ring-red-600" : "ring-line focus-within:ring-brand-600"}`}>
            <Search className="h-5 w-5 text-muted" />
            <input id="place-search" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setErr(null); }} placeholder={t("Search a street, place or landmark")} aria-invalid={err ? true : undefined} aria-label={t("Search places")} className="h-full flex-1 bg-transparent text-[16px] outline-none" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!pos}
              onClick={() => {
                setAddressLocked(false);
                setCenter(pos);
                setAddress("My current location");
                setMode("map");
              }}
              className="flex h-14 items-center gap-2 rounded-2xl bg-brand-50 px-3 text-left text-sm font-semibold text-brand-800 disabled:opacity-50"
            >
              <LocateFixed className="h-5 w-5" /> {pos ? t("Use my location") : denied ? t("Location off") : t("Finding you…")}
            </button>
            <button
              type="button"
              onClick={() => {
                setAddressLocked(Boolean(address.trim()));
                setMode("map");
              }}
              className="flex h-14 items-center gap-2 rounded-2xl bg-gold-50 px-3 text-left text-sm font-semibold text-gold-700"
            >
              <MapPin className="h-5 w-5" />{" "}{t("Choose on map")}</button>
          </div>
          {err && (
            <div role="alert">
              <Notice tone="red">{t(err)}</Notice>
            </div>
          )}
          {debounced.length > 0 && (
            <section aria-label={t("Search results")}>
              {searching ? (
                <div className="space-y-2">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              ) : merged.length ? (
                <>
                  <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
                    {merged.map((r) => (
                      <li key={`${r.source}-${r.id}`}>
                        <button type="button" disabled={picking} onClick={() => pickResult(r)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left disabled:opacity-60">
                          {resultIcon(r.source)}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{r.name}</span>
                            <span className="block truncate text-xs text-muted">{t(r.secondary ?? "") || r.address}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {merged.some((r) => r.source === "google") && (
                    <p className="mt-2 text-right text-[11px] font-medium tracking-wide text-muted" aria-label={t("Powered by Google")}>{t("Powered by Google")}</p>
                  )}
                </>
              ) : (
                <Notice>{t("No match for “{debounced}”. Tap", { debounced: debounced })}{" "}<b>{t("Choose on map")}</b>{" "}{t("and describe the spot — riders know local landmarks.")}</Notice>
              )}
            </section>
          )}
          {!debounced && (saved.data?.length ?? 0) > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-bold text-muted">{t("Saved places")}</h3>
              <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
                {saved.data!.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => {
                      const resolved = resolvePickedPlace({ ...s, source: "saved" }, null, [], kind);
                      if (!resolved.ok) {
                        setErr(resolved.error);
                        return;
                      }
                      onPick(resolved.point);
                    }} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                      {s.is_default ? <Home className="h-5 w-5 text-brand-700" /> : <Star className="h-5 w-5 text-gold-500" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{s.name}</span>
                        <span className="block truncate text-xs text-muted">{s.address}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-3 pb-3">
          <div className="-mx-5 overflow-hidden">
            <Map height={260} picker={{ onMove: setCenter, initial: center ?? (initial?.lat != null ? { lat: initial.lat, lng: initial.lng! } : pos), label: t("Drag the map to the exact spot") }} me={pos} />
          </div>
          <Field label={t("Describe this place")} htmlFor="pp-address">
            <Input id="pp-address" aria-invalid={!!err && /description/i.test(err) ? true : undefined} value={address} onChange={(e) => { setAddressLocked(true); setAddress(e.target.value); }} placeholder={t("e.g. Blue gate, Madina Zongo Junction")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Landmark (optional)")} htmlFor="pp-landmark">
              <Input id="pp-landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder={t("Opposite Total")} />
            </Field>
            <Field label={t("GhanaPostGPS (optional)")} htmlFor="pp-gps">
              <Input id="pp-gps" aria-invalid={!!err && /GhanaPostGPS/i.test(err) ? true : undefined} value={gps} onChange={(e) => setGps(e.target.value.toUpperCase())} placeholder={t("GA-123-4567")} autoCapitalize="characters" />
            </Field>
          </div>
          <Field label={t("Directions for the rider (optional)")} htmlFor="pp-dir">
            <Input id="pp-dir" value={directions} onChange={(e) => setDirections(e.target.value)} placeholder={t("Second house after the church")} />
          </Field>
          {err && <Notice tone="red">{t(err)}</Notice>}
          <button type="button" onClick={() => setMode("search")} className="h-11 text-sm font-semibold text-brand-700">{t("← Back to search")}</button>
        </div>
      )}
    </Sheet>
  );
}
