"use client";

import { useEffect, useState } from "react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useAction, useAuth, useQuery } from "@/components/providers";
import { Button, Card, ErrorState, Field, Input, Select, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { prettyPhone } from "@/lib/format";
import { LANGUAGES } from "@/lib/i18n";
import type { CustomerProfile } from "@/lib/types";

export default function Profile() {
  const { refreshMe } = useAuth();
  const { busy, run } = useAction();
  const q = useQuery(() => api.profile.get() as Promise<CustomerProfile>, []);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [lang, setLang] = useState("en");
  useEffect(() => {
    if (!q.data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(q.data.full_name);
    setEmail(q.data.email || "");
    setLang(q.data.preferred_language || "en");
  }, [q.data]);
  async function save() {
    const r = await run("save", () => api.profile.update({ full_name: name.trim(), email: email.trim(), preferred_language: lang }), "Profile saved");
    if (r) {
      q.setData(r as CustomerProfile);
      void refreshMe();
    }
  }
  return (
    <div>
      <TopBar title="Profile" back="/account" />
      {q.loading ? (
        <Skeleton className="h-72" />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <Card className="space-y-4">
          <Field label="Full name" htmlFor="n">
            <Input id="n" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
          <Field label="Phone number" hint="To change your number, contact support." htmlFor="ph">
            <Input id="ph" value={prettyPhone(q.data?.phone)} disabled />
          </Field>
          <Field label="Email (for receipts)" htmlFor="e">
            <Input id="e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          </Field>
          <Field label="Language for SMS and calls" htmlFor="l">
            <Select id="l" value={lang} onChange={(e) => setLang(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <Button block size="lg" onClick={() => void save()} loading={busy === "save"} disabled={name.trim().length < 2}>
            Save
          </Button>
        </Card>
      )}
      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold text-muted">App language</p>
        <LanguagePicker />
      </div>
    </div>
  );
}
