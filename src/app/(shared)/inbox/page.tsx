"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useAction, useQuery } from "@/components/providers";
import { Button, Empty, ErrorState, ListSkeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { relative } from "@/lib/format";

import { useT } from "@/lib/i18n";
export default function Inbox() {
  const { t } = useT();
  const q = useQuery(() => api.notifications.list(), [], { pollMs: 30000 });
  const { busy, run } = useAction();
  const unread = q.data?.unread_count ?? 0;
  async function readAll() {
    if ((await run("all", () => api.notifications.markRead("all"))) !== null) q.reload();
  }
  return (
    <div>
      <TopBar title={t("Inbox")} back={false} action={unread > 0 ? <Button size="sm" variant="ghost" onClick={() => void readAll()} loading={busy === "all"}><CheckCheck className="h-4 w-4" />{" "}{t("Mark all read")}</Button> : undefined} />
      {q.loading ? (
        <ListSkeleton rows={5} />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : !q.data?.results.length ? (
        <Empty icon={<Bell className="h-8 w-8" />} title={t("You're all caught up")} body={t("Trip updates, receipts and news from Rydnow will show here.")} />
      ) : (
        <ul className="space-y-2">
          {q.data.results.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => !n.is_read && void api.notifications.markRead([n.id]).then(q.reload)}
                className={`card flex w-full gap-3 p-4 text-left ${n.is_read ? "" : "ring-2 ring-brand-200"}`}
              >
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-gold-400"}`} aria-label={n.is_read ? undefined : t("Unread")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className={`font-semibold ${n.is_read ? "text-ink/80" : "text-ink"}`}>{t(n.title)}</span>
                    <span className="shrink-0 text-xs text-muted">{relative(n.created_at)}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{t(n.body)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
