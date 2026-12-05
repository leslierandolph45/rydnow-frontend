"use client";

import { Home, Landmark as LandmarkIcon, LocateFixed, MapPin, Search, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { GHANA_POST_RE } from "@/lib/format";
import type { PlaceResult, Point } from "@/lib/types";
import { Map } from "./Map";
import { useLocation, useQuery } from "./providers";
import { Button, Field, Input, Notice, Sheet, Skeleton } from "./ui";

export function PlaceField({ label, value, onPick, tone = "blue", placeholder }: { label: string; value: Point | null; onPick: (p: Point) => void; tone?: "blue" | "gold" | "stop"; placeholder: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left ring-1 ring-line hover:ring-brand-300" aria-label={`${label}: ${value?.address || placeholder}`}>
        <span className={`h-3 w-3 shrink-0 rounded-full ${tone === "gold" ? "bg-gold-400 ring-4 ring-gold-100" : tone === "stop" ? "border-[3px] border-brand-900 bg-white" : "bg-brand-700 ring-4 ring-brand-100"}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
          <span className={`block truncate text-[15px] font-semibold ${value ? "text-ink" : "text-muted/70"}`}>{value?.address || placeholder}</span>
          {value?.landmark && <span className="block truncate text-xs text-muted">Near {value.landmark}</span>}
        </span>
      </button>
      <PlacePicker open={open} onClose={() => setOpen(false)} title={label} initial={value} onPick={(p) => (onPick(p), setOpen(false))} />
    </>
  );
}

export function PlacePicker({ open, onClose, title, initial, onPick }: { open: boolean; onClose: () => void; title: string; initial: Point | null; onPick: (p: Point) => void }) {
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

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode("search");
    setQ("");
    setErr(null);
    setAddress(initial?.address ?? "");
    setLandmark(initial?.landmark ?? "");
    setGps(initial?.ghana_post_gps ?? "");
    setDirections(initial?.directions ?? "");
  }, [open, initial]);

  const results = useQuery(() => api.places.search(debounced), [debounced], { enabled: open && mode === "search" });
  const saved = useQuery(() => api.places.list(), [], { enabled: open });

  function pickResult(r: PlaceResult) {
    onPick({ address: r.address || r.name, lat: r.lat, lng: r.lng, landmark: r.landmark || (r.source === "landmark" ? r.name : ""), ghana_post_gps: r.ghana_post_gps, directions: r.directions });
  }
  function confirmPin() {
    const c = center ?? (initial?.lat != null ? { lat: initial.lat, lng: initial.lng! } : pos);
    if (!c) return setErr("Move the map to place the pin.");
    if (address.trim().length < 3) return setErr("Add a short description so the rider can find you, e.g. “Blue gate opposite Total, Madina”.");
    if (gps && !GHANA_POST_RE.test(gps.trim())) return setErr("GhanaPostGPS looks like GA-123-4567.");
    onPick({ address: address.trim(), lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)), landmark: landmark.trim(), ghana_post_gps: gps.trim().toUpperCase(), directions: directions.trim() });
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} label={title} footer={mode === "map" ? <Button block size="lg" onClick={confirmPin}>Use this point</Button> : undefined}>
      {mode === "search" ? (
        <div className="space-y-4 pb-3">
          <label className="flex h-14 items-center gap-2 rounded-2xl bg-surface px-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand-600">
            <Search className="h-5 w-5 text-muted" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a landmark or saved place" className="h-full flex-1 bg-transparent text-[16px] outline-none" aria-label="Search places" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!pos}
              onClick={() => {
                setCenter(pos);
                setAddress("My current location");
                setMode("map");
              }}
              className="flex h-14 items-center gap-2 rounded-2xl bg-brand-50 px-3 text-left text-sm font-semibold text-brand-800 disabled:opacity-50"
            >
              <LocateFixed className="h-5 w-5" /> {pos ? "Use my location" : denied ? "Location off" : "Finding you…"}
            </button>
            <button type="button" onClick={() => setMode("map")} className="flex h-14 items-center gap-2 rounded-2xl bg-gold-50 px-3 text-left text-sm font-semibold text-gold-700">
              <MapPin className="h-5 w-5" /> Choose on map
            </button>
          </div>
          {debounced.length > 0 && (
            <section aria-label="Search results">
              {results.loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              ) : results.data?.results.length ? (
                <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
                  {results.data.results.map((r) => (
                    <li key={`${r.source}-${r.id}`}>
                      <button type="button" onClick={() => pickResult(r)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                        {r.source === "saved" ? <Star className="h-5 w-5 text-gold-500" /> : <LandmarkIcon className="h-5 w-5 text-brand-600" />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{r.name}</span>
                          <span className="block truncate text-xs text-muted">{r.address}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Notice>
                  No match for “{debounced}”. Tap <b>Choose on map</b> and describe the spot — riders know local landmarks.
                </Notice>
              )}
            </section>
          )}
          {!debounced && (saved.data?.length ?? 0) > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-bold text-muted">Saved places</h3>
              <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
                {saved.data!.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => onPick({ address: s.address || s.name, lat: s.lat, lng: s.lng, landmark: s.landmark, ghana_post_gps: s.ghana_post_gps, directions: s.directions })} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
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
            <Map height={260} picker={{ onMove: setCenter, initial: center ?? (initial?.lat != null ? { lat: initial.lat, lng: initial.lng! } : pos), label: "Drag the map to the exact spot" }} me={pos} />
          </div>
          <Field label="Describe this place" htmlFor="pp-address">
            <Input id="pp-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Blue gate, Madina Zongo Junction" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Landmark (optional)" htmlFor="pp-landmark">
              <Input id="pp-landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Opposite Total" />
            </Field>
            <Field label="GhanaPostGPS (optional)" htmlFor="pp-gps">
              <Input id="pp-gps" value={gps} onChange={(e) => setGps(e.target.value.toUpperCase())} placeholder="GA-123-4567" autoCapitalize="characters" />
            </Field>
          </div>
          <Field label="Directions for the rider (optional)" htmlFor="pp-dir">
            <Input id="pp-dir" value={directions} onChange={(e) => setDirections(e.target.value)} placeholder="Second house after the church" />
          </Field>
          {err && <Notice tone="red">{err}</Notice>}
          <button type="button" onClick={() => setMode("search")} className="h-11 text-sm font-semibold text-brand-700">
            ← Back to search
          </button>
        </div>
      )}
    </Sheet>
  );
}
