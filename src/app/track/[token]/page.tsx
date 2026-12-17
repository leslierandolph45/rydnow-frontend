"use client";

import { Bike, ShieldCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Map } from "@/components/Map";
import { StopsProgress } from "@/components/Stops";
import { useQuery } from "@/components/providers";
import { Card, ErrorState, Skeleton, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { service } from "@/lib/format";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
export default function PublicTrack() {
  const { t } = useT();
  const { token } = useParams<{ token: string }>();
  const q = useQuery(() => api.publicTrack(token), [token], { pollMs: 8000 });
  const d = q.data;
  const r = d?.rider;
  const status = String(d?.status ?? "");
  return (
    <main id="main" className="mx-auto min-h-dvh max-w-lg px-4 pb-10 pt-4">
      <div className="flex items-center justify-between">
        <Logo size={30} />
        <span className="flex items-center gap-1 text-xs font-semibold text-muted">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />{" "}{t("Shared trip")}</span>
      </div>
      {q.loading ? (
        <Skeleton className="mt-4 h-80 rounded-3xl" />
      ) : q.error || !d ? (
        <div className="mt-6">
          <ErrorState message={t(q.error ?? "") || t("This tracking link is invalid, expired or has been revoked.")} />
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-hidden rounded-3xl ring-1 ring-line">
            <Map height={320} rider={r?.lat != null && r?.lng != null ? { lat: r.lat, lng: r.lng } : null} />
          </div>
          <Card className="mt-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-gold-300">
                <Bike className="h-6 w-6" />
              </span>
              <div className="flex-1">
                <p className="font-bold">{d.status_message ? String(d.status_message) : t(service(String(d.service_type)).label)}</p>
                <p className="text-sm text-muted">
                  {d.pickup_area ? t("From {pickup_area}", { pickup_area: d.pickup_area }) : ""}
                  {d.destination_area ? " " + tr("to {place}", { place: d.destination_area }) : ""}
                </p>
              </div>
              <StatusBadge status={status} />
            </div>
            {r && (
              <p className="mt-3 text-sm">{t("Rider:")}{" "}<b>{t(r.first_name ?? "")}</b>
                {r.eta_minutes != null && status !== "completed" ? t(" · about {eta_minutes} min away", { eta_minutes: r.eta_minutes }) : ""}
              </p>
            )}
            <p className="mt-2 text-xs text-muted">{t("Ref")}{" "}{d.reference}{t(". Phone numbers and PINs are never shown on shared links.")}</p>
          </Card>
          {Array.isArray(d.stops) && d.stops.length > 0 && (
            <StopsProgress
              className="mt-3"
              title={t("Stops on this trip")}
              started={status === "arrived"}
              stops={(d.stops as { order: number; area: string; status: "pending" | "arrived" | "done" }[]).map((st) => ({ order: st.order, address: st.area || `Stop ${st.order}`, status: st.status, landmark: "", contact_name: "" }))}
            />
          )}
        </>
      )}
    </main>
  );
}
