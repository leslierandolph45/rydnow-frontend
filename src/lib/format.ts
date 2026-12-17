import type { BookingStatus, ServiceKey } from "./types";
import { tr } from "./translate.ts";

const TZ = "Africa/Accra";

export function money(v: string | number | null | undefined, opts: { sign?: boolean } = {}) {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : Number(v);
  if (Number.isNaN(n)) return "—";
  const s = Math.abs(n).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = n < 0 ? "−" : opts.sign && n > 0 ? "+" : "";
  return `${sign}GH₵${s}`;
}

export function dateTime(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function dateOnly(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
}
export function timeOnly(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}
export function relative(iso?: string | null) {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return tr("just now");
  if (diff < 3600) return tr("{n} min ago", { n: Math.floor(diff / 60) });
  if (diff < 86400) return tr("{n} h ago", { n: Math.floor(diff / 3600) });
  return dateOnly(iso);
}

export const SERVICES: Record<ServiceKey, { label: string; short: string; tagline: string; color: string; soft: string }> = {
  okada: { label: "Okada ride", short: "Okada", tagline: "Beat the traffic", color: "#1f48d6", soft: "#e6edff" },
  parcel: { label: "Parcel delivery", short: "Parcel", tagline: "Send it across town", color: "#b07c00", soft: "#fff3cc" },
  "waste-bin": { label: "Waste collection", short: "Waste", tagline: "Bins picked up", color: "#0f8a5f", soft: "#dcf5ea" },
};
export function service(key: string) {
  const name = key === "waste" ? "waste-bin" : key;
  return SERVICES[name as ServiceKey] ?? { label: key, short: key, tagline: "", color: "#5b6684", soft: "#eef1f7" };
}

const STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "grey" },
  pending: { label: "Finding a rider", tone: "gold" },
  scheduled: { label: "Scheduled", tone: "blue" },
  accepted: { label: "Rider on the way", tone: "blue" },
  "en-route": { label: "Rider on the way", tone: "blue" },
  arrived: { label: "Rider has arrived", tone: "blue" },
  collected: { label: "Collected", tone: "green" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "grey" },
  failed: { label: "No rider found", tone: "red" },
};
export type Tone = "green" | "blue" | "gold" | "red" | "grey";
export function statusLabel(s: BookingStatus | string, opts: { started?: boolean } = {}) {
  const key = s.toLowerCase();
  if (key === "arrived" && opts.started) return tr("On the trip");
  if (key === "collected") return "Collected";
  return STATUS[key]?.label ?? s.replace(/_/g, " ");
}
export function statusTone(s: string): Tone {
  return STATUS[s.toLowerCase()]?.tone ?? "grey";
}
export const ACTIVE: BookingStatus[] = ["pending", "accepted", "en-route", "arrived", "collected"];
export function isActive(s: string) {
  return (ACTIVE as string[]).includes(s.toLowerCase());
}

export const PAYMENT_LABEL: Record<string, string> = { cash: "Cash", momo: "Mobile Money", mobile_money: "Mobile Money", card: "Card", wallet: "Rydnow wallet" };
export const NETWORK_LABEL: Record<string, string> = { mtn: "MTN MoMo", telecel: "Telecel Cash", vodafone: "Telecel Cash", airteltigo: "AirtelTigo Money", at: "AirtelTigo Money" };

/** Provider value stored by the payout API: mtn, telecel, or at. */
export function momoProvider(key: string): string {
  if (key === "airteltigo") return "at";
  if (key === "vodafone") return "telecel";
  return key;
}

/** Pick the network key the payout form can highlight. */
export function shownNetwork(provider: string, networks: { key: string }[]): string {
  const keys = networks.map((n) => n.key);
  if (keys.includes(provider)) return provider;
  if ((provider === "at" || provider === "airteltigo") && keys.includes("airteltigo")) return "airteltigo";
  if ((provider === "at" || provider === "airteltigo") && keys.includes("at")) return "at";
  return keys[0] || provider || "mtn";
}

export function initials(name?: string | null) {
  return (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

/** Ghana numbers: accept 0XXXXXXXXX or +233XXXXXXXXX. */
export function normalisePhone(raw: string) {
  const d = raw.replace(/[^\d+]/g, "");
  if (/^\+233\d{9}$/.test(d)) return d;
  if (/^233\d{9}$/.test(d)) return "+" + d;
  if (/^0\d{9}$/.test(d)) return "+233" + d.slice(1);
  if (/^\d{9}$/.test(d)) return "+233" + d;
  return null;
}
export function prettyPhone(e164?: string | null) {
  if (!e164) return "";
  const m = e164.match(/^\+233(\d{2})(\d{3})(\d{4})$/);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}

export const GHANA_POST_RE = /^[A-Z]{2}-?\d{3,4}-?\d{3,4}$/i;

export function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function mapsLink(lat?: number | null, lng?: number | null) {
  if (lat == null || lng == null) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

export async function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function appUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base.replace(/\/$/, "")}${path}`;
}
