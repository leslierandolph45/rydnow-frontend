"use client";

import { Clock, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { PlaceField } from "@/components/PlacePicker";
import { Button, Card, Input, Notice, Sheet } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api, errorMessage } from "@/lib/api";
import { money, normalisePhone } from "@/lib/format";
import type { Booking, Point, StopChangeQuote } from "@/lib/types";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
type Row = { key: number; point: Point | null; contact_name: string; contact_phone: string; note: string };

const ACTIVE = ["accepted", "en-route", "arrived"];

export function waitingNote(b: Booking): string {
  const s = b.stop_settings;
  const free = s?.free_wait_minutes ?? 3;
  const rate = Number(s?.wait_per_minute ?? 0.5).toFixed(2);
  const cap = s?.wait_cap ? tr(" (up to {money} per stop)", { money: money(s.wait_cap) }) : "";
  return tr("Waiting fees: first {free} min free per stop, then GH₵{rate}/min{cap}.", { free: free, rate: rate, cap: cap });
}

function fmtClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Live waiting timer for the stop the rider is at right now. */
export function LiveWaitingTimer({ b, compact = false }: { b: Booking; compact?: boolean }) {
  const { t: tt } = useT();
  const [now, setNow] = useState(() => Date.now());
  const running = (b.stops ?? []).find((s) => s.status === "arrived");
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!running?.arrived_at) return null;
  const cfg = b.stop_settings;
  const freeMin = cfg?.free_wait_minutes ?? 3;
  const rate = Number(cfg?.wait_per_minute ?? 0.5);
  const cap = cfg?.wait_cap != null ? Number(cfg.wait_cap) : Infinity;
  const elapsed = Math.max(0, Math.floor((now - Date.parse(running.arrived_at)) / 1000));
  const freeLeft = Math.max(0, freeMin * 60 - elapsed);
  const paidMinutes = freeLeft > 0 ? 0 : Math.ceil((elapsed - freeMin * 60) / 60);
  const fee = Math.min(cap, paidMinutes * rate);
  const capped = fee >= cap && paidMinutes > 0;
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ${freeLeft > 0 ? "bg-brand-50 ring-brand-200" : "bg-gold-50 ring-gold-200"}`} data-testid="waiting-timer" role="timer" aria-live="off">
      <Clock className={`h-5 w-5 shrink-0 ${freeLeft > 0 ? "text-brand-700" : "text-gold-700"}`} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">{tt("Waiting at stop {order}", { order: running.order })}</p>
        {!compact && <p className="truncate text-sm font-semibold">{running.address}</p>}
        <p className="text-xs text-muted">
          {freeLeft > 0 ? tt("Free time left {fmtClock}", { fmtClock: fmtClock(freeLeft) }) : capped ? tt("Waiting fee has reached the cap for this stop") : tt("Paid waiting · GH₵{toFixed}/min", { toFixed: rate.toFixed(2) })}
        </p>
      </div>
      <div className="text-right">
        <p className="font-mono text-xl font-extrabold tabular-nums text-brand-900">{fmtClock(elapsed)}</p>
        <p className={`text-sm font-bold ${fee > 0 ? "text-gold-800" : "text-muted"}`}>{fee > 0 ? `+${money(fee)}` : tt("Free")}</p>
      </div>
    </div>
  );
}

/** Customer: add a stop while the trip is accepted or in progress. Shows the new quote first. */
export function CustomerAddStop({ b, onChange }: { b: Booking; onChange: (next?: Booking) => void }) {
  const { t } = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [seq, setSeq] = useState(1);
  const [quote, setQuote] = useState<StopChangeQuote | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "send" | "cancel" | null>(null);

  const cfg = b.stop_settings;
  const max = cfg?.enabled === false ? 0 : (cfg?.max_stops ?? 0);
  const existing = (b.stops ?? []).length;
  const remaining = Math.max(0, max - existing);
  const pending = b.stop_request && b.stop_request.status === "pending" ? b.stop_request : null;
  const last = b.last_stop_request;
  const canAdd = ACTIVE.includes(b.status) && !!b.rider_info && b.service_type !== "waste-bin";

  if (!canAdd && !pending) return null;

  const body = () =>
    rows
      .filter((r) => r.point && r.point.lat != null)
      .map((r) => ({ ...r.point!, contact_name: r.contact_name.trim(), contact_phone: normalisePhone(r.contact_phone) || r.contact_phone.trim(), note: r.note.trim() }));

  function start() {
    setRows([{ key: 1, point: null, contact_name: "", contact_phone: "", note: "" }]);
    setSeq(2);
    setQuote(null);
    setErr(null);
    setOpen(true);
  }

  async function preview() {
    const stops = body();
    if (!stops.length || stops.length !== rows.length) return setErr(t("Choose an address for each stop."));
    if (b.service_type === "parcel" && rows.some((r) => !r.contact_name.trim() || !normalisePhone(r.contact_phone))) return setErr(t("Add who receives the parcel at each stop (name and Ghana phone number)."));
    setBusy("preview");
    setErr(null);
    try {
      const res = await api.bookings.stopPreview(b.id, stops);
      setQuote(res.quote);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    setBusy("send");
    setErr(null);
    try {
      await api.bookings.stopRequest(b.id, body());
      toast("success", t("Sent to your rider. The trip stays the same unless they accept."));
      setOpen(false);
      onChange();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (!pending) return;
    setBusy("cancel");
    try {
      await api.bookings.stopRequestCancel(b.id, pending.id);
      toast("info", t("Stop request withdrawn."));
      onChange();
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const update = (key: number, patch: Partial<Row>) => {
    setRows((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
    setQuote(null);
  };

  return (
    <>
      {pending ? (
        <Card className="space-y-2" data-testid="stop-request-pending">
          <p className="font-bold">{t("Waiting for your rider to accept")}</p>
          <p className="text-sm text-muted">{t(pending.stops.length > 1 ? "You asked to add {length} stops" : "You asked to add {length} stop", { length: pending.stops.length })}: {pending.stops.map((s) => s.address).join(" → ")}.
            {pending.quote?.new_total ? t(" New fare if accepted: {money}.", { money: money(pending.quote.new_total) }) : ""}
          </p>
          <Button size="sm" variant="secondary" loading={busy === "cancel"} onClick={() => void cancel()}>{t("Withdraw request")}</Button>
        </Card>
      ) : (
        canAdd && (
          <Card className="space-y-2" data-testid="midtrip-add-stop">
            {last?.status === "declined" && (
              <Notice>{t("Your rider couldn't add")}{" "}{last.stops.length > 1 ? t("those stops") : t("that stop")}{last.decline_reason ? `: ${last.decline_reason}` : ""}{t(". The trip continues as planned.")}</Notice>
            )}
            {last?.status === "accepted" && <Notice tone="green">{t(last.stops.length > 1 ? "Your rider accepted the extra stops. The fare is now {money}." : "Your rider accepted the extra stop. The fare is now {money}.", { money: money(b.total_fare) })}</Notice>}
            {remaining > 0 ? (
              <Button variant="secondary" block onClick={start} data-testid="midtrip-add-stop-button">
                <Plus className="h-4 w-4" />{" "}{t("Add stop")}<span className="text-xs font-medium text-muted">{t("· {remaining} more allowed", { remaining: remaining })}</span>
              </Button>
            ) : (
              <p className="text-xs text-muted">{t("This trip already has the most stops allowed ({max}).", { max: max })}</p>
            )}
            <p className="text-xs text-muted">{t(waitingNote(b))}</p>
          </Card>
        )
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={t("Add a stop")}>
        <div className="space-y-3">
          <p className="text-sm text-muted">{t("New stops are added after your current stops, before the drop-off. You'll see the new fare before anything is sent to your rider.")}</p>
          {rows.map((r, i) => (
            <div key={r.key} className="rounded-2xl bg-surface p-2 ring-1 ring-line">
              <div className="flex items-center gap-1.5">
                <div className="min-w-0 flex-1">
                  <PlaceField kind="stop" label={t("New stop {v}", { v: i + 1 })} value={r.point} onPick={(p) => update(r.key, { point: p })} tone="stop" placeholder={t("Where should the rider stop?")} />
                </div>
                {rows.length > 1 && (
                  <button type="button" aria-label={t("Remove new stop {v}", { v: i + 1 })} onClick={() => { setRows((xs) => xs.filter((x) => x.key !== r.key)); setQuote(null); }} className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-red-600">
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 px-1 pb-1">
                {b.service_type === "parcel" && (
                  <>
                    <Input aria-label={t("New stop {v} receiver name", { v: i + 1 })} placeholder={t("Receiver name")} value={r.contact_name} onChange={(e) => update(r.key, { contact_name: e.target.value })} />
                    <Input aria-label={t("New stop {v} receiver phone", { v: i + 1 })} type="tel" inputMode="tel" placeholder={t("Phone")} value={r.contact_phone} onChange={(e) => update(r.key, { contact_phone: e.target.value })} />
                  </>
                )}
                <Input className="col-span-2" aria-label={t("New stop {v} note", { v: i + 1 })} placeholder={t("Note for the rider (optional)")} maxLength={255} value={r.note} onChange={(e) => update(r.key, { note: e.target.value })} />
              </div>
            </div>
          ))}
          {rows.length < remaining && (
            <Button size="sm" variant="secondary" onClick={() => { setRows((xs) => [...xs, { key: seq, point: null, contact_name: "", contact_phone: "", note: "" }]); setSeq((n) => n + 1); setQuote(null); }}>
              <Plus className="h-4 w-4" />{" "}{t("Add another stop")}</Button>
          )}
          {quote && (
            <Card className="space-y-2" data-testid="midtrip-quote">
              <p className="text-xs font-bold uppercase text-muted">{t("New fare")}</p>
              <div className="flex justify-between text-sm"><span className="text-muted">{t("Current fare")}</span><span className="font-semibold">{money(quote.current_total)}</span></div>
              {quote.lines.map((l) => (
                <div key={l.key} className="flex justify-between text-sm"><span className="text-muted">{t(l.label)}</span><span className="font-semibold">{money(l.amount)}</span></div>
              ))}
              <div className="flex justify-between border-t border-line pt-2"><span className="font-bold">{t("New fare")}</span><span className="text-xl font-extrabold text-brand-900">{money(quote.new_total)}</span></div>
              <p className="text-xs text-muted">{Number(quote.difference) >= 0 ? "+" : ""}{t("{money} compared with now, before any waiting fees. {waitingNote}", { money: money(quote.difference), waitingNote: waitingNote(b) })}</p>
            </Card>
          )}
          {err && <Notice tone="red">{t(err)}</Notice>}
          {quote ? (
            <Button block size="lg" loading={busy === "send"} onClick={() => void send()} data-testid="midtrip-confirm">{t("Ask rider to add · {money}", { money: money(quote.new_total) })}</Button>
          ) : (
            <Button block size="lg" loading={busy === "preview"} onClick={() => void preview()} data-testid="midtrip-preview">{t("See new fare")}</Button>
          )}
        </div>
      </Sheet>
    </>
  );
}
