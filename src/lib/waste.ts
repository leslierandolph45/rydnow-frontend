// Waste pickup contract (8 Dec 2026, tricycle update).
// Field names follow the owner spec. If docs/waste-disposal-api.md on Rydnow4
// main uses different names, change them here and the call sites follow.
import { ApiError, errorMessage } from "./api.ts";
import { compressImageFile, documentExtension } from "./documents.ts";
import type { WasteProof, WasteTrip, WasteTripJob } from "./types.ts";

export type { WasteProof, WasteTrip, WasteTripJob };

export const WASTE_DESCRIPTION_MIN = 3;
export const WASTE_DESCRIPTION_MAX = 500;
export const MAX_DISPOSAL_BYTES = 6 * 1024 * 1024;
/** Disposal GPS farther than this from an approved site is suspicious once sites exist. */
export const DEFAULT_SITE_RADIUS_M = 300;
/** A proof this close to any pickup on the trip is suspicious. */
export const NEAR_PICKUP_M = 200;
/** GPS accuracy worse than this is suspicious. The photo is still accepted. */
export const LOW_ACCURACY_M = 200;

export const WASTE_CATEGORIES = [
  "household",
  "plastic_recyclables",
  "garden",
  "construction_debris",
  "e_waste",
  "bulky_items",
  "other",
] as const;

export type WasteCategory = (typeof WASTE_CATEGORIES)[number];

export const WASTE_CATEGORY_CHIPS: { value: WasteCategory; label: string }[] = [
  { value: "household", label: "Household" },
  { value: "plastic_recyclables", label: "Plastic" },
  { value: "garden", label: "Garden" },
  { value: "construction_debris", label: "Construction" },
  { value: "e_waste", label: "E-waste" },
  { value: "bulky_items", label: "Bulky" },
  { value: "other", label: "Other" },
];

const CATEGORY_LABEL: Record<WasteCategory, string> = {
  household: "Household",
  plastic_recyclables: "Plastic & recyclables",
  garden: "Garden",
  construction_debris: "Construction debris",
  e_waste: "E-waste",
  bulky_items: "Bulky items",
  other: "Other",
};

const INFER_RULES: { category: WasteCategory; pattern: RegExp }[] = [
  { category: "plastic_recyclables", pattern: /\b(plastic|bottle|bottles|recycl)/i },
  { category: "e_waste", pattern: /\b(e-?waste|electronic|battery|batteries|laptop|phone|computer|tv)\b/i },
  { category: "construction_debris", pattern: /\b(construction|cement|rubble|debris|brick|concrete|sand)\b/i },
  { category: "bulky_items", pattern: /\b(bulky|furniture|sofa|mattress|fridge|wardrobe)\b/i },
  { category: "garden", pattern: /\b(garden|leaf|leaves|grass|yard|branch|branches)\b/i },
  { category: "household", pattern: /\b(household|kitchen|trash|rubbish|garbage|refuse)\b/i },
];

export type WasteTripStatus = "open" | "loading" | "en_route_to_disposal" | "under_review" | "complete" | "rejected";

export type DisposalSite = {
  name: string;
  lat: number;
  lng: number;
  radius_m: number;
  active: boolean;
};

export function isWasteCategory(value: string): value is WasteCategory {
  return (WASTE_CATEGORIES as readonly string[]).includes(value);
}

export function wasteCategoryLabel(value: string | null | undefined): string {
  if (!value) return "";
  const key = value.trim().toLowerCase();
  if (isWasteCategory(key)) return CATEGORY_LABEL[key];
  return value.replace(/_/g, " ");
}

export function normaliseWasteDescription(raw: string): string {
  return raw.trim();
}

export function wasteDescriptionError(raw: string): string | null {
  const text = normaliseWasteDescription(raw);
  if (!text) return "Describe the waste so we can price the pickup.";
  if (text.length < WASTE_DESCRIPTION_MIN) return "Add a little more detail — at least 3 characters.";
  if (text.length > WASTE_DESCRIPTION_MAX) return "Keep the waste description under 500 characters.";
  return null;
}

/** Used when the customer does not pick a chip. The server does this too. */
export function inferWasteCategory(description: string): WasteCategory {
  const text = description.trim();
  for (const rule of INFER_RULES) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return "other";
}

export function wasteDescriptionOf(record: { waste_description?: string | null; details?: Record<string, unknown> | null } | null | undefined): string {
  const top = record?.waste_description?.trim();
  if (top) return top;
  const nested = record?.details?.waste_description;
  return typeof nested === "string" ? nested.trim() : "";
}

export function wasteCategoryOf(record: { waste_category?: string | null; details?: Record<string, unknown> | null } | null | undefined): string {
  const top = record?.waste_category?.trim();
  if (top) return top;
  const nested = record?.details?.waste_category;
  return typeof nested === "string" ? nested.trim() : "";
}

export function normaliseTripStatus(status: string | null | undefined): WasteTripStatus | "" {
  const raw = (status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (raw === "enroute_to_disposal" || raw === "en_route") return "en_route_to_disposal";
  if (
    raw === "open" ||
    raw === "loading" ||
    raw === "en_route_to_disposal" ||
    raw === "under_review" ||
    raw === "complete" ||
    raw === "completed" ||
    raw === "rejected"
  ) {
    return raw === "completed" ? "complete" : raw;
  }
  return "";
}

/** Step 2 onward: dispatch must not offer or assign new jobs. */
export function tripPausesOffers(status: string | null | undefined): boolean {
  const key = normaliseTripStatus(status);
  return key === "en_route_to_disposal" || key === "under_review" || key === "rejected";
}

export function offersPaused(trip: Pick<WasteTrip, "status" | "offers_paused" | "locked" | "can_accept_jobs"> | null | undefined): boolean {
  if (!trip) return false;
  if (trip.locked === true || trip.can_accept_jobs === false || trip.offers_paused === true) return true;
  return tripPausesOffers(trip.status);
}

export function collectedJobCount(trip: Pick<WasteTrip, "jobs"> | null | undefined): number {
  return (trip?.jobs ?? []).filter((job) => job.status.toLowerCase() === "collected").length;
}

/** Collected loads stay on the collector until a disposal photo is verified. */
export function tripLocksShift(trip: WasteTrip | null | undefined): boolean {
  if (!trip) return false;
  const status = normaliseTripStatus(trip.status);
  if (status === "complete") return false;
  return trip.locked === true || collectedJobCount(trip) > 0 || tripPausesOffers(status);
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type DisposalDecision = {
  decision: "valid" | "suspicious";
  flags: string[];
  matched_site: string | null;
  distance_to_site_m: number | null;
  distance_to_nearest_pickup_m: number | null;
};

/**
 * Mirrors the server check so demo mode and tests agree.
 * With no active disposal sites, only a near-pickup or a weak GPS fix is suspicious.
 */
export function disposalDecision(input: {
  latitude: number;
  longitude: number;
  accuracy_m: number | null;
  captured_at?: string | null;
  now?: number;
  pickups: { lat: number; lng: number }[];
  sites: DisposalSite[];
}): DisposalDecision {
  const here = { lat: input.latitude, lng: input.longitude };
  const flags: string[] = [];
  let nearestPickup: number | null = null;
  for (const pickup of input.pickups) {
    if (!Number.isFinite(pickup.lat) || !Number.isFinite(pickup.lng)) continue;
    const meters = distanceMeters(here, pickup);
    if (nearestPickup == null || meters < nearestPickup) nearestPickup = meters;
  }
  if (nearestPickup != null && nearestPickup < NEAR_PICKUP_M) flags.push("flag_near_pickup");
  if (input.accuracy_m != null && input.accuracy_m > LOW_ACCURACY_M) flags.push("flag_low_accuracy");
  const captured = input.captured_at ? Date.parse(input.captured_at) : Number.NaN;
  const skewMin = Number.isNaN(captured) ? Infinity : Math.abs((input.now ?? Date.now()) - captured) / 60000;
  if (Number.isNaN(captured) || skewMin > 15) flags.push("flag_time_skew");

  const active = input.sites.filter((site) => site.active);
  let matched: string | null = null;
  let distanceToSite: number | null = null;
  if (active.length) {
    let best: { name: string; meters: number; radius: number } | null = null;
    for (const site of active) {
      const meters = distanceMeters(here, site);
      const radius = site.radius_m > 0 ? site.radius_m : DEFAULT_SITE_RADIUS_M;
      if (!best || meters < best.meters) best = { name: site.name, meters, radius };
      if (meters <= radius && (matched == null || meters < (distanceToSite ?? Infinity))) {
        matched = site.name;
        distanceToSite = meters;
      }
    }
    if (!matched && best) {
      flags.push("flag_outside_site");
      distanceToSite = best.meters;
    }
  } else {
    flags.push("flag_no_disposal_site");
  }

  const suspicious = flags.some((flag) => flag !== "flag_no_disposal_site");
  return {
    decision: suspicious ? "suspicious" : "valid",
    flags,
    matched_site: matched,
    distance_to_site_m: distanceToSite == null ? null : Math.round(distanceToSite),
    distance_to_nearest_pickup_m: nearestPickup == null ? null : Math.round(nearestPickup),
  };
}

export function latestProof<T extends { created_at?: string | null; status?: string | null }>(proofs: T[] | null | undefined): T | null {
  const usable = (proofs ?? []).filter((proof) => (proof.status || "").toLowerCase() !== "rejected");
  if (!usable.length) return null;
  return usable.reduce((best, proof) => {
    const at = Date.parse(proof.created_at || "") || 0;
    const bestAt = Date.parse(best.created_at || "") || 0;
    return at >= bestAt ? proof : best;
  });
}

export function proofGpsError(code: number | null): string {
  if (code === 1) return "Location is turned off. Allow location for Rydnow, then try again. We can't save this photo without GPS.";
  if (code === 2) return "We couldn't find your location. Move to an open area and try again.";
  if (code === 3) return "Location timed out. Step outside or wait a moment, then try again.";
  return "Turn on location. This photo needs a GPS fix before it can be sent.";
}

export function disposalPhotoError(file: { name: string; type: string; size: number } | null | undefined): string | null {
  if (!file || file.size === 0) return "That photo is empty. Please take another.";
  const ext = documentExtension(file.name || "");
  const type = (file.type || "").toLowerCase();
  if (ext === ".heic" || ext === ".heif" || type === "image/heic" || type === "image/heif") {
    return "That photo is HEIC, which we can't take. Use the camera button so it saves as a JPG.";
  }
  const okExt = ext === ".jpg" || ext === ".jpeg" || ext === ".png" || ext === ".webp";
  const okType = type === "image/jpeg" || type === "image/jpg" || type === "image/png" || type === "image/webp";
  if (!okExt && !okType) return "Please take a JPG, PNG, or WEBP photo.";
  return null;
}

const DISPOSAL_TOO_LARGE = "That photo is over 6 MB. Take another, closer shot.";

export async function prepareDisposalPhoto(file: File): Promise<File> {
  const err = disposalPhotoError(file);
  if (err) throw new Error(err);
  if (file.size <= 1_500_000 && file.size <= MAX_DISPOSAL_BYTES) return file;
  return compressImageFile(file, MAX_DISPOSAL_BYTES, DISPOSAL_TOO_LARGE);
}

export function proofUploadMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 413) return DISPOSAL_TOO_LARGE;
    if (error.status === 415 || error.code === "file_type_invalid") {
      return "That photo type isn't supported. Use a JPG, PNG, or WEBP. HEIC photos need to be taken again with the camera.";
    }
    if (error.code === "gps_required") return proofGpsError(null);
  }
  return errorMessage(error);
}

export function customerDisposal(booking: {
  disposed_at?: string | null;
  completed_at?: string | null;
  disposal?: { at?: string | null; latitude: number; longitude: number; site_name?: string | null; photo_url: string } | null;
  disposal_proof?: WasteProof | null;
  disposal_proofs?: WasteProof[] | null;
} | null | undefined): { at: string; proof: WasteProof } | null {
  if (!booking) return null;
  if (booking.disposal?.photo_url) {
    const at = booking.disposal.at || booking.disposed_at || booking.completed_at || "";
    if (!at) return null;
    return {
      at,
      proof: {
        id: "disposal",
        latitude: booking.disposal.latitude,
        longitude: booking.disposal.longitude,
        accuracy_m: null,
        captured_at: booking.disposal.at ?? null,
        created_at: at,
        photo_url: booking.disposal.photo_url,
        flags: [],
        matched_site: booking.disposal.site_name ?? null,
        site_name: booking.disposal.site_name ?? null,
      },
    };
  }
  const proof = booking.disposal_proof && booking.disposal_proof.photo_url ? booking.disposal_proof : latestProof(booking.disposal_proofs);
  if (!proof?.photo_url) return null;
  const at = proof.captured_at || booking.disposed_at || proof.created_at || booking.completed_at || "";
  if (!at) return null;
  return { at, proof };
}
