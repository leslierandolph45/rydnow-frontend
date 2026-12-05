"use client";

import { Briefcase, FileText } from "lucide-react";
import { useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, ListSkeleton, Section, Skeleton, TopBar } from "@/components/ui";
import { api, DEMO_MODE } from "@/lib/api";
import { dateOnly, money } from "@/lib/format";
import type { Business } from "@/lib/types";

function Invoices({ biz }: { biz: Business }) {
  const q = useQuery(() => api.business.invoices(biz.id), [biz.id]);
  const { busy, run } = useAction();
  const toast = useToast();
  async function pay(id: number, method: "momo" | "card") {
    const r = await run(`pay${id}`, () => api.business.payInvoice(id, { method }));
    if (!r) return;
    const checkout = (r as { checkout?: { authorization_url?: string } | null }).checkout;
    if (checkout?.authorization_url && !DEMO_MODE) window.location.assign(checkout.authorization_url);
    else toast("info", "Payment started. We'll update the invoice once it's confirmed.");
  }
  if (q.loading) return <Skeleton className="h-20" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data?.length) return <p className="rounded-2xl bg-white p-4 text-sm text-muted ring-1 ring-line">No invoices yet. Monthly invoices appear here once issued.</p>;
  return (
    <ul className="space-y-2">
      {q.data.map((inv) => (
        <li key={inv.id} className="card p-3.5">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-brand-700" />
            <div className="flex-1">
              <p className="font-semibold">{inv.number}</p>
              <p className="text-xs text-muted">
                {inv.month}/{inv.year} · due {dateOnly(inv.due_at)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold">{money(inv.balance_due)}</p>
              <Badge tone={inv.status === "paid" ? "green" : inv.status === "overdue" ? "red" : "gold"}>{inv.status}</Badge>
            </div>
          </div>
          {Number(inv.balance_due) > 0 && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => void pay(inv.id, "momo")} loading={busy === `pay${inv.id}`}>
                Pay with MoMo
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void pay(inv.id, "card")}>
                Pay by card
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function BusinessPage() {
  const q = useQuery(() => api.business.list(), []);
  const { busy, run } = useAction();
  const [f, setF] = useState({ business_name: "", contact_person: "", email: "", phone_number: "", address: "", city: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const ready = f.business_name.trim() && f.contact_person.trim() && /\S+@\S+/.test(f.email) && f.phone_number.trim() && f.address.trim();
  async function apply() {
    const r = await run("apply", () => api.business.create(f), "Application sent. We'll review it shortly.");
    if (r) q.reload();
  }
  return (
    <div>
      <TopBar title="Business account" back="/account" />
      {q.loading ? (
        <ListSkeleton rows={2} />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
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
                    <p className="text-lg font-bold">{b.business_name}</p>
                    <p className="text-xs text-muted">
                      {b.account_number} · {b.city || b.address}
                    </p>
                  </div>
                  <Badge tone={b.status === "approved" || b.status === "active" ? "green" : b.status === "pending" ? "gold" : "grey"}>{b.status}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-surface p-3">
                    <p className="text-xs text-muted">Owed</p>
                    <p className="font-bold">{money(b.outstanding)}</p>
                  </div>
                  <div className="rounded-xl bg-surface p-3">
                    <p className="text-xs text-muted">Billing</p>
                    <p className="font-bold capitalize">{b.billing_mode.replace(/_/g, " ")}</p>
                  </div>
                </div>
                {b.status === "pending" && <p className="mt-3 text-sm text-muted">Our team is reviewing your application. We&apos;ll notify you when it&apos;s approved.</p>}
              </Card>
              <Section title="Invoices" className="mt-4">
                <Invoices biz={b} />
              </Section>
            </div>
          ))}
        </div>
      ) : (
        <>
          <Empty icon={<Briefcase className="h-8 w-8" />} title="Rydnow for business" body="One account for your team's rides, deliveries and waste pickups, with monthly invoices." />
          <Card className="mt-2 space-y-3">
            <Field label="Business name" htmlFor="bn">
              <Input id="bn" value={f.business_name} onChange={set("business_name")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Contact person" htmlFor="cp">
                <Input id="cp" value={f.contact_person} onChange={set("contact_person")} />
              </Field>
              <Field label="Phone" htmlFor="bp">
                <Input id="bp" type="tel" value={f.phone_number} onChange={set("phone_number")} placeholder="+233…" />
              </Field>
            </div>
            <Field label="Email" htmlFor="be">
              <Input id="be" type="email" value={f.email} onChange={set("email")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Address" htmlFor="ba">
                <Input id="ba" value={f.address} onChange={set("address")} />
              </Field>
              <Field label="City" htmlFor="bc">
                <Input id="bc" value={f.city} onChange={set("city")} placeholder="Accra" />
              </Field>
            </div>
            <Button block size="lg" onClick={() => void apply()} loading={busy === "apply"} disabled={!ready}>
              Apply for a business account
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
