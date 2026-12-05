"use client";

import { Phone, Plus, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { useAction, useConfirm, useQuery, useToast } from "@/components/providers";
import { Button, Card, Empty, ErrorState, Field, Input, ListSkeleton, Notice, Section, Sheet, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { normalisePhone, prettyPhone } from "@/lib/format";

export default function Safety() {
  const q = useQuery(() => api.emergency.list(), []);
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [rel, setRel] = useState("");
  async function add() {
    const p = normalisePhone(phone);
    if (!name.trim() || !p) return toast("error", "Add a name and a Ghana phone number.");
    const r = await run("add", () => api.emergency.create({ name: name.trim(), phone: p, relationship: rel.trim(), is_primary: !q.data?.length }), "Contact added");
    if (r) {
      setOpen(false);
      setName("");
      setPhone("");
      setRel("");
      q.reload();
    }
  }
  return (
    <div>
      <TopBar title="Safety" back="/account" />
      <Card className="flex gap-3 bg-brand-50 ring-brand-100">
        <ShieldCheck className="h-8 w-8 shrink-0 text-brand-700" />
        <div className="text-sm text-ink">
          <p className="font-bold">Every trip is protected</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink/80">
            <li>Riders are ID-checked and approved for each service.</li>
            <li>A trip PIN makes sure you get on the right bike.</li>
            <li>Share your live trip with anyone, and use SOS if you feel unsafe.</li>
          </ul>
        </div>
      </Card>
      <Section title="Emergency contacts" className="mt-5" action={<Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add</Button>}>
        <p className="mb-2 text-sm text-muted">If you press SOS, we send these people an SMS with your trip and location.</p>
        {q.loading ? (
          <ListSkeleton rows={2} />
        ) : q.error ? (
          <ErrorState message={q.error} onRetry={q.reload} />
        ) : !q.data?.length ? (
          <Empty icon={<UserRound className="h-8 w-8" />} title="No emergency contacts" body="Add someone you trust." action={<Button onClick={() => setOpen(true)}>Add contact</Button>} />
        ) : (
          <ul className="space-y-2">
            {q.data.map((c) => (
              <li key={c.id} className="card flex items-center gap-3 p-3.5">
                <UserRound className="h-5 w-5 text-brand-700" />
                <div className="flex-1">
                  <p className="font-semibold">
                    {c.name} {c.is_primary && <span className="text-xs font-semibold text-gold-700">· Primary</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {prettyPhone(c.phone)} {c.relationship ? `· ${c.relationship}` : ""}
                  </p>
                </div>
                <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="flex h-10 w-10 items-center justify-center rounded-full text-brand-700 hover:bg-brand-50">
                  <Phone className="h-5 w-5" />
                </a>
                <button
                  aria-label={`Remove ${c.name}`}
                  onClick={async () => {
                    const r = await confirm({ title: `Remove ${c.name}?`, confirmLabel: "Remove", danger: true });
                    if (r.ok && (await run(`rm${c.id}`, () => api.emergency.remove(c.id), "Contact removed")) !== null) q.reload();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Notice tone="red" className="mt-5">
        In danger? Call <a className="font-bold underline" href="tel:112">112</a> (emergency), <a className="font-bold underline" href="tel:191">191</a> (police) or <a className="font-bold underline" href="tel:193">193</a> (ambulance).
      </Notice>
      <Sheet open={open} onClose={() => setOpen(false)} title="Add emergency contact" footer={<Button block size="lg" onClick={() => void add()} loading={busy === "add"}>Save contact</Button>}>
        <div className="space-y-3 pb-2">
          <Field label="Name" htmlFor="cn">
            <Input id="cn" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="cp">
            <Input id="cp" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="024 000 0000" />
          </Field>
          <Field label="Relationship (optional)" htmlFor="cr">
            <Input id="cr" value={rel} onChange={(e) => setRel(e.target.value)} placeholder="Sister, friend…" />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
