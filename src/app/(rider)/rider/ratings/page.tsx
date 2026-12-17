"use client";

import { MessageSquareQuote, Star } from "lucide-react";
import { useQuery } from "@/components/providers";
import { Card, Empty, ErrorState, Section, Skeleton, Stars, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { money, relative, service } from "@/lib/format";

import { useT } from "@/lib/i18n";
export default function Ratings() {
  const { t } = useT();
  const q = useQuery(() => api.rider.ratings(), []);
  const d = q.data;
  const max = d ? Math.max(1, ...Object.values(d.distribution)) : 1;
  return (
    <div>
      <TopBar title={t("Your ratings")} back="/rider/earnings" />
      {q.loading ? (
        <Skeleton className="h-48" />
      ) : q.error || !d ? (
        <ErrorState message={t(q.error ?? "") || ""} onRetry={q.reload} />
      ) : (
        <>
          <Card className="flex items-center gap-5">
            <div className="text-center">
              <p className="text-5xl font-extrabold text-brand-900">{d.rating_average ? d.rating_average.toFixed(1) : "—"}</p>
              <Stars value={Math.round(d.rating_average)} size={16} />
              <p className="mt-1 text-xs text-muted">{t("{rating_count} ratings", { rating_count: d.rating_count })}</p>
            </div>
            <div className="flex-1 space-y-1">
              {[5, 4, 3, 2, 1].map((n) => (
                <div key={n} className="flex items-center gap-2 text-xs">
                  <span className="w-3 font-semibold">{n}</span>
                  <Star className="h-3 w-3 fill-gold-400 text-gold-400" />
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                    <div className="h-full rounded-full bg-gold-400" style={{ width: `${((d.distribution[String(n)] ?? 0) / max) * 100}%` }} />
                  </div>
                  <span className="w-8 text-right text-muted">{d.distribution[String(n)] ?? 0}</span>
                </div>
              ))}
            </div>
          </Card>
          <Section title={t("What customers said")} className="mt-5">
            {d.results.length === 0 ? (
              <Empty icon={<MessageSquareQuote className="h-8 w-8" />} title={t("No ratings yet")} body={t("Ratings from customers appear here after trips.")} />
            ) : (
              <ul className="space-y-2">
                {d.results.map((r) => (
                  <li key={r.reference} className="card p-4">
                    <div className="flex items-center justify-between">
                      <Stars value={r.rating} size={16} />
                      <span className="text-xs text-muted">
                        {t(service(r.service_type).short)} · {relative(r.rated_at)}
                      </span>
                    </div>
                    {r.comment && <p className="mt-2 text-[15px]">“{r.comment}”</p>}
                    {Number(r.tip) > 0 && <p className="mt-1 text-sm font-semibold text-emerald-700">{t("+{money} tip", { money: money(r.tip) })}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
