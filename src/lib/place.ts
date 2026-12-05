// Turning a search hit into a booking point.
//
// Google suggestions have no coordinates until place details load. When that
// call fails (billing closed, timeout), the label used to be stored alone and
// the form still said "Choose your pickup point." OpenStreetMap hits from the
// same geo endpoints already carry coordinates in an id like
// "osm:5.681234,-0.163456:<label>", so those can be used without a second request.

import type { Point } from "./types";

export type PointKind = "pickup" | "dropoff" | "stop" | "place";

export type PlaceLike = {
  source?: string;
  id?: number | string;
  name?: string;
  address?: string;
  landmark?: string;
  directions?: string;
  ghana_post_gps?: string;
  lat?: number | string | null;
  lng?: number | string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
};

export type PlaceDetails = {
  available?: boolean;
  place?: {
    address?: string;
    lat?: number | string | null;
    lng?: number | string | null;
    latitude?: number | string | null;
    longitude?: number | string | null;
  } | null;
};

const OSM_ID = /^osm:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?):([A-Za-z0-9_-]*)$/;

export function unresolvedPointMessage(kind: PointKind = "pickup"): string {
  if (kind === "dropoff") return "We couldn't find that drop-off on the map. Pick it again or move the pin.";
  if (kind === "stop") return "We couldn't find that stop on the map. Pick it again or move the pin.";
  if (kind === "place") return "We couldn't find that place on the map. Pick it again or move the pin.";
  return "We couldn't find that pickup on the map. Pick it again or move the pin.";
}

const PICKUP_BANNERS = new Set(["Choose your pickup point.", "Choose where we should collect.", unresolvedPointMessage("pickup")]);
const DROPOFF_BANNERS = new Set(["Choose where you're going.", unresolvedPointMessage("dropoff")]);

export function finiteCoord(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function readCoords(input: { lat?: unknown; lng?: unknown; latitude?: unknown; longitude?: unknown } | null | undefined): { lat: number; lng: number } | null {
  if (!input) return null;
  const lat = finiteCoord(input.lat ?? input.latitude);
  const lng = finiteCoord(input.lng ?? input.longitude);
  if (lat == null || lng == null) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export function encodeOsmPlaceId(lat: number, lng: number, label: string): string {
  const clean = label.trim().replace(/\s+/g, " ");
  const token = btoa(Array.from(new TextEncoder().encode(clean), (b) => String.fromCharCode(b)).join(""))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `osm:${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}:${token}`;
}

export function coordsFromOsmId(id: unknown): { lat: number; lng: number } | null {
  const match = OSM_ID.exec(String(id ?? "").trim());
  if (!match) return null;
  return readCoords({ lat: match[1], lng: match[2] });
}

/** Coordinates already on the hit: lat/lng fields, or the ones packed into an OSM id. */
export function coordsOfResult(place: PlaceLike | null | undefined): { lat: number; lng: number } | null {
  if (!place) return null;
  return readCoords(place) ?? coordsFromOsmId(place.id);
}

function round6(n: number): number {
  return Number(n.toFixed(6));
}

function pointFrom(place: PlaceLike, coords: { lat: number; lng: number }, address?: string): Point {
  const label = (address || place.address || place.name || "").trim();
  return {
    address: label || "Pinned location",
    lat: round6(coords.lat),
    lng: round6(coords.lng),
    landmark: place.landmark || (place.source === "landmark" ? place.name || "" : ""),
    ghana_post_gps: place.ghana_post_gps || "",
    directions: place.directions || "",
  };
}

export type ResolvedPlace = { ok: true; point: Point } | { ok: false; error: string };

/**
 * Build a point the booking form will accept.
 * Details (Google) win when they include coordinates. Otherwise the hit's own
 * coordinates are used, including an OSM id. `alternatives` are other geo
 * results already carrying coordinates, used when a Google details fetch fails.
 */
export function resolvePickedPlace(place: PlaceLike, details?: PlaceDetails | null, alternatives: PlaceLike[] = [], kind: PointKind = "pickup"): ResolvedPlace {
  const fromDetails = details?.available ? readCoords(details.place) : null;
  if (fromDetails) {
    return { ok: true, point: pointFrom(place, fromDetails, details?.place?.address || place.address || place.name) };
  }
  const own = coordsOfResult(place);
  if (own) return { ok: true, point: pointFrom(place, own) };
  for (const alt of alternatives) {
    if (String(alt.id ?? "") === String(place.id ?? "")) continue;
    const coords = coordsOfResult(alt);
    if (coords) return { ok: true, point: pointFrom(alt, coords) };
  }
  return { ok: false, error: unresolvedPointMessage(kind) };
}

export function pickupChoiceError(point: Point | null | undefined, waste = false): string | null {
  if (readCoords(point)) return null;
  if (point?.address?.trim()) return unresolvedPointMessage("pickup");
  return waste ? "Choose where we should collect." : "Choose your pickup point.";
}

export function dropoffChoiceError(point: Point | null | undefined): string | null {
  if (readCoords(point)) return null;
  if (point?.address?.trim()) return unresolvedPointMessage("dropoff");
  return "Choose where you're going.";
}

export function stopChoiceError(point: Point | null | undefined, index: number): string | null {
  if (readCoords(point)) return null;
  if (point?.address?.trim()) return `We couldn't find stop ${index + 1} on the map. Pick it again or move the pin.`;
  return `Choose where stop ${index + 1} is, or remove it.`;
}

export function locationErrorKind(message: string | null | undefined): "pickup" | "dropoff" | "stop" | null {
  if (!message) return null;
  if (PICKUP_BANNERS.has(message)) return "pickup";
  if (DROPOFF_BANNERS.has(message)) return "dropoff";
  if (/^Choose where stop \d+ is, or remove it\.$/.test(message)) return "stop";
  if (/^We couldn't find stop \d+ on the map\./.test(message)) return "stop";
  return null;
}

export function stopErrorIndex(message: string | null | undefined): number | null {
  if (!message || locationErrorKind(message) !== "stop") return null;
  const match = message.match(/(\d+)/);
  return match ? Number(match[1]) - 1 : null;
}

/** Drop a pickup, drop-off, or stop banner once that point has coordinates. Other errors stay. */
export function clearedLocationError(
  current: string | null,
  update: { kind: "pickup" | "dropoff" | "stop"; point: Point | null; stopIndex?: number },
): string | null {
  if (!current || !readCoords(update.point)) return current;
  if (update.kind === "stop") return stopErrorIndex(current) === update.stopIndex ? null : current;
  return locationErrorKind(current) === update.kind ? null : current;
}
