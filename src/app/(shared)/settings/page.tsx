"use client";

import { LanguagePicker } from "@/components/LanguagePicker";
import { useAction, useAuth, useQuery } from "@/components/providers";
import { Card, ErrorState, Section, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import type { Prefs } from "@/lib/types";

import { useT } from "@/lib/i18n";
function Toggle({ label, sub, on, onChange, disabled }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { t } = useT();
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left disabled:opacity-60">
      <span className="flex-1">
        <span className="block font-semibold">{t(label)}</span>
        {sub && <span className="block text-xs text-muted">{t(sub)}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand-700" : "bg-slate-300"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

export default function Settings() {
  const { t } = useT();
  const { role } = useAuth();
  const q = useQuery(() => api.notifications.prefs(), []);
  const { busy, run } = useAction();
  async function set(k: keyof Prefs, v: boolean) {
    const r = await run(k, () => api.notifications.setPrefs({ [k]: v }), t("Saved"));
    if (r) q.setData(r);
  }
  return (
    <div>
      <TopBar title={t("Notifications and language")} back={role === "rider" ? "/rider/account" : "/account"} />
      <Section title={t("Language")}>
        <LanguagePicker />
        <p className="mt-2 text-xs text-muted">{t("Twi, Ga, Ewe and Hausa are draft translations awaiting review by native speakers. Anything not yet translated shows in English.")}</p>
      </Section>
      <Section title={t("Messages from Rydnow")} className="mt-6">
        <p className="mb-2 text-sm text-muted">{t("Trip updates, receipts and safety alerts are always sent. These switches are for offers and news.")}</p>
        {q.loading ? (
          <Skeleton className="h-48" />
        ) : q.error || !q.data ? (
          <ErrorState message={t(q.error ?? "") || ""} onRetry={q.reload} />
        ) : (
          <Card className="divide-y divide-line p-0">
            <Toggle label={t("SMS offers")} on={q.data.marketing_sms} onChange={(v) => void set("marketing_sms", v)} disabled={!!busy} />
            <Toggle label={t("Push offers")} on={q.data.marketing_push} onChange={(v) => void set("marketing_push", v)} disabled={!!busy} />
            <Toggle label={t("Email offers")} on={q.data.marketing_email} onChange={(v) => void set("marketing_email", v)} disabled={!!busy} />
            <Toggle label={t("WhatsApp updates")} sub={t("Get trip updates on WhatsApp too")} on={q.data.whatsapp_opt_in} onChange={(v) => void set("whatsapp_opt_in", v)} disabled={!!busy} />
          </Card>
        )}
      </Section>
    </div>
  );
}
