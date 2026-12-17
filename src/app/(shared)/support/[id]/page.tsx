"use client";

import { Send } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useAction, useAuth, useQuery } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Notice, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";

import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
export default function Ticket() {
  const { t: tt } = useT();
  const { id } = useParams<{ id: string }>();
  const { me } = useAuth();
  const q = useQuery(() => api.support.get(Number(id)), [id], { pollMs: 20000 });
  const { busy, run } = useAction();
  const [text, setText] = useState("");
  const t = q.data;
  async function reply() {
    if ((await run("reply", () => api.support.reply(Number(id), text.trim()))) !== null) {
      setText("");
      q.reload();
    }
  }
  return (
    <div>
      <TopBar title={t?.subject || tt("Request")} sub={t?.reference} back="/support" />
      {q.loading ? (
        <Skeleton className="h-60" />
      ) : q.error || !t ? (
        <ErrorState message={tt(q.error ?? "") || tt("Not found")} onRetry={q.reload} />
      ) : (
        <>
          <Card className="flex items-center justify-between">
            <span className="text-sm text-muted">{tt("Opened {dateTime}", { dateTime: dateTime(t.created_at) })}</span>
            <Badge tone={t.status === "resolved" || t.status === "closed" ? "green" : "gold"}>{tt(t.status.replace(/_/g, " "))}</Badge>
          </Card>
          {t.resolution && <Notice tone="green" className="mt-3">{t.resolution}</Notice>}
          <div className="mt-4 space-y-2">
            {(t.messages ?? []).map((m) => {
              const mine = m.author === me?.id;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? "rounded-br-md bg-brand-700 text-white" : "rounded-bl-md bg-white ring-1 ring-line"}`}>
                    {!mine && <p className="text-xs font-bold text-gold-700">{tt("Rydnow support")}</p>}
                    <p className="whitespace-pre-wrap text-[15px]">{tt(m.body)}</p>
                    <p className={`mt-1 text-right text-[10px] ${mine ? "text-white/70" : "text-muted"}`}>{dateTime(m.created_at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {t.status !== "closed" && (
            <form
              className="sticky bottom-20 mt-4 flex gap-2 lg:bottom-4"
              onSubmit={(e) => {
                e.preventDefault();
                void reply();
              }}
            >
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder={tt("Write a reply")} aria-label={tt("Reply")} className="h-12 flex-1 rounded-2xl bg-white px-4 outline-none ring-1 ring-line focus:ring-2 focus:ring-brand-600" />
              <Button type="submit" aria-label={tt("Send")} loading={busy === "reply"} disabled={!text.trim()}>
                <Send className="h-5 w-5" />
              </Button>
            </form>
          )}
          <SupportContact prompt="Need to send documents or follow up by email? Write to" subject={"Support request " + t.reference} className="mt-5" />
        </>
      )}
    </div>
  );
}
