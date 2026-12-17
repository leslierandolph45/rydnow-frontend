"use client";

import { Pause, Play, Plus, Repeat, SkipForward } from "lucide-react";
import { useState } from "react";
import { PlaceField } from "@/components/PlacePicker";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Empty, ErrorState, Field, Input, ListSkeleton, Segmented, Select, Sheet, ServiceIcon, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { dateOnly, PAYMENT_LABEL, service } from "@/lib/format";
import type { Point } from "@/lib/types";

import { useT } from "@/lib/i18n";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FREQ: Record<string, string> = { daily: "Every day", weekly: "Weekly", biweekly: "Every 2 weeks", monthly: "Monthly" };

export default function Recurring() {
  const { t } = useT();
  const q = useQuery(() => api.recurring.list(), []);
  const { busy, run } = useAction();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [svc, setSvc] = useState<"okada" | "waste-bin">("okada");
  const [freq, setFreq] = useState("weekly");
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [dom, setDom] = useState("1");
  const [time, setTime] = useState("07:30");
  const [from, setFrom] = useState<Point | null>(null);
  const [to, setTo] = useState<Point | null>(null);
  const [pay, setPay] = useState("cash");

  async function create() {
    if (!from?.lat) return toast("error", t("Choose the pickup point."));
    if (svc === "okada" && !to?.lat) return toast("error", t("Choose the drop-off point."));
    if ((freq === "weekly" || freq === "biweekly") && !days.length) return toast("error", t("Pick at least one day."));
    const r = await run(
      "create",
      () =>
        api.recurring.create({
          service_type: svc,
          frequency: freq,
          weekdays: freq === "weekly" || freq === "biweekly" ? days.sort().join(",") : "",
          day_of_month: freq === "monthly" ? Number(dom) : null,
          pickup_time: time,
          pickup_address: from.address,
          pickup_lat: from.lat,
          pickup_lng: from.lng,
          pickup_landmark: from.landmark ?? "",
          destination_address: svc === "okada" ? to?.address : "",
          destination_lat: svc === "okada" ? to?.lat : null,
          destination_lng: svc === "okada" ? to?.lng : null,
          payment_method: pay,
          activate: true,
        }),
      t("Repeat booking set up"),
    );
    if (r) {
      setOpen(false);
      q.reload();
    }
  }
  async function act(id: number, a: "pause" | "resume" | "skip") {
    const r = await run(`${a}${id}`, () => api.recurring.action(id, a), a === "skip" ? t("Next date skipped") : a === "pause" ? t("Paused") : t("Resumed"));
    if (r) q.reload();
  }

  return (
    <div>
      <TopBar title={t("Repeat bookings")} back="/account" action={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{" "}{t("New")}</Button>} />
      {q.loading ? (
        <ListSkeleton />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon={<Repeat className="h-8 w-8" />} title={t("No repeat bookings")} body={t("Set up your daily ride to work or a weekly waste pickup once, and Rydnow books it for you.")} action={<Button onClick={() => setOpen(true)}>{t("Set one up")}</Button>} />
      ) : (
        <ul className="space-y-3">
          {q.data.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex items-start gap-3">
                <ServiceIcon value={r.service_type} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {t(service(r.service_type).short)} · {t(FREQ[r.frequency]) ?? t(r.frequency)}
                    {r.weekdays ? ` (${r.weekdays.split(",").map((d) => DAYS[Number(d)]).join(", ")})` : ""}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {r.pickup_address}
                    {r.destination_address ? ` → ${r.destination_address}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {t(r.pickup_time?.slice(0, 5) ?? "")} · {t(PAYMENT_LABEL[r.payment_method]) ?? t(r.payment_method)}{" "}{t("· Next: {dateOnly}", { dateOnly: dateOnly(r.next_booking_date) })}</p>
                </div>
                <Badge tone={r.status === "active" ? "green" : r.status === "paused" ? "gold" : "grey"}>{t(r.status)}</Badge>
              </div>
              <div className="mt-3 flex gap-2">
                {r.status === "active" ? (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => void act(r.id, "skip")} loading={busy === `skip${r.id}`}>
                      <SkipForward className="h-4 w-4" />{" "}{t("Skip next")}</Button>
                    <Button size="sm" variant="secondary" onClick={() => void act(r.id, "pause")} loading={busy === `pause${r.id}`}>
                      <Pause className="h-4 w-4" />{" "}{t("Pause")}</Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => void act(r.id, "resume")} loading={busy === `resume${r.id}`}>
                    <Play className="h-4 w-4" />{" "}{t("Resume")}</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={t("New repeat booking")} footer={<Button block size="lg" onClick={() => void create()} loading={busy === "create"}>{t("Save")}</Button>}>
        <div className="space-y-4 pb-2">
          <Segmented label={t("Service")} value={svc} onChange={setSvc} options={[{ value: "okada", label: t("Okada ride") }, { value: "waste-bin", label: t("Waste pickup") }]} />
          <PlaceField label={t("Pickup")} value={from} onPick={setFrom} placeholder={t("Choose pickup")} />
          {svc === "okada" && <PlaceField label={t("Drop-off")} value={to} onPick={setTo} tone="gold" placeholder={t("Choose drop-off")} />}
          <Field label={t("How often")} htmlFor="fq">
            <Select id="fq" value={freq} onChange={(e) => setFreq(e.target.value)}>
              {Object.entries(FREQ).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          {(freq === "weekly" || freq === "biweekly") && (
            <div className="grid grid-cols-7 gap-1" role="group" aria-label={t("Days")}>
              {DAYS.map((d, i) => (
                <button key={d} type="button" aria-pressed={days.includes(i)} onClick={() => setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))} className={`h-11 rounded-xl text-xs font-bold ring-1 ${days.includes(i) ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-line"}`}>
                  {d}
                </button>
              ))}
            </div>
          )}
          {freq === "monthly" && (
            <Field label={t("Day of the month")} htmlFor="dom">
              <Input id="dom" type="number" min={1} max={28} value={dom} onChange={(e) => setDom(e.target.value)} />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Pickup time")} htmlFor="tm">
              <Input id="tm" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
            <Field label={t("Pay with")} htmlFor="py">
              <Select id="py" value={pay} onChange={(e) => setPay(e.target.value)}>
                <option value="cash">{t("Cash")}</option>
                <option value="wallet">{t("Rydnow wallet")}</option>
                <option value="momo">{t("Mobile Money")}</option>
              </Select>
            </Field>
          </div>
          <p className="text-xs text-muted">{t("Each booking is priced from today's fares when it is created. You can skip a date or pause any time.")}</p>
        </div>
      </Sheet>
    </div>
  );
}
