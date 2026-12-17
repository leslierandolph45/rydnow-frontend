"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api, errorMessage } from "@/lib/api";
import { money } from "@/lib/format";
import type { Booking } from "@/lib/types";

import { useT } from "@/lib/i18n";
/** Rider: the customer wants to add stops mid-trip. Accept to add them, decline to keep the trip as it was. */
export function RiderStopRequest({ b, onChange }: { b: Booking; onChange: (next: Booking) => void }) {
  const { t } = useT();
  const toast = useToast();
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const req = b.stop_request && b.stop_request.status === "pending" ? b.stop_request : null;
  if (!req) return null;
  const q = req.quote ?? {};

  async function decide(action: "accept" | "decline") {
    if (!req) return;
    setBusy(action);
    try {
      const res = await api.bookings.stopRequestDecide(b.id, req.id, action);
      onChange(res.booking);
      toast(action === "accept" ? "success" : "info", action === "accept" ? t("Stops added. The route and fare are updated.") : t("Request declined. The trip continues as planned."));
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-300" data-testid="rider-stop-request" role="alert">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-gold-700">{t("Customer wants to add")}{" "}{req.stops.length > 1 ? `${req.stops.length} stops` : t("a stop")}</p>
        <ol className="mt-2 space-y-1.5">
          {req.stops.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <span>
                <span className="font-semibold">{s.address}</span>
                {s.contact_name && <span className="text-muted"> · {s.contact_name}</span>}
                {s.note && <span className="block text-xs text-muted">“{t(s.note)}”</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {q.new_total && (
        <div className="rounded-xl bg-surface p-3 text-sm">
          <div className="flex justify-between"><span className="text-muted">{t("Current fare")}</span><span className="font-semibold">{money(q.current_total ?? b.total_fare)}</span></div>
          <div className="flex justify-between"><span className="font-bold">{t("New fare if you accept")}</span><span className="font-extrabold text-brand-900">{money(q.new_total)}</span></div>
        </div>
      )}
      <Notice>{t("New stops come after the current stops, before the drop-off. If you decline, nothing changes.")}</Notice>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" loading={busy === "decline"} disabled={busy === "accept"} onClick={() => void decide("decline")} data-testid="stop-request-decline">{t("Decline")}</Button>
        <Button loading={busy === "accept"} disabled={busy === "decline"} onClick={() => void decide("accept")} data-testid="stop-request-accept">{t("Accept")}</Button>
      </div>
    </Card>
  );
}
