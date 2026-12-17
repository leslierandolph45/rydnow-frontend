"use client";

import { FlaskConical } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { Button, Notice } from "@/components/ui";

import { useT } from "@/lib/i18n";
/** Development-only stand-in for the Paystack checkout page (backend PAYMENT_PROVIDER=sandbox). */
function SandboxInner() {
  const { t } = useT();
  const sp = useSearchParams();
  const router = useRouter();
  const ref = sp.get("reference") || "";
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <Logo size={30} />
      <div className="card mt-8 space-y-4 p-6">
        <FlaskConical className="h-10 w-10 text-gold-600" />
        <h1 className="text-2xl font-extrabold text-brand-900">{t("Test checkout")}</h1>
        <Notice tone="gold">{t("Sandbox payments only — no real money moves. Production uses the secure Paystack page.")}</Notice>
        <p className="text-sm text-muted">{t("Reference:")}{" "}{ref || "—"}</p>
        <Button block size="lg" variant="gold" disabled={!ref} onClick={() => router.replace(`/payments/callback?reference=${encodeURIComponent(ref)}`)}>{t("Approve test payment")}</Button>
        <Button block variant="secondary" onClick={() => router.replace("/home")}>{t("Cancel")}</Button>
      </div>
    </main>
  );
}

export default function SandboxCheckout() {
  return (
    <Suspense>
      <SandboxInner />
    </Suspense>
  );
}
