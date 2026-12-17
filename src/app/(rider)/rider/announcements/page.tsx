"use client";

import { Megaphone } from "lucide-react";
import { useQuery } from "@/components/providers";
import { Badge, Empty, ErrorState, ListSkeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { dateOnly, service } from "@/lib/format";

import { useT } from "@/lib/i18n";
export default function Announcements() {
  const { t } = useT();
  const q = useQuery(() => api.rider.announcements(), []);
  return (
    <div>
      <TopBar title={t("News from Rydnow")} back="/rider/account" />
      {q.loading ? (
        <ListSkeleton />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon={<Megaphone className="h-8 w-8" />} title={t("No news right now")} body={t("Updates for riders will show here.")} />
      ) : (
        <ul className="space-y-3">
          {q.data.map((a) => (
            <li key={a.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold">{t(a.title)}</h2>
                <span className="shrink-0 text-xs text-muted">{dateOnly(a.published_at)}</span>
              </div>
              {a.service_key && <Badge tone="blue" className="mt-1">{t(service(a.service_key).short)}</Badge>}
              <p className="mt-2 whitespace-pre-wrap text-[15px] text-ink/85">{t(a.body)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
