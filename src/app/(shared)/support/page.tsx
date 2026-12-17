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

import { useT } from "@/lib/i18n";
import { SupportEmailCard } from "@/components/SupportContact";
function SupportInner() {
  const { t: tt } = useT();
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
    const r = await run("new", () => api.support.create({ subject: subject.trim() || "Help with my trip", category, body: body.trim(), ...(booking ? { booking } : {}) }), tt("We've got your message. We'll reply here."));
    if (r) router.push(`/support/${r.id}`);
  }
  return (
    <div>
      <TopBar title={tt("Help")} back={role === "rider" ? "/rider/account" : "/account"} />
      {!open ? (
        <Card className="flex items-center gap-3">
          <LifeBuoy className="h-8 w-8 text-brand-700" />
          <div className="flex-1">
            <p className="font-bold">{tt("Need help?")}</p>
            <p className="text-sm text-muted">{tt("Report a trip problem, a payment issue or lost item.")}</p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <MessageSquarePlus className="h-5 w-5" />{" "}{tt("New")}</Button>
        </Card>
      ) : (
        <Card className="space-y-3">
          <h2 className="font-bold">{tt("Tell us what happened")}</h2>
          {booking && <Notice>{tt("This is about trip {slice}…", { slice: booking.slice(0, 8) })}</Notice>}
          <Field label={tt("Topic")} htmlFor="cat">
            <Select id="cat" value={category} onChange={(e) => setCat(e.target.value)}>
              {cats.map((c) => (
                <option key={c.key} value={c.key}>
                  {tt(c.label)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={tt("Short title")} htmlFor="sub">
            <Input id="sub" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={tt("e.g. Charged twice")} maxLength={120} />
          </Field>
          <Field label={tt("Details")} htmlFor="body">
            <Textarea id="body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder={tt("What went wrong? Include amounts and times if you can.")} />
          </Field>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>{tt("Cancel")}</Button>
            <Button block onClick={() => void submit()} loading={busy === "new"} disabled={body.trim().length < 5}>{tt("Send")}</Button>
          </div>
        </Card>
      )}
      <Section title={tt("Your requests")} className="mt-5">
        {q.loading ? (
          <ListSkeleton rows={3} />
        ) : q.error ? (
          <ErrorState message={tt(q.error)} onRetry={q.reload} />
        ) : !q.data?.length ? (
          <Empty icon={<LifeBuoy className="h-8 w-8" />} title={tt("No requests")} body={tt("When you contact support, the conversation will show here.")} />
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
                  <Badge tone={t.status === "resolved" || t.status === "closed" ? "green" : t.status === "open" ? "gold" : "blue"}>{tt(t.status.replace(/_/g, " "))}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <SupportEmailCard subject="Help request" className="mt-5" />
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
