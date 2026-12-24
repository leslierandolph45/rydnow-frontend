"use client";

import { MessageSquareQuote, Star } from "lucide-react";
import { useQuery } from "@/components/providers";
import { Empty, ErrorState, Section, Skeleton, Stars, TopBar } from "@/components/ui";
import { RiderRatingCard } from "@/components/RiderRatingCard";
import { api } from "@/lib/api";
import { money, relative, service } from "@/lib/format";

import { useT } from "@/lib/i18n";
export default function Ratings() {
  const { t } = useT();
  const q = useQuery(() => api.rider.ratings(), []);
  const d = q.data;
  return (
    <div>
      <TopBar title={t("Your ratings")} back="/rider/earnings" />
      {q.loading ? (
        <Skeleton className="h-48" />
      ) : q.error || !d ? (
        <ErrorState message={t(q.error ?? "") || ""} onRetry={q.reload} />
      ) : (
        <>
          <RiderRatingCard rating={d.rating_average} meta={d} breakdown={d.rating_breakdown ?? d.distribution} linkToRatings={false} />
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
