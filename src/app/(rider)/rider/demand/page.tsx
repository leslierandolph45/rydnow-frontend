"use client";

import { Flame } from "lucide-react";
import { useState } from "react";
import { Map } from "@/components/Map";
import { useLocation, useQuery } from "@/components/providers";
import { Card, ErrorState, Segmented, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
export default function Demand() {
  const { t } = useT();
  const [hours, setHours] = useState<"1" | "3" | "24">("3");
  const q = useQuery(() => api.rider.heatmap(Number(hours)), [hours], { pollMs: 60000 });
  const { pos } = useLocation();
  return (
    <div>
      <TopBar title={t("Busy areas")} sub={t("Where customers are booking")} back="/rider" />
      <Segmented label={t("Time window")} value={hours} onChange={setHours} options={[{ value: "1", label: t("Last hour") }, { value: "3", label: t("3 hours") }, { value: "24", label: t("Today") }]} />
      <div className="mt-3 overflow-hidden rounded-3xl ring-1 ring-line">
        {q.loading ? <Skeleton className="h-[420px]" /> : q.error ? <ErrorState message={t(q.error)} onRetry={q.reload} /> : <Map height={420} heat={q.data?.points ?? []} me={pos} />}
      </div>
      <Card className="mt-3 flex items-center gap-3">
        <Flame className="h-7 w-7 text-red-500" />
        <div className="flex-1 text-sm">
          <p className="font-bold">{q.data ? tr("{total} bookings", { total: q.data.total }) : "—"}</p>
          <p className="text-muted">{t("Red is busiest, gold is busy, blue is steady. Updated every minute.")}</p>
        </div>
      </Card>
    </div>
  );
}
