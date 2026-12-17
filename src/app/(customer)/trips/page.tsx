"use client";

import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@/components/providers";
import { Empty, ErrorState, LinkButton, ListSkeleton, Segmented, ServiceIcon, StatusBadge, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, isActive, money, service } from "@/lib/format";

import { useT } from "@/lib/i18n";
export default function Trips() {
  const { t } = useT();
  const q = useQuery(() => api.bookings.list(), [], { pollMs: 20000 });
  const [tab, setTab] = useState<"active" | "past">("active");
  const hasActive = q.data?.some((b) => isActive(b.status) || b.status === "scheduled");
  const shown = useMemo(() => {
    const list = q.data ?? [];
    const act = list.filter((b) => isActive(b.status) || b.status === "scheduled");
    return tab === "active" && (act.length || !list.length) ? act : list.filter((b) => !(isActive(b.status) || b.status === "scheduled"));
  }, [q.data, tab]);
  const effectiveTab = tab === "active" && q.data && !hasActive && q.data.length ? "past" : tab;

  return (
    <div>
      <TopBar title={t("Your trips")} back={false} />
      <Segmented
        label={t("Trips")}
        value={effectiveTab}
        onChange={setTab}
        options={[
          { value: "active", label: t("Upcoming & live") },
          { value: "past", label: t("Past") },
        ]}
      />
      <div className="mt-4">
        {q.loading ? (
          <ListSkeleton rows={5} />
        ) : q.error ? (
          <ErrorState message={t(q.error)} onRetry={q.reload} />
        ) : shown.length === 0 ? (
          <Empty icon={<ReceiptText className="h-8 w-8" />} title={effectiveTab === "active" ? t("No trips right now") : t("No past trips yet")} body={t("When you book an okada, parcel or waste pickup it will appear here with its receipt.")} action={<LinkButton href="/book?service=okada" variant="gold">{t("Book a ride")}</LinkButton>} />
        ) : (
          <ul className="space-y-2">
            {shown.map((b) => (
              <li key={b.id}>
                <Link href={`/trips/${b.id}`} className="card flex items-center gap-3 p-3.5">
                  <ServiceIcon value={b.service_type} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{b.service_type === "waste-bin" ? b.pickup.address : b.destination?.address || b.pickup.address}</p>
                    <p className="truncate text-xs text-muted">
                      {t(service(b.service_type).short)} · {dateTime(b.scheduled_for || b.created_at)} · {b.reference}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="font-bold">{money(b.total_fare)}</span>
                    <StatusBadge status={b.status} started={b.trip_started} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
