/** Helpers for the rider Profile page: which values a save sent, and whether the server kept them. */

export const EMERGENCY_KEYS = [
  "emergency_contact_name",
  "emergency_contact_phone",
  "emergency_contact_relationship",
] as const;

export type EmergencyKey = (typeof EMERGENCY_KEYS)[number];

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** Compare one sent value with what the server returned. Phones compare by digits (+233… vs 0…). */
export function sameProfileValue(key: string, sent: unknown, stored: unknown): boolean {
  if (key.endsWith("phone")) {
    const a = digits(sent);
    const b = digits(stored);
    if (!a || !b) return a === b;
    return a.slice(-9) === b.slice(-9);
  }
  const norm = (v: unknown) => (v == null ? "" : String(v).trim());
  return norm(sent) === norm(stored);
}

/**
 * Keys whose sent value is missing from the server's copy of the profile.
 * An empty list means the save really persisted.
 */
export function unsavedKeys(sent: Record<string, unknown>, stored: Record<string, unknown> | null | undefined, keys?: readonly string[]): string[] {
  if (!stored) return [...(keys ?? Object.keys(sent))];
  const check = keys ?? Object.keys(sent);
  return check.filter((k) => k in sent && !sameProfileValue(k, sent[k], stored[k]));
}

/** True when the form differs from the profile the server last returned. */
export function isDirty(form: Record<string, string>, stored: Record<string, unknown> | null | undefined, keys: readonly string[]): boolean {
  if (!stored) return false;
  return keys.some((k) => !sameProfileValue(k, form[k] ?? "", stored[k]));
}
