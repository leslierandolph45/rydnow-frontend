// Road-following route geometry for the customer map.
// Uses the public OSRM demo server (free, no key). If it is slow or unavailable the map falls back to
// straight lines between the points, so the route is always drawn.

export type LL = { lat: number; lng: number };
export type RoadRoute = { coords: [number, number][]; distanceKm: number | null; durationMin: number | null; source: "road" | "straight" };

const OSRM = (process.env.NEXT_PUBLIC_ROUTING_URL || "https://router.project-osrm.org").replace(/\/+$/, "");
const cache = new Map<string, Promise<RoadRoute>>();

export function straightRoute(points: LL[]): RoadRoute {
  return { coords: points.map((p) => [p.lng, p.lat] as [number, number]), distanceKm: null, durationMin: null, source: "straight" };
}

export function fetchRoadRoute(points: LL[], signal?: AbortSignal): Promise<RoadRoute> {
  if (points.length < 2) return Promise.resolve(straightRoute(points));
  const key = points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(";");
  const hit = cache.get(key);
  if (hit) return hit;
  const path = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
  const url = `${OSRM}/route/v1/driving/${path}?overview=full&geometries=geojson&steps=false`;
  const job = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    signal?.addEventListener("abort", () => ctrl.abort());
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { code?: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
      const r = data.routes?.[0];
      if (data.code !== "Ok" || !r?.geometry?.coordinates?.length) throw new Error("no route");
      return { coords: r.geometry.coordinates, distanceKm: r.distance / 1000, durationMin: r.duration / 60, source: "road" as const };
    } catch {
      cache.delete(key); // try again next time
      return straightRoute(points);
    } finally {
      clearTimeout(timer);
    }
  })();
  cache.set(key, job);
  if (cache.size > 60) cache.delete(cache.keys().next().value as string);
  return job;
}

/** Initial bearing in degrees from a to b (0 = north). */
export function bearing(a: LL, b: LL): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function metresBetween(a: LL, b: LL): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
