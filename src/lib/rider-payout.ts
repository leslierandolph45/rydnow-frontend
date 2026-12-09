/** Helpers for the rider payout (MoMo) account on the Wallet page. */

const SHORT: Record<string, string> = { mtn: "MTN", telecel: "Telecel", vodafone: "Telecel", at: "AirtelTigo", airteltigo: "AirtelTigo" };

export type SavedPayout = {
  payout_account?: string | null;
  payout_account_last4?: string | null;
  payout_provider?: string | null;
  payout_account_name?: string | null;
  payout_recipient_status?: string | null;
  payout_recipient_error?: string | null;
};

/** The network name riders see: MTN, Telecel or AirtelTigo. */
export function networkShort(provider?: string | null): string {
  return SHORT[(provider || "").toLowerCase()] ?? (provider || "").toUpperCase();
}

/** "MTN ••••1234", or "" when no account is saved. */
export function maskedAccount(p: SavedPayout | null | undefined): string {
  if (!p) return "";
  const last4 = p.payout_account_last4 || (p.payout_account ? p.payout_account.slice(-4) : "");
  if (!last4) return "";
  return `${networkShort(p.payout_provider)} ••••${last4}`.trim();
}

const norm = (v?: string | null) => (v ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const provKey = (v?: string | null) => (SHORT[(v || "").toLowerCase()] ?? v ?? "").toLowerCase();

/**
 * Did the server keep what the rider sent? Compares the network, the name and the last four
 * digits of the number against the account the server now reports.
 */
export function payoutSaved(sent: { account_name: string; account_number: string; provider: string }, saved: SavedPayout | null | undefined): boolean {
  if (!saved) return false;
  const last4 = (saved.payout_account_last4 || (saved.payout_account ? saved.payout_account.slice(-4) : "")) ?? "";
  return (
    !!last4 &&
    last4 === sent.account_number.replace(/\D/g, "").slice(-4) &&
    provKey(saved.payout_provider) === provKey(sent.provider) &&
    norm(saved.payout_account_name) === norm(sent.account_name)
  );
}

/** A short status line for the saved account. */
export function linkNote(p: SavedPayout | null | undefined): { tone: "ok" | "warn"; text: string } | null {
  if (!p || !maskedAccount(p)) return null;
  if (p.payout_recipient_status === "failed") return { tone: "warn", text: "Saved, but we couldn't link it with the payment provider yet. Payouts will try again, or tap Retry." };
  if (p.payout_recipient_status === "pending") return { tone: "warn", text: "Saved. Linking with the payment provider…" };
  return { tone: "ok", text: "Saved and ready for payouts." };
}
