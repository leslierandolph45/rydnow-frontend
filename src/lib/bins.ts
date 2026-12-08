// Waste bin sizes. The list comes from the public GET /api/pricing/waste-bins/
// (Rydnow4 docs/waste-bins-api.md). FALLBACK_BIN_SIZES is the list the backend
// seeds, used only when that request fails so booking still works.

export type WasteBinSize = {
  key: string;
  name: string;
  capacity_litres: number | null;
  price_ghs: string;
};

export const MIN_BIN_COUNT = 1;
export const MAX_BIN_COUNT = 20;

export const FALLBACK_BIN_SIZES: WasteBinSize[] = [
  { key: "sack", name: "Bag / sack", capacity_litres: null, price_ghs: "7.50" },
  { key: "small", name: "Small bin", capacity_litres: 60, price_ghs: "15.00" },
  { key: "medium", name: "Standard / medium bin", capacity_litres: 120, price_ghs: "15.00" },
  { key: "large", name: "Large bin", capacity_litres: 240, price_ghs: "15.00" },
  { key: "extra_large", name: "Extra-large bin / skip (660 L+)", capacity_litres: 660, price_ghs: "60.00" },
];

/** Read the public response. Drops malformed rows. null when nothing usable came back. */
export function parseBinSizes(body: unknown): WasteBinSize[] | null {
  const list = body && typeof body === "object" && Array.isArray((body as { bin_sizes?: unknown }).bin_sizes)
    ? ((body as { bin_sizes: unknown[] }).bin_sizes)
    : null;
  if (!list) return null;
  const out: WasteBinSize[] = [];
  for (const row of list) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const key = typeof r.key === "string" ? r.key.trim().toLowerCase() : "";
    if (!key || out.some((s) => s.key === key)) continue;
    const litres = typeof r.capacity_litres === "number" && Number.isFinite(r.capacity_litres) && r.capacity_litres > 0 ? r.capacity_litres : null;
    out.push({
      key,
      name: typeof r.name === "string" && r.name.trim() ? r.name.trim() : key,
      capacity_litres: litres,
      price_ghs: r.price_ghs == null ? "" : String(r.price_ghs),
    });
  }
  return out.length ? out : null;
}

/** Keep the chosen size while it is still offered, else medium/standard, else the first size. */
export function defaultBinSize(sizes: WasteBinSize[], current?: string | null): string {
  if (current && sizes.some((s) => s.key === current)) return current;
  const preferred = sizes.find((s) => s.key === "medium") ?? sizes.find((s) => s.key === "standard");
  return (preferred ?? sizes[0])?.key ?? "";
}

export function clampBinCount(value: number): number {
  if (!Number.isFinite(value)) return MIN_BIN_COUNT;
  return Math.min(MAX_BIN_COUNT, Math.max(MIN_BIN_COUNT, Math.floor(value)));
}

/** "120 L", or "" when there is no capacity (a sack). */
export function binCapacityLabel(size: Pick<WasteBinSize, "capacity_litres"> | undefined): string {
  return size?.capacity_litres ? `${size.capacity_litres} L` : "";
}

const SIZE_WORDS: Record<string, string> = {
  sack: "Bag / sack",
  small: "Small bin",
  medium: "Standard / medium bin",
  standard: "Standard bin",
  large: "Large bin",
  extra_large: "Extra-large bin / skip",
};

/**
 * Collector view of a pickup's bins, e.g. "2 × Large bin (240 L)".
 * Names come from the public list; unknown keys fall back to a readable key.
 * Returns "" when the pickup has no bin info.
 */
export function binSummary(count: unknown, size: unknown, sizes: WasteBinSize[] = []): string {
  const key = typeof size === "string" ? size.trim().toLowerCase() : "";
  const n = Number(count);
  const hasCount = Number.isFinite(n) && n >= 1;
  if (!key && !hasCount) return "";
  const known = key ? sizes.find((s) => s.key === key) : undefined;
  const name = known?.name ?? (key ? SIZE_WORDS[key] ?? key.replace(/_/g, " ") : "Bin");
  const litres = binCapacityLabel(known);
  const qty = hasCount ? Math.floor(n) : 1;
  return `${qty} × ${name}${litres ? ` (${litres})` : ""}`;
}
