"use client";

import { LanguagePicker } from "@/components/LanguagePicker";
import { useAction, useAuth, useQuery } from "@/components/providers";
import { Card, ErrorState, Section, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import type { Prefs } from "@/lib/types";

function Toggle({ label, sub, on, onChange, disabled }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left disabled:opacity-60">
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        {sub && <span className="block text-xs text-muted">{sub}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand-700" : "bg-slate-300"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

export default function Settings() {
  const { role } = useAuth();
  const q = useQuery(() => api.notifications.prefs(), []);
  const { busy, run } = useAction();
  async function set(k: keyof Prefs, v: boolean) {
    const r = await run(k, () => api.notifications.setPrefs({ [k]: v }), "Saved");
    if (r) q.setData(r);
  }
  return (
    <div>
      <TopBar title="Notifications and language" back={role === "rider" ? "/rider/account" : "/account"} />
      <Section title="Language">
        <LanguagePicker />
        <p className="mt-2 text-xs text-muted">Twi, Ga, Ewe and Hausa are being written by native speakers. Anything not yet translated shows in English.</p>
      </Section>
      <Section title="Messages from Rydnow" className="mt-6">
        <p className="mb-2 text-sm text-muted">Trip updates, receipts and safety alerts are always sent. These switches are for offers and news.</p>
        {q.loading ? (
          <Skeleton className="h-48" />
        ) : q.error || !q.data ? (
          <ErrorState message={q.error || ""} onRetry={q.reload} />
        ) : (
          <Card className="divide-y divide-line p-0">
            <Toggle label="SMS offers" on={q.data.marketing_sms} onChange={(v) => void set("marketing_sms", v)} disabled={!!busy} />
            <Toggle label="Push offers" on={q.data.marketing_push} onChange={(v) => void set("marketing_push", v)} disabled={!!busy} />
            <Toggle label="Email offers" on={q.data.marketing_email} onChange={(v) => void set("marketing_email", v)} disabled={!!busy} />
            <Toggle label="WhatsApp updates" sub="Get trip updates on WhatsApp too" on={q.data.whatsapp_opt_in} onChange={(v) => void set("whatsapp_opt_in", v)} disabled={!!busy} />
          </Card>
        )}
      </Section>
    </div>
  );
}
