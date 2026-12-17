"use client";

import { tr } from "@/lib/translate";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { api, errorMessage } from "@/lib/api";
import { money } from "@/lib/format";
import type { PaymentIntent } from "@/lib/types";

import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
function CallbackInner() {
  const { t } = useT();
  const sp = useSearchParams();
  const ref = sp.get("reference") || sp.get("trxref") || "";
  const booking = sp.get("booking");
  const next = sp.get("next");
  const [state, setState] = useState<"checking" | "ok" | "pending" | "failed">("checking");
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!ref) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState("failed");
      setErr(tr("No payment reference was returned."));
      return;
    }
    let tries = 0;
    let stop = false;
    const check = async () => {
      try {
        const i = await api.payments.verify(ref);
        if (stop) return;
        setIntent(i);
        const s = i.status.toLowerCase();
        if (["success", "succeeded", "paid", "completed"].includes(s)) setState("ok");
        else if (["failed", "abandoned", "reversed", "cancelled"].includes(s)) setState("failed");
        else if (++tries < 6) setTimeout(check, 2500);
        else setState("pending");
      } catch (e) {
        if (!stop) {
          setState("failed");
          setErr(errorMessage(e));
        }
      }
    };
    void check();
    return () => {
      stop = true;
    };
  }, [ref]);
  const back = booking ? `/trips/${booking}` : next && next.startsWith("/") ? next : "/home";
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Logo size={32} />
      <div className="mt-10">
        {state === "checking" ? <Loader2 className="h-16 w-16 animate-spin text-brand-700" /> : state === "ok" ? <CheckCircle2 className="h-16 w-16 text-emerald-600" /> : state === "pending" ? <Loader2 className="h-16 w-16 text-gold-500" /> : <XCircle className="h-16 w-16 text-red-600" />}
      </div>
      <h1 className="mt-4 text-2xl font-extrabold text-brand-900">{state === "checking" ? t("Confirming your payment…") : state === "ok" ? t("Payment successful") : state === "pending" ? t("Payment is processing") : t("Payment didn't go through")}</h1>
      <p className="mt-2 text-muted">{state === "ok" ? t("{money} paid. Thank you!", { money: money(intent?.total_charged || intent?.amount) }) : state === "pending" ? t("We'll update your account as soon as the bank confirms.") : state === "failed" ? t(err) || t("No money was taken. Please try again.") : t("This takes a few seconds.")}</p>
      {ref && <p className="mt-1 text-xs text-muted">{t("Ref {ref}", { ref: ref })}</p>}
      {(state === "failed" || state === "pending") && (
        <SupportContact prompt="Charged but not updated, or need help? Email us at" subject={ref ? "Payment problem, ref " + ref : "Payment problem"} className="mt-4" />
      )}
      {state !== "checking" && (
        <Link href={back} className="mt-8 flex h-12 items-center rounded-2xl bg-brand-700 px-6 font-semibold text-white">{t("Continue")}</Link>
      )}
    </main>
  );
}

export default function PaymentCallback() {
  return (
    <Suspense>
      <CallbackInner />
    </Suspense>
  );
}
