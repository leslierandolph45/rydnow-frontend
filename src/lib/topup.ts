/** What the rider's top-up sheet should do next, from the payment the server reports. */
import type { PaymentIntent } from "./types";

export type TopupStage = "success" | "failed" | "otp" | "pin" | "waiting";

export function topupStage(i: Pick<PaymentIntent, "status" | "next_action" | "settled">): TopupStage {
  if (i.status === "success" || i.status === "completed") return "success";
  if (i.status === "failed" || i.status === "cancelled" || i.status === "expired") return "failed";
  const t = i.next_action?.type;
  if (t === "send_otp") return "otp";
  if (t === "send_pin") return "pin";
  return "waiting";
}

const GENERIC = /^(charge attempted\.?|success|failed|)$/i;

/** The reason a top-up failed, in words a rider can act on. Never just "Charge attempted". */
export function topupFailureText(i: Pick<PaymentIntent, "failure_reason" | "display_text">): string {
  const reason = (i.failure_reason || "").trim();
  if (reason && !GENERIC.test(reason)) return reason;
  return "The payment wasn't approved. Check the number and network are right and that you have enough money, then try again.";
}

/** Instruction shown while the rider approves on their phone. */
export function topupWaitingText(amount: string, i: Pick<PaymentIntent, "next_action" | "display_text">): string {
  const n = Number(amount);
  const shown = Number.isFinite(n) ? `GH₵${n.toFixed(2)}` : `GH₵${amount}`;
  const ussd = i.next_action?.ussd_code ? ` If nothing appears, dial ${i.next_action.ussd_code}.` : "";
  return `Approve the ${shown} prompt on your phone.${ussd}`;
}

/** Stop polling after this many tries (4 s apart, about 3 minutes). */
export const TOPUP_MAX_POLLS = 45;
export const TOPUP_POLL_MS = 4000;
