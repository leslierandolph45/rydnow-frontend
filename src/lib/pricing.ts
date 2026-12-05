// The customer app never prices a trip. These helpers only decide when to ask
// POST /api/pricing/quote/ and how to show the amounts the server returned.
import type { PriceQuote, PriceQuoteRequest, PricingService } from "./types";

export const QUOTE_DEBOUNCE_MS = 600;

/** Keys a booking create must never send. The server prices from quote_id. */
export const PRICE_FIELD_KEYS = [
  "price",
  "fare",
  "amount",
  "total",
  "total_fare",
  "base_fare",
  "subtotal",
  "quote_token",
  "estimated_fare",
  "distance_charge",
  "time_charge",
  "item_charge",
  "per_km",
  "per_min",
  "per_kg",
  "per_bag",
] as const;

export type QuoteInputs = {
  service: string;
  pickup: { lat?: number | null; lng?: number | null } | null;
  dropoff: { lat?: number | null; lng?: number | null } | null;
  weightKg?: number | null;
  bags?: number | null;
};

export function toPricingService(service: string): PricingService | null {
  if (service === "okada" || service === "parcel") return service;
  if (service === "waste" || service === "waste-bin") return "waste";
  return null;
}

function coords(point: { lat?: number | null; lng?: number | null } | null): { lat: number; lng: number } | null {
  if (!point || point.lat == null || point.lng == null) return null;
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;
  return { lat: point.lat, lng: point.lng };
}

/** Contract body, or null until pickup, drop-off, and parcel weight or waste bags are set. */
export function buildQuoteRequest(input: QuoteInputs): PriceQuoteRequest | null {
  const service_type = toPricingService(input.service);
  const pickup = coords(input.pickup);
  const dropoff = coords(input.dropoff);
  if (!service_type || !pickup || !dropoff) return null;
  if (service_type === "parcel") {
    if (input.weightKg == null || !Number.isFinite(input.weightKg) || input.weightKg <= 0) return null;
    return { service_type, pickup, dropoff, weight_kg: input.weightKg };
  }
  if (service_type === "waste") {
    if (input.bags == null || !Number.isInteger(input.bags) || input.bags < 1) return null;
    return { service_type, pickup, dropoff, bags: input.bags };
  }
  return { service_type, pickup, dropoff };
}

export function quoteInputKey(input: QuoteInputs): string {
  const body = buildQuoteRequest(input);
  return body ? JSON.stringify(body) : "";
}

export function isQuoteExpired(quote: { expires_at: string } | null | undefined, now = Date.now()): boolean {
  if (!quote?.expires_at) return true;
  const at = Date.parse(quote.expires_at);
  if (Number.isNaN(at)) return true;
  return now >= at;
}

export function secondsUntilExpiry(expiresAt: string, now = Date.now()): number {
  const at = Date.parse(expiresAt);
  if (Number.isNaN(at)) return 0;
  return Math.max(0, Math.round((at - now) / 1000));
}

/** "Peak x1.2" from the server's name and value. Nothing here is multiplied. */
export function multiplierLabel(name: string, value: string): string {
  const raw = name.trim();
  const pretty = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "Multiplier";
  if (!value) return pretty;
  return `${pretty} x${value}`;
}

const ROUTE_SOURCES: Record<string, string> = {
  google: "Google",
  osm: "OpenStreetMap",
  osrm: "OpenStreetMap",
  haversine: "a straight-line estimate",
};

export function routeSourceLabel(source: string | undefined): string | null {
  if (!source) return null;
  return ROUTE_SOURCES[source.toLowerCase()] ?? source;
}

export type QuoteRow = { key: string; label: string; amount: string };

/** Display rows. Amounts are copied from the quote, never added up here. */
export function quoteRows(quote: PriceQuote): QuoteRow[] {
  const b = quote.breakdown;
  const rows: QuoteRow[] = [
    { key: "base", label: "Base fare", amount: b.base_fare },
    { key: "distance", label: `Distance (${b.distance_km} km)`, amount: b.distance_charge },
    { key: "time", label: `Time (${b.duration_min} min)`, amount: b.time_charge },
  ];
  const item = String(b.item_charge ?? "");
  if (quote.service_type !== "okada" || (item !== "" && item !== "0" && item !== "0.00")) {
    rows.push({
      key: "item",
      label: quote.service_type === "waste" ? "Bag charge" : quote.service_type === "parcel" ? "Weight charge" : "Item charge",
      amount: b.item_charge,
    });
  }
  return rows;
}

export function bookingCreateBody(fields: Record<string, unknown> & { quote_id: string }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if ((PRICE_FIELD_KEYS as readonly string[]).includes(key)) continue;
    if (value === undefined) continue;
    out[key] = value;
  }
  out.quote_id = fields.quote_id;
  return out;
}

export type QuoteClient = {
  quote: (body: PriceQuoteRequest) => Promise<PriceQuote>;
};

export type QuoteFlowResult =
  | { status: "idle" }
  | { status: "ready"; quote: PriceQuote; request: PriceQuoteRequest }
  | { status: "error"; message: string; retry: true; requote: boolean };

/** Ask the backend for a price. A 400 quote_expired asks the caller to quote again. */
export async function runQuote(input: QuoteInputs, client: QuoteClient, failureMessage: (error: unknown) => string): Promise<QuoteFlowResult> {
  const request = buildQuoteRequest(input);
  if (!request) return { status: "idle" };
  try {
    const quote = await client.quote(request);
    return { status: "ready", quote, request };
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status: number }).status) : 0;
    const code = typeof error === "object" && error && "code" in error ? String((error as { code: string }).code) : "";
    return { status: "error", message: failureMessage(error), retry: true, requote: status === 400 && code === "quote_expired" };
  }
}
