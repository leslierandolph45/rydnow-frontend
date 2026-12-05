"use client";

import { LifeBuoy, MessageSquarePlus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAction, useAuth, useConfig, useQuery } from "@/components/providers";
import { SocialLinks } from "@/components/SocialLinks";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, ListSkeleton, Notice, Section, Select, Textarea, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { relative } from "@/lib/format";

function SupportInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { role } = useAuth();
  const { config } = useConfig();
  const booking = sp.get("booking") || "";
  const q = useQuery(() => api.support.list(), []);
  const { busy, run } = useAction();
  const [open, setOpen] = useState(!!booking);
  const cats = config?.support_categories ?? [];
  const [cat, setCat] = useState(booking ? "trip" : "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const category = cat || cats[0]?.key || "other";

  async function submit() {
    const r = await run("new", () => api.support.create({ subject: subject.trim() || "Help with my trip", category, body: body.trim(), ...(booking ? { booking } : {}) }), "We've got your message. We'll reply here.");
    if (r) router.push(`/support/${r.id}`);
  }
  return (
    <div>
      <TopBar title="Help" back={role === "rider" ? "/rider/account" : "/account"} />
      {!open ? (
        <Card className="flex items-center gap-3">
          <LifeBuoy className="h-8 w-8 text-brand-700" />
          <div className="flex-1">
            <p className="font-bold">Need help?</p>
            <p className="text-sm text-muted">Report a trip problem, a payment issue or lost item.</p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <MessageSquarePlus className="h-5 w-5" /> New
          </Button>
        </Card>
      ) : (
        <Card className="space-y-3">
          <h2 className="font-bold">Tell us what happened</h2>
          {booking && <Notice>This is about trip {booking.slice(0, 8)}…</Notice>}
          <Field label="Topic" htmlFor="cat">
            <Select id="cat" value={category} onChange={(e) => setCat(e.target.value)}>
              {cats.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Short title" htmlFor="sub">
            <Input id="sub" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Charged twice" maxLength={120} />
          </Field>
          <Field label="Details" htmlFor="body">
            <Textarea id="body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What went wrong? Include amounts and times if you can." />
          </Field>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button block onClick={() => void submit()} loading={busy === "new"} disabled={body.trim().length < 5}>
              Send
            </Button>
          </div>
        </Card>
      )}
      <Section title="Your requests" className="mt-5">
        {q.loading ? (
          <ListSkeleton rows={3} />
        ) : q.error ? (
          <ErrorState message={q.error} onRetry={q.reload} />
        ) : !q.data?.length ? (
          <Empty icon={<LifeBuoy className="h-8 w-8" />} title="No requests" body="When you contact support, the conversation will show here." />
        ) : (
          <ul className="space-y-2">
            {q.data.map((t) => (
              <li key={t.id}>
                <Link href={`/support/${t.id}`} className="card flex items-center gap-3 p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{t.subject}</p>
                    <p className="text-xs text-muted">
                      {t.reference} · {relative(t.created_at)}
                    </p>
                  </div>
                  <Badge tone={t.status === "resolved" || t.status === "closed" ? "green" : t.status === "open" ? "gold" : "blue"}>{t.status.replace(/_/g, " ")}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <SocialLinks className="mt-8" compact />
    </div>
  );
}

export default function Support() {
  return (
    <Suspense>
      <SupportInner />
    </Suspense>
  );
}
