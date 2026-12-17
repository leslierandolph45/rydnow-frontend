"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { LocateFixed } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
const LOCATE_EVENT = "rn-map-locate"; // same as MapView.LOCATE_EVENT
export const ACCRA: [number, number] = [5.6037, -0.187];
type LL = { lat: number; lng: number };
type MaybeLL = { lat: number | null; lng: number | null } | null | undefined;
const ok = (p: MaybeLL): LL | null => (p && p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null);

const CUSTOM_TILES = process.env.NEXT_PUBLIC_MAP_TILE_URL || "";

function pin(color: string, label: string) {
  return L.divIcon({
    className: "",
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    html: `<div aria-label="${tr(label)}" style="position:relative;width:34px;height:44px;filter:drop-shadow(0 6px 8px rgba(11,30,91,.35))">
      <svg viewBox="0 0 24 32" width="34" height="44"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill="${color}"/><circle cx="12" cy="12" r="4.6" fill="#fff"/></svg></div>`,
  });
}
const PICKUP = pin("#1739A8", "Pickup");
function stopIcon(n: number, done: boolean) {
  return L.divIcon({
    className: "",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div aria-label="${tr("Stop {n}", { n })}" style="width:30px;height:30px;border-radius:999px;background:${done ? "#16a34a" : "#fff"};border:3px solid ${done ? "#16a34a" : "#0B1E5B"};color:${done ? "#fff" : "#0B1E5B"};display:flex;align-items:center;justify-content:center;font:800 13px/1 Inter,system-ui,sans-serif;box-shadow:0 4px 10px rgba(11,30,91,.35)">${done ? "✓" : n}</div>`,
  });
}
const DROPOFF = pin("#F5B000", "Drop-off");
const DISPOSAL = pin("#0f8a5f", "Disposal");
function riderIcon(heading = 0) {
  return L.divIcon({
    className: "",
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `<div style="width:44px;height:44px;position:relative">
      <span style="position:absolute;inset:6px;border-radius:999px;background:rgba(245,176,0,.45)"></span>
      <div style="position:absolute;inset:4px;border-radius:999px;background:#0B1E5B;border:3px solid #FFC83D;display:flex;align-items:center;justify-content:center;transform:rotate(${heading}deg);box-shadow:0 6px 14px rgba(11,30,91,.45)">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#FFC83D" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M15 5h3l2.5 6M5.5 17 9 10.5h6l3.5 6.5M12 10.5 10.5 6H8"/></svg>
      </div></div>`,
  });
}

function Fit({ points, padding = 60 }: { points: LL[]; padding?: number }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    // Leaflet throws if a view change lands after the map was torn down (fast navigation); animation is off
    // for that reason and the call is guarded.
    try {
      if (points.length === 1) map.setView([points[0]!.lat, points[0]!.lng], Math.max(map.getZoom(), 15), { animate: false });
      else if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), { padding: [padding, padding], maxZoom: 16, animate: false });
    } catch {
      /* map already removed */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function Picker({ onMove }: { onMove: (c: LL) => void }) {
  const cb = useRef(onMove);
  useEffect(() => {
    cb.current = onMove;
  });
  const map = useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      cb.current({ lat: c.lat, lng: c.lng });
    },
  });
  return null;
}

/** Handles locate requests from the customer home's own button. */
function ExternalLocate({ me }: { me?: LL | null }) {
  const map = useMap();
  const meRef = useRef(me);
  meRef.current = me;
  useEffect(() => {
    const h = () => {
      const go = (p: LL) => map.setView([p.lat, p.lng], 16, { animate: true });
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => go({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => meRef.current && go(meRef.current), { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 });
      } else if (meRef.current) go(meRef.current);
    };
    window.addEventListener(LOCATE_EVENT, h);
    return () => window.removeEventListener(LOCATE_EVENT, h);
  }, [map]);
  return null;
}

function LocateButton({ me }: { me?: LL | null }) {
  const { t } = useT();
  const map = useMap();
  if (!me) return null;
  return (
    <button
      type="button"
      aria-label={t("Centre on my location")}
      onClick={() => map.setView([me.lat, me.lng], 16, { animate: true })}
      className="absolute bottom-4 right-3 z-[500] flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-700 shadow-lg ring-1 ring-line"
    >
      <LocateFixed className="h-5 w-5" />
    </button>
  );
}

export type MapProps = {
  height?: number | string;
  pickup?: MaybeLL;
  dropoff?: MaybeLL;
  /** Where the waste was disposed. Drawn in green, separate from a ride drop-off. */
  disposal?: MaybeLL;
  /** Intermediate stops, in order. `done` shows a green tick. */
  stops?: ({ lat: number | null; lng: number | null; done?: boolean } | null)[];
  rider?: (LL & { heading?: number }) | null;
  me?: LL | null;
  heat?: { lat: number; lng: number; count: number }[];
  picker?: { onMove: (c: LL) => void; initial?: LL | null; label?: string };
  fit?: boolean;
  className?: string;
  interactive?: boolean;
  /** Draw the route line between pickup, stops and drop-off (default true). */
  route?: boolean;
  /** Short labels shown above the pickup / drop-off markers, e.g. an address or "3 min". */
  labels?: { pickup?: string; dropoff?: string };
  /** Riders near the customer, when the API provides them. */
  nearby?: (LL & { heading?: number; key?: string })[];
  /** Space (px) covered by a bottom sheet, so fitted routes and controls stay visible. */
  paddingBottom?: number;
  /** Draw the map's own locate button (default true). The customer home draws its own, above the sheet. */
  locateButton?: boolean;
};

function nearbyIcon(heading?: number) {
  return L.divIcon({
    className: "",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div aria-label="${tr("Nearby rider")}" style="width:34px;height:34px;border-radius:999px;background:#0B1E5B;border:2.5px solid #FFC83D;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(11,30,91,.4);transform:rotate(${heading ?? 0}deg)">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#FFC83D" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(-90deg)"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M15 5h3l2.5 6M5.5 17 9 10.5h6l3.5 6.5M12 10.5 10.5 6H8"/></svg>
    </div>`,
  });
}

export default function MapViewLeaflet({ height = 280, pickup: rawPickup, dropoff: rawDropoff, disposal: rawDisposal, stops: rawStops, rider, me, heat, picker, fit = true, className = "", interactive = true, nearby, locateButton = true }: MapProps) {
  const { t } = useT();
  const pickup = ok(rawPickup);
  const dropoff = ok(rawDropoff);
  const disposal = ok(rawDisposal);
  const pk = pickup ? `${pickup.lat},${pickup.lng}` : "";
  const dk = dropoff ? `${dropoff.lat},${dropoff.lng}` : "";
  const dispK = disposal ? `${disposal.lat},${disposal.lng}` : "";
  const stops = (rawStops ?? []).map((s) => (ok(s) ? { ...ok(s)!, done: !!s?.done } : null)).filter((s): s is LL & { done: boolean } => !!s);
  const sk = stops.map((s) => `${s.lat},${s.lng}`).join("|");
  const route: [number, number][] = [pickup, ...stops, dropoff].filter((p): p is LL => !!p).map((p) => [p.lat, p.lng]);
  const fitPoints = useMemo(() => {
    const pts: LL[] = [];
    if (pickup) pts.push(pickup);
    stops.forEach((s) => pts.push(s));
    if (dropoff) pts.push(dropoff);
    if (disposal) pts.push(disposal);
    if (rider) pts.push(rider);
    if (!pts.length && heat?.length) heat.forEach((h) => pts.push(h));
    if (!pts.length && me) pts.push(me);
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pk, dk, dispK, sk, rider, heat, me]);
  const start = picker?.initial ?? pickup ?? me ?? { lat: ACCRA[0], lng: ACCRA[1] };
  const max = heat?.reduce((a, h) => Math.max(a, h.count), 1) ?? 1;
  return (
    <div className={`relative isolate overflow-hidden ${className}`} style={{ height }}>
      <MapContainer center={[start.lat, start.lng]} zoom={14} maxZoom={CUSTOM_TILES ? 19 : 16} zoomControl={false} scrollWheelZoom={interactive} dragging={interactive} touchZoom={interactive} doubleClickZoom={interactive} style={{ height: "100%", width: "100%" }} attributionControl>
        {CUSTOM_TILES ? (
          <TileLayer url={CUSTOM_TILES} attribution={process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION || t("&copy; OpenStreetMap contributors")} maxZoom={19} />
        ) : (
          <>
            <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}" attribution="Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors" maxZoom={16} />
            <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}" maxZoom={16} />
          </>
        )}
        {fit && !picker && <Fit points={fitPoints} />}
        {picker && <Picker onMove={picker.onMove} />}
        {route.length > 1 && (
          <>
            <Polyline positions={route} pathOptions={{ color: "#0B1E5B", weight: 9, opacity: 0.12 }} />
            <Polyline positions={route} pathOptions={{ color: "#1739A8", weight: 4, opacity: 0.9, dashArray: "1 8", lineCap: "round" }} />
          </>
        )}
        {stops.map((s, i) => (
          <Marker key={`${i}-${s.lat}-${s.lng}-${s.done}`} position={[s.lat, s.lng]} icon={stopIcon(i + 1, s.done)} keyboard={false} />
        ))}
        {pickup && !picker && <Marker position={[pickup.lat, pickup.lng]} icon={PICKUP} keyboard={false} />}
        {dropoff && <Marker position={[dropoff.lat, dropoff.lng]} icon={DROPOFF} keyboard={false} />}
        {disposal && <Marker position={[disposal.lat, disposal.lng]} icon={DISPOSAL} keyboard={false} />}
        {rider && <Marker position={[rider.lat, rider.lng]} icon={riderIcon(rider.heading)} keyboard={false} zIndexOffset={500} />}
        {(nearby ?? []).map((n, i) => (
          <Marker key={`nb-${n.key ?? i}`} position={[n.lat, n.lng]} icon={nearbyIcon(n.heading)} keyboard={false} zIndexOffset={300} />
        ))}
        {me && !rider && <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: "#fff", weight: 3, fillColor: "#1F48D6", fillOpacity: 1 }} />}
        {heat?.map((h, i) => (
          <Circle key={i} center={[h.lat, h.lng]} radius={350 + (h.count / max) * 900} pathOptions={{ stroke: false, fillColor: h.count / max > 0.66 ? "#dc2626" : h.count / max > 0.33 ? "#F5B000" : "#1F48D6", fillOpacity: 0.28 + (h.count / max) * 0.3 }} />
        ))}
        {locateButton ? <LocateButton me={me} /> : <ExternalLocate me={me} />}
      </MapContainer>
      {picker && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-[600] -translate-x-1/2 -translate-y-full" aria-hidden>
          <div className="mb-1 whitespace-nowrap rounded-full bg-brand-900 px-3 py-1 text-xs font-bold text-white shadow">{t(picker.label ?? "") ?? t("Move the map to set the pin")}</div>
          <svg viewBox="0 0 24 32" width="40" height="52" className="mx-auto drop-shadow-lg">
            <path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill="#1739A8" />
            <circle cx="12" cy="12" r="4.6" fill="#FFC83D" />
          </svg>
        </div>
      )}
    </div>
  );
}
