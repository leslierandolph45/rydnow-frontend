"use client";

import { Briefcase, FileText } from "lucide-react";
import { useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, ListSkeleton, Section, Skeleton, TopBar } from "@/components/ui";
import { api, DEMO_MODE } from "@/lib/api";
import { dateOnly, money } from "@/lib/format";
import type { Business } from "@/lib/types";

import { useT } from "@/lib/i18n";
function Invoices({ biz }: { biz: Business }) {
  const { t } = useT();
  const q = useQuery(() => api.business.invoices(biz.id), [biz.id]);
  const { busy, run } = useAction();
  const toast = useToast();
  async function pay(id: number, method: "momo" | "card") {
    const r = await run(`pay${id}`, () => api.business.payInvoice(id, { method }));
    if (!r) return;
    const checkout = (r as { checkout?: { authorization_url?: string } | null }).checkout;
    if (checkout?.authorization_url && !DEMO_MODE) window.location.assign(checkout.authorization_url);
    else toast("info", t("Payment started. We'll update the invoice once it's confirmed."));
  }
  if (q.loading) return <Skeleton className="h-20" />;
  if (q.error) return <ErrorState message={t(q.error)} onRetry={q.reload} />;
  if (!q.data?.length) return <p className="rounded-2xl bg-white p-4 text-sm text-muted ring-1 ring-line">{t("No invoices yet. Monthly invoices appear here once issued.")}</p>;
  return (
    <ul className="space-y-2">
      {q.data.map((inv) => (
        <li key={inv.id} className="card p-3.5">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-brand-700" />
            <div className="flex-1">
              <p className="font-semibold">{inv.number}</p>
              <p className="text-xs text-muted">{t("{month}/{year} · due {dateOnly}", { month: inv.month, year: inv.year, dateOnly: dateOnly(inv.due_at) })}</p>
            </div>
            <div className="text-right">
              <p className="font-bold">{money(inv.balance_due)}</p>
              <Badge tone={inv.status === "paid" ? "green" : inv.status === "overdue" ? "red" : "gold"}>{t(inv.status)}</Badge>
            </div>
          </div>
          {Number(inv.balance_due) > 0 && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => void pay(inv.id, "momo")} loading={busy === `pay${inv.id}`}>{t("Pay with MoMo")}</Button>
              <Button size="sm" variant="secondary" onClick={() => void pay(inv.id, "card")}>{t("Pay by card")}</Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function BusinessPage() {
  const { t } = useT();
  const q = useQuery(() => api.business.list(), []);
  const { busy, run } = useAction();
  const [f, setF] = useState({ business_name: "", contact_person: "", email: "", phone_number: "", address: "", city: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const ready = f.business_name.trim() && f.contact_person.trim() && /\S+@\S+/.test(f.email) && f.phone_number.trim() && f.address.trim();
  async function apply() {
    const r = await run("apply", () => api.business.create(f), t("Application sent. We'll review it shortly."));
    if (r) q.reload();
  }
  return (
    <div>
      <TopBar title={t("Business account")} back="/account" />
      {q.loading ? (
        <ListSkeleton rows={2} />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : q.data?.length ? (
        <div className="space-y-5">
          {q.data.map((b) => (
            <div key={b.id}>
              <Card>
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-white">
                    <Briefcase className="h-6 w-6" />
                  </span>
                  <div className="flex-1">
                    <p className="text-lg font-bold">{t(b.business_name)}</p>
                    <p className="text-xs text-muted">
                      {t(b.account_number)} · {t(b.city) || b.address}
                    </p>
                  </div>
                  <Badge tone={b.status === "approved" || b.status === "active" ? "green" : b.status === "pending" ? "gold" : "grey"}>{t(b.status)}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-surface p-3">
                    <p className="text-xs text-muted">{t("Owed")}</p>
                    <p className="font-bold">{money(b.outstanding)}</p>
                  </div>
                  <div className="rounded-xl bg-surface p-3">
                    <p className="text-xs text-muted">{t("Billing")}</p>
                    <p className="font-bold capitalize">{t(b.billing_mode.replace(/_/g, " "))}</p>
                  </div>
                </div>
                {b.status === "pending" && <p className="mt-3 text-sm text-muted">{t("Our team is reviewing your application. We'll notify you when it's approved.")}</p>}
              </Card>
              <Section title={t("Invoices")} className="mt-4">
                <Invoices biz={b} />
              </Section>
            </div>
          ))}
        </div>
      ) : (
        <>
          <Empty icon={<Briefcase className="h-8 w-8" />} title={t("Rydnow for business")} body={t("One account for your team's rides, deliveries and waste pickups, with monthly invoices.")} />
          <Card className="mt-2 space-y-3">
            <Field label={t("Business name")} htmlFor="bn">
              <Input id="bn" value={f.business_name} onChange={set("business_name")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Contact person")} htmlFor="cp">
                <Input id="cp" value={f.contact_person} onChange={set("contact_person")} />
              </Field>
              <Field label={t("Phone")} htmlFor="bp">
                <Input id="bp" type="tel" value={f.phone_number} onChange={set("phone_number")} placeholder="+233…" />
              </Field>
            </div>
            <Field label={t("Email")} htmlFor="be">
              <Input id="be" type="email" value={f.email} onChange={set("email")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Address")} htmlFor="ba">
                <Input id="ba" value={f.address} onChange={set("address")} />
              </Field>
              <Field label={t("City")} htmlFor="bc">
                <Input id="bc" value={f.city} onChange={set("city")} placeholder={t("Accra")} />
              </Field>
            </div>
            <Button block size="lg" onClick={() => void apply()} loading={busy === "apply"} disabled={!ready}>{t("Apply for a business account")}</Button>
          </Card>
        </>
      )}
    </div>
  );
}
