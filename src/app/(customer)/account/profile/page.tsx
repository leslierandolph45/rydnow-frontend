"use client";

import { useEffect, useState } from "react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useAction, useAuth, useQuery } from "@/components/providers";
import { Button, Card, ErrorState, Field, Input, Select, Skeleton, TopBar } from "@/components/ui";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";
import { api } from "@/lib/api";
import { prettyPhone } from "@/lib/format";
import { LANGUAGES, useT } from "@/lib/i18n";
import type { CustomerProfile } from "@/lib/types";
import { SupportEmailLink } from "@/components/SupportContact";

export default function Profile() {
  const { t } = useT();
  const { refreshMe } = useAuth();
  const { busy, run } = useAction();
  const q = useQuery(() => api.profile.get() as Promise<CustomerProfile>, []);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [lang, setLang] = useState("en");
  const [deleteOpen, setDeleteOpen] = useState(false);
  useEffect(() => {
    if (!q.data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(q.data.full_name);
    setEmail(q.data.email || "");
    setLang(q.data.preferred_language || "en");
  }, [q.data]);
  async function save() {
    const r = await run("save", () => api.profile.update({ full_name: name.trim(), email: email.trim(), preferred_language: lang }), t("Profile saved"));
    if (r) {
      q.setData(r as CustomerProfile);
      void refreshMe();
    }
  }
  return (
    <div>
      <TopBar title={t("Profile")} back="/account" />
      {q.loading ? (
        <Skeleton className="h-72" />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : (
        <Card className="space-y-4">
          <Field label={t("Full name")} htmlFor="n">
            <Input id="n" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
          <Field label={t("Phone number")} hint={<>{t("To change your number, contact support at")} <SupportEmailLink subject="Change my phone number" /></>} htmlFor="ph">
            <Input id="ph" value={prettyPhone(q.data?.phone)} disabled />
          </Field>
          <Field label={t("Email (for receipts)")} htmlFor="e">
            <Input id="e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          </Field>
          <Field label={t("Language for SMS and calls")} hint={t("Used for text messages and calls from Rydnow. It does not change the app language.")} htmlFor="l">
            <Select id="l" value={lang} onChange={(e) => setLang(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {t(l.label)}
                </option>
              ))}
            </Select>
          </Field>
          <Button block size="lg" onClick={() => void save()} loading={busy === "save"} disabled={name.trim().length < 2}>{t("Save")}</Button>
        </Card>
      )}
      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold text-muted">{t("App language")}</p>
        <LanguagePicker />
        <p className="mt-2 text-xs text-muted">{t("Changes the words on screen on this device only.")}</p>
      </div>

      <Card className="mt-6 border border-red-200 bg-red-50/40 p-4">
        <h2 className="text-base font-bold text-red-700">{t("Danger zone")}</h2>
        <p className="mt-1 text-sm text-muted">
          {t("Permanently deactivate your Rydnow account and remove your personal details.")}
        </p>
        <div className="mt-3">
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            {t("Delete account")}
          </Button>
        </div>
      </Card>
      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </div>
  );
}
