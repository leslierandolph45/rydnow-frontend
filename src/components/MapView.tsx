"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
import type { GeoJSONSource, Map as MLMap, Marker as MLMarker, StyleSpecification } from "maplibre-gl";
import { LocateFixed } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { bearing, fetchRoadRoute, metresBetween, straightRoute, type RoadRoute } from "@/lib/route";
import MapViewLeaflet, { ACCRA as L_ACCRA, type MapProps } from "./MapViewLeaflet";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
export const ACCRA = L_ACCRA;
export type { MapProps };
/** Fired by an external locate button (customer home) to centre the map on the customer. */
export const LOCATE_EVENT = "rn-map-locate";
type LL = { lat: number; lng: number };
type MaybeLL = { lat: number | null; lng: number | null } | null | undefined;
const ok = (p: MaybeLL): LL | null => (p && p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null);

// Free, no-key vector tiles from OpenFreeMap (OpenMapTiles / OpenStreetMap data).
const VECTOR_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron";
// An admin-configured raster tile URL (existing option) still wins.
const CUSTOM_TILES = process.env.NEXT_PUBLIC_MAP_TILE_URL || "";
const CUSTOM_ATTR = process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION || "&copy; OpenStreetMap contributors";

const BRAND = "#1739A8";
const NAVY = "#0B1E5B";
const GOLD = "#F5B000";

function styleFor(): string | StyleSpecification {
  if (!CUSTOM_TILES) return VECTOR_STYLE;
  return {
    version: 8,
    sources: { custom: { type: "raster", tiles: [CUSTOM_TILES], tileSize: 256, maxzoom: 19, attribution: CUSTOM_ATTR } },
    layers: [{ id: "custom", type: "raster", source: "custom" }],
  };
}

/** Soften the basemap so the route and markers stand out, Uber-style. */
function tuneStyle(map: MLMap) {
  if (CUSTOM_TILES) return;
  const set = (id: string, prop: string, value: unknown) => {
    try {
      if (map.getLayer(id)) map.setPaintProperty(id, prop as never, value as never);
    } catch {
      /* layer differs between style versions */
    }
  };
  set("background", "background-color", "#f3f4f6");
  set("park", "fill-color", "#e3efe0");
  set("landcover_wood", "fill-color", "#e3efe0");
  set("water", "fill-color", "#c9dcf2");
  set("waterway", "line-color", "#c9dcf2");
  set("building", "fill-color", "#e9ebef");
  set("highway_minor", "line-color", "#ffffff");
  set("highway_major_inner", "line-color", "#ffffff");
  set("highway_major_casing", "line-color", "#dfe3ea");
  set("highway_motorway_inner", "line-color", "#fdf6e3");
  for (const id of ["label_city", "label_town", "label_village", "label_other"]) {
    set(id, "text-color", "#5b6475");
    set(id, "text-halo-color", "#ffffff");
  }
}

function el(html: string, cls = "") {
  const d = document.createElement("div");
  d.className = cls;
  d.innerHTML = html;
  return d;
}

const pickupHtml = (label?: string) => `
  <div class="rn-mk rn-pickup" aria-label="${tr("Pickup")}">
    ${label ? `<div class="rn-label"><span class="rn-label-k">Pickup</span><span class="rn-label-v">${label}</span></div>` : ""}
    <div class="rn-dot rn-dot-pickup"><span></span></div>
    <div class="rn-stem"></div>
  </div>`;
const dropoffHtml = (label?: string) => `
  <div class="rn-mk rn-dropoff" aria-label="${tr("Drop-off")}">
    ${label ? `<div class="rn-label rn-label-dark"><span class="rn-label-k">Drop-off</span><span class="rn-label-v">${label}</span></div>` : ""}
    <div class="rn-sq"><span></span></div>
    <div class="rn-stem"></div>
  </div>`;
const stopHtml = (n: number, done: boolean) => `
  <div class="rn-stop ${done ? "rn-stop-done" : ""}" aria-label="${tr("Stop {n}", { n })}">${done ? "✓" : n}</div>`;
const disposalHtml = () => `<div class="rn-stop rn-disposal" aria-label="${tr("Disposal site")}">♻</div>`;
const meHtml = () => `<div class="rn-me" aria-label="${tr("You are here")}"><span class="rn-me-pulse"></span><span class="rn-me-dot"></span></div>`;
// Top-down motorbike with rider, pointing up (north) at heading 0. Rydnow riders ride motorbikes: never a car.
const bikeSvg = (size: number) => `
      <svg viewBox="0 0 40 64" width="${(size * 40) / 64}" height="${size}">
        <ellipse cx="20" cy="33" rx="12" ry="27" fill="rgba(11,30,91,.16)"/>
        <rect x="17" y="3" width="6" height="15" rx="3" fill="#111827" stroke="#fff" stroke-width="1.2"/>
        <rect x="17" y="46" width="6" height="15" rx="3" fill="#111827" stroke="#fff" stroke-width="1.2"/>
        <path d="M20 12v12" stroke="${NAVY}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M9 17.5c3.5-2.4 18.5-2.4 22 0" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
        <circle cx="8.6" cy="17.5" r="2" fill="${GOLD}"/><circle cx="31.4" cy="17.5" r="2" fill="${GOLD}"/>
        <path d="M13 25c0-3 14-3 14 0l-1.2 17c0 3.5-11.6 3.5-11.6 0z" fill="${NAVY}" stroke="#fff" stroke-width="1.4"/>
        <path d="M14.5 27.5c1.8-1.6 9.2-1.6 11 0l-.6 3.2h-9.8z" fill="${GOLD}"/>
        <rect x="14.6" y="32" width="10.8" height="8.5" rx="4" fill="#2a4fc4"/>
        <circle cx="20" cy="31.5" r="6.2" fill="#F1C9A5" stroke="#fff" stroke-width="1.4"/>
        <path d="M13.9 31.2a6.1 6.1 0 0 1 12.2 0c-1.5-1.2-3.6-1.8-6.1-1.8s-4.6.6-6.1 1.8z" fill="${BRAND}"/>
        <rect x="14.8" y="42.5" width="10.4" height="2.4" rx="1.2" fill="#ef4444"/>
      </svg>`;
const riderHtml = () => `
  <div class="rn-rider" aria-label="${tr("Rider")}">
    <div class="rn-rider-halo"></div>
    <div class="rn-rider-body">${bikeSvg(46)}</div>
  </div>`;
// Inner element is rotated: MapLibre owns the marker element's own transform.
const nearbyHtml = (heading?: number) => `<div class="rn-nearby" aria-label="${tr("Nearby rider")}"><div class="rn-nearby-body" style="transform:rotate(${heading ?? 0}deg)">${bikeSvg(32)}</div></div>`;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function MapView(props: MapProps) {
  const { t } = useT();
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!webglOk()) setFallback(true);
    setReady(true);
  }, []);
  if (!ready) return <div className="skeleton h-full w-full" aria-label={t("Loading map")} />;
  if (fallback) return <MapViewLeaflet {...props} />;
  return <VectorMap {...props} onFail={() => setFallback(true)} />;
}

function VectorMap({
  height = 280,
  pickup: rawPickup,
  dropoff: rawDropoff,
  disposal: rawDisposal,
  stops: rawStops,
  rider,
  me,
  heat,
  picker,
  fit = true,
  className = "",
  interactive = true,
  route: showRoute = true,
  labels,
  nearby,
  paddingBottom = 0,
  locateButton = true,
  onFail,
}: MapProps & { onFail: () => void }) {
  const { t: tt } = useT();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [located, setLocated] = useState<LL | null>(null);
  const markers = useRef<Record<string, MLMarker[]>>({});
  const riderMarker = useRef<MLMarker | null>(null);
  const riderAnim = useRef<number | null>(null);
  const riderLast = useRef<(LL & { heading: number }) | null>(null);
  const userMoved = useRef(false);
  const nearbyMarkers = useRef<Record<string, { marker: MLMarker; pos: LL; heading: number; anim: number | null }>>({});

  const pickup = ok(rawPickup);
  const dropoff = ok(rawDropoff);
  const disposal = ok(rawDisposal);
  const stops = (rawStops ?? []).map((s) => (ok(s) ? { ...ok(s)!, done: !!s?.done } : null)).filter((s): s is LL & { done: boolean } => !!s);
  const key = JSON.stringify([pickup, dropoff, disposal, stops, rider ? [rider.lat, rider.lng] : null, picker ? 1 : 0]);
  const routePts: LL[] = [pickup, ...stops, dropoff].filter((p): p is LL => !!p);
  const routeKey = routePts.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(";");
  const [road, setRoad] = useState<RoadRoute | null>(null);

  // Create the map once.
  useEffect(() => {
    if (!box.current) return;
    const start = picker?.initial ?? pickup ?? me ?? { lat: ACCRA[0], lng: ACCRA[1] };
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: styleFor(),
        center: [start.lng, start.lat],
        zoom: 14,
        maxZoom: 19,
        attributionControl: { compact: true },
        interactive,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      });
    } catch {
      onFail();
      return;
    }
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    mapRef.current = map;
    let loadedOnce = false;
    const failTimer = setTimeout(() => {
      if (!loadedOnce) onFail();
    }, 12000);
    map.on("style.load", () => {
      try {
        map.setProjection({ type: "mercator" });
      } catch {
        /* older styles */
      }
      tuneStyle(map);
    });
    map.on("load", () => {
      loadedOnce = true;
      clearTimeout(failTimer);
      map.addSource("rn-route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } } });
      map.addLayer({ id: "rn-route-casing", type: "line", source: "rn-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.95 } });
      map.addLayer({ id: "rn-route-line", type: "line", source: "rn-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": BRAND, "line-width": 5 } });
      map.addSource("rn-heat", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "rn-heat", type: "circle", source: "rn-heat", paint: { "circle-radius": ["get", "r"], "circle-color": ["get", "c"], "circle-opacity": ["get", "o"], "circle-blur": 0.6 } });
      setLoaded(true);
    });
    map.on("error", (e) => {
      // Tile hiccups are normal; only a style that never loads triggers the fallback (timer above).
      void e;
    });
    const moved = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) userMoved.current = true;
    };
    map.on("dragstart", moved);
    map.on("zoomstart", moved);
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);
    return () => {
      clearTimeout(failTimer);
      ro.disconnect();
      if (riderAnim.current) cancelAnimationFrame(riderAnim.current);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Road route.
  useEffect(() => {
    if (!showRoute || picker || routePts.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRoad(null);
      return;
    }
    let stop = false;
    setRoad(straightRoute(routePts));
    fetchRoadRoute(routePts).then((r) => {
      if (!stop) setRoad(r);
    });
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, showRoute, !!picker]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const src = map.getSource("rn-route") as GeoJSONSource | undefined;
    src?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: road?.coords ?? [] } });
    if (road) {
      map.setPaintProperty("rn-route-line", "line-dasharray", road.source === "straight" ? [0.2, 1.8] : [1, 0]);
    }
  }, [road, loaded]);

  // Markers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const clear = (k: string) => {
      markers.current[k]?.forEach((m) => m.remove());
      markers.current[k] = [];
    };
    const add = (k: string, lngLat: LL, node: HTMLElement, anchor: maplibregl.PositionAnchor = "bottom") => {
      const m = new maplibregl.Marker({ element: node, anchor }).setLngLat([lngLat.lng, lngLat.lat]).addTo(map);
      (markers.current[k] ??= []).push(m);
    };
    ["pickup", "dropoff", "stops", "disposal", "me", "nearby"].forEach(clear);

    const pickupLabel = labels?.pickup ? esc(labels.pickup) : "";
    const dropLabel = labels?.dropoff ? esc(labels.dropoff) : "";
    if (pickup && !picker) add("pickup", pickup, el(pickupHtml(pickupLabel)));
    stops.forEach((s, i) => add("stops", s, el(stopHtml(i + 1, s.done)), "center"));
    if (dropoff) add("dropoff", dropoff, el(dropoffHtml(dropLabel)));
    if (disposal) add("disposal", disposal, el(disposalHtml()), "center");
    const you = located ?? me;
    if (you && (!rider || located)) add("me", you, el(meHtml()), "center");
    // Nearby riders are drawn by the keyed effect below so they glide between updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loaded, labels?.pickup, labels?.dropoff, located, JSON.stringify(nearby ?? []), JSON.stringify(me ?? null)]);

  // Nearby riders: keyed by opaque key, glide smoothly between polls, removed when they leave.
  const nearbyKey = JSON.stringify(nearby ?? []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const store = nearbyMarkers.current;
    const seen = new Set<string>();
    (nearby ?? []).forEach((n, i) => {
      const k = n.key ?? `i${i}`;
      seen.add(k);
      const target = { lat: n.lat, lng: n.lng };
      const cur = store[k];
      if (!cur) {
        const heading = n.heading ?? 0;
        const marker = new maplibregl.Marker({ element: el(nearbyHtml(heading)), anchor: "center" }).setLngLat([n.lng, n.lat]).addTo(map);
        marker.getElement().style.opacity = "0";
        requestAnimationFrame(() => {
          marker.getElement().style.transition = "opacity .4s ease";
          marker.getElement().style.opacity = "1";
        });
        store[k] = { marker, pos: target, heading, anim: null };
        return;
      }
      const from = cur.pos;
      const dist = metresBetween(from, target);
      let heading = n.heading;
      if (heading == null) heading = dist > 8 ? bearing(from, target) : cur.heading;
      cur.heading = heading;
      const body = cur.marker.getElement().querySelector<HTMLElement>(".rn-nearby-body");
      if (body) body.style.transform = `rotate(${heading}deg)`;
      if (cur.anim) cancelAnimationFrame(cur.anim);
      cur.pos = target;
      if (dist < 1 || dist > 3000) {
        cur.marker.setLngLat([target.lng, target.lat]);
        return;
      }
      const t0 = performance.now();
      const dur = 1500;
      const marker = cur.marker;
      const step = (t: number) => {
        const f = Math.min(1, (t - t0) / dur);
        const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
        marker.setLngLat([from.lng + (target.lng - from.lng) * e, from.lat + (target.lat - from.lat) * e]);
        if (f < 1) cur.anim = requestAnimationFrame(step);
      };
      cur.anim = requestAnimationFrame(step);
    });
    Object.keys(store).forEach((k) => {
      if (seen.has(k)) return;
      if (store[k].anim) cancelAnimationFrame(store[k].anim!);
      store[k].marker.remove();
      delete store[k];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearbyKey, loaded]);

  useEffect(() => {
    const store = nearbyMarkers.current;
    return () => {
      Object.values(store).forEach((v) => {
        if (v.anim) cancelAnimationFrame(v.anim);
        v.marker.remove();
      });
      nearbyMarkers.current = {};
    };
  }, []);

  // Rider: smooth glide between updates, rotated to heading.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (!rider) {
      riderMarker.current?.remove();
      riderMarker.current = null;
      riderLast.current = null;
      return;
    }
    if (!riderMarker.current) {
      riderMarker.current = new maplibregl.Marker({ element: el(riderHtml()), anchor: "center", rotationAlignment: "map" }).setLngLat([rider.lng, rider.lat]).addTo(map);
      riderLast.current = { ...rider, heading: rider.heading ?? 0 };
      setRiderRotation(riderMarker.current, rider.heading ?? 0);
      return;
    }
    const from = riderLast.current ?? { ...rider, heading: 0 };
    const dist = metresBetween(from, rider);
    let heading = rider.heading;
    if (heading == null) heading = dist > 8 ? bearing(from, rider) : from.heading;
    riderLast.current = { lat: rider.lat, lng: rider.lng, heading };
    const marker = riderMarker.current;
    setRiderRotation(marker, heading);
    if (riderAnim.current) cancelAnimationFrame(riderAnim.current);
    if (dist > 2000) {
      marker.setLngLat([rider.lng, rider.lat]);
      return;
    }
    const t0 = performance.now();
    const dur = 1400;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      marker.setLngLat([from.lng + (rider.lng - from.lng) * e, from.lat + (rider.lat - from.lat) * e]);
      if (k < 1) riderAnim.current = requestAnimationFrame(step);
    };
    riderAnim.current = requestAnimationFrame(step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rider?.lat, rider?.lng, rider?.heading, loaded]);

  // Heat (rider demand screen).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const max = heat?.reduce((a, h) => Math.max(a, h.count), 1) ?? 1;
    (map.getSource("rn-heat") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: (heat ?? []).map((h) => {
        const f = h.count / max;
        return { type: "Feature", properties: { r: 30 + f * 50, c: f > 0.66 ? "#dc2626" : f > 0.33 ? GOLD : "#1F48D6", o: 0.28 + f * 0.3 }, geometry: { type: "Point", coordinates: [h.lng, h.lat] } };
      }),
    });
  }, [heat, loaded]);

  // Fit bounds.
  const fitKey = `${key}|${road?.coords.length ?? 0}|${paddingBottom}`;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || !fit || picker || userMoved.current) return;
    const pts: [number, number][] = [];
    if (pickup) pts.push([pickup.lng, pickup.lat]);
    stops.forEach((s) => pts.push([s.lng, s.lat]));
    if (dropoff) pts.push([dropoff.lng, dropoff.lat]);
    if (disposal) pts.push([disposal.lng, disposal.lat]);
    if (rider) pts.push([rider.lng, rider.lat]);
    road?.coords.forEach((c) => pts.push(c));
    if (!pts.length && me) pts.push([me.lng, me.lat]);
    if (!pts.length) return;
    try {
      // Never leave camera padding set: MapLibre adds it on top of fitBounds padding, which zooms small maps far out.
      map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
      const h = map.getContainer().clientHeight;
      const w = map.getContainer().clientWidth;
      const cap = (v: number, size: number) => Math.max(0, Math.min(v, Math.floor(size * 0.28)));
      if (pts.length === 1) map.easeTo({ center: pts[0], zoom: Math.max(map.getZoom(), 15), duration: 0, offset: [0, -paddingBottom / 2] });
      else {
        const b = pts.reduce((acc, p) => acc.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
        const top = labels?.pickup || labels?.dropoff ? 64 : 48;
        map.fitBounds(b, { padding: { top: cap(top, h), bottom: Math.min(36 + paddingBottom, Math.max(0, Math.floor(h - cap(top, h) - 90))), left: cap(40, w), right: cap(40, w) }, maxZoom: 16, duration: 0 });
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, loaded]);

  // Picker: report centre when the map stops moving.
  const pickCb = useRef(picker?.onMove);
  useEffect(() => {
    pickCb.current = picker?.onMove;
  });
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !picker) return;
    const h = () => {
      const c = map.getCenter();
      pickCb.current?.({ lat: c.lat, lng: c.lng });
    };
    map.on("moveend", h);
    return () => {
      map.off("moveend", h);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, !!picker]);

  const you = located ?? me;
  function locate() {
    const map = mapRef.current;
    if (!map) return;
    const go = (p: LL) => {
      setLocated(p);
      userMoved.current = true;
      map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 16), duration: 600, offset: [0, -paddingBottom / 2] });
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => go({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => you && go(you), { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 });
    } else if (you) go(you);
  }

  const locateRef = useRef(locate);
  locateRef.current = locate;
  useEffect(() => {
    if (locateButton) return;
    const h = () => locateRef.current();
    window.addEventListener(LOCATE_EVENT, h);
    return () => window.removeEventListener(LOCATE_EVENT, h);
  }, [locateButton]);

  return (
    <div className={`relative isolate overflow-hidden ${className}`} style={{ height }}>
      <div ref={box} className="rn-map h-full w-full" role="region" aria-label={tt("Map")} />
      {!loaded && <div className="skeleton absolute inset-0" aria-label={tt("Loading map")} />}
      {interactive && locateButton && (
        <button
          type="button"
          aria-label={tt("Centre on my location")}
          onClick={locate}
          style={{ bottom: 14 + paddingBottom }}
          className="absolute right-3 z-[5] flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-700 shadow-[0_4px_14px_rgba(11,30,91,.22)] ring-1 ring-black/5 transition active:scale-95"
        >
          <LocateFixed className="h-5 w-5" />
        </button>
      )}
      {picker && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-[6] -translate-x-1/2 -translate-y-full" aria-hidden>
          <div className="mx-auto mb-1.5 w-max whitespace-nowrap rounded-full bg-brand-900 px-3 py-1 text-xs font-bold text-white shadow-lg">{tt(picker.label ?? "") ?? tt("Move the map to set the pin")}</div>
          <div className="rn-mk mx-auto w-max">
            <div className="rn-dot rn-dot-pickup"><span></span></div>
            <div className="rn-stem"></div>
          </div>
        </div>
      )}
    </div>
  );
}

function setRiderRotation(marker: MLMarker, heading: number) {
  const body = marker.getElement().querySelector<HTMLElement>(".rn-rider-body");
  if (body) body.style.transform = `rotate(${heading}deg)`;
}
