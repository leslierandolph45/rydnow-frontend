"use client";

import { Check, MapPin } from "lucide-react";
import type { BookingStop } from "@/lib/types";

import { useT } from "@/lib/i18n";
/** Progress through the intermediate stops: done ✓, rider here now, upcoming. */
export function StopsProgress({ stops, started, showPins = false, title = "Stops", className = "" }: { stops: Pick<BookingStop, "order" | "address" | "status" | "landmark" | "handover_pin" | "contact_name" | "skip_reason">[]; started: boolean; showPins?: boolean; title?: string; className?: string }) {
  const { t } = useT();
  if (!stops.length) return null;
  const done = stops.filter((s) => s.status === "done" || s.status === "skipped").length;
  const current = stops.find((s) => s.status !== "done" && s.status !== "skipped");
  return (
    <section className={`card p-4 ${className}`} aria-label={t(title)} data-testid="stops-progress">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold">{t(title)}</h3>
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">{t("{done} of {length} done", { done: done, length: stops.length })}</span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-brand-50" role="progressbar" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-700 to-gold-400 transition-all" style={{ width: `${(done / stops.length) * 100}%` }} />
      </div>
      <ol className="space-y-2.5">
        {stops.map((s) => {
          const isDone = s.status === "done";
          const isSkipped = s.status === "skipped";
          const isNow = started && current?.order === s.order;
          return (
            <li key={s.order} className="flex items-start gap-3">
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${isDone ? "bg-emerald-600 text-white" : isSkipped ? "bg-slate-200 text-muted" : isNow ? "bg-gold-400 text-brand-900 ring-4 ring-gold-100" : "border-2 border-brand-900 bg-white text-brand-900"}`}>
                {isDone ? <Check className="h-4 w-4" /> : s.order}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate font-semibold ${isDone ? "text-muted line-through decoration-1" : ""}`}>{s.address}</p>
                <p className="text-xs text-muted">
                  {isDone ? t("Done") : isSkipped ? t("Skipped") : isNow ? (s.status === "arrived" ? t("Rider is at this stop") : t("Rider heading here next")) : t("Upcoming")}
                  {s.contact_name ? ` · ${s.contact_name}` : ""}
                  {s.landmark ? t(" · near {landmark}", { landmark: s.landmark }) : ""}
                </p>
              </div>
              {showPins && s.handover_pin && !isDone && (
                <span className="rounded-lg bg-gold-50 px-2 py-1 text-right ring-1 ring-gold-200" aria-label={t("Stop {order} PIN {join}", { order: s.order, join: s.handover_pin.split("").join(" ") })}>
                  <span className="block text-[10px] font-bold uppercase text-gold-700">PIN</span>
                  <span className="font-mono text-base font-extrabold tracking-[0.2em] text-brand-900">{s.handover_pin}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {showPins && stops.some((s) => s.handover_pin) && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <MapPin className="h-3.5 w-3.5" />{" "}{t("Send each receiver their stop's PIN. The rider needs it to hand over.")}</p>
      )}
    </section>
  );
}
