"use client";

import { Bike, CheckCircle2, Copy, KeyRound, MessageCircle, Phone, Receipt, Share2, ShieldAlert, Star, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AuthedImage } from "@/components/AuthedImage";
import { Map } from "@/components/Map";
import { MapSheet } from "@/components/MapSheet";
import { useConfig, useConfirm, useQuery, useToast, useAction } from "@/components/providers";
import { StopsProgress } from "@/components/Stops";
import { CustomerAddStop, LiveWaitingTimer } from "@/components/MidTripStops";
import { ChatSheet, shareTrip, SosSheet, useMaskedCall } from "@/components/TripTools";
import { Badge, Button, Card, ErrorState, Input, Notice, Sheet, Skeleton, Stars, StatusBadge, Textarea, TopBar, ServiceIcon } from "@/components/ui";
import { api, DEMO_MODE, errorMessage } from "@/lib/api";
import { appUrl, dateTime, initials, isActive, money, NETWORK_LABEL, normalisePhone, PAYMENT_LABEL, service, timeOnly } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
import { composeFeedback, FeedbackTags, RatingBadge } from "@/components/RatingBadge";
import type { Booking } from "@/lib/types";
import { customerDisposal, wasteCategoryLabel, wasteCategoryOf, wasteDescriptionOf } from "@/lib/waste";

const TIPS = ["0", "2", "5", "10"];

function PinCard({ label, hint, pin }: { label: string; hint: string; pin: string }) {
  const { t } = useT();
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-gold-50 p-3.5 ring-1 ring-gold-200">
      <KeyRound className="h-6 w-6 shrink-0 text-gold-700" />
      <div className="flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-gold-700">{t(label)}</p>
        <p className="text-xs text-ink/70">{t(hint)}</p>
      </div>
      <span className="font-mono text-2xl font-extrabold tracking-[0.25em] text-brand-900" aria-label={`${label} ${pin.split("").join(" ")}`}>
        {pin}
      </span>
    </div>
  );
}

function Finding({ b }: { b: Booking }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center py-4 text-center" role="status" aria-live="polite">
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="absolute inset-0 rounded-full bg-gold-300/40" />
        <span className="absolute inset-3 rounded-full bg-gold-300/55" />
        <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-brand-700 text-gold-300 shadow-lg">
          <Bike className="h-8 w-8" />
        </span>
      </div>
      <h2 className="mt-3 text-xl font-extrabold text-brand-900">{t("trip.finding")}</h2>
      <p className="mt-1 max-w-xs text-sm text-muted">{t(b.status_message) || t("trip.findingHint")}</p>
    </div>
  );
}

function RiderCard({ b, onChat, onCall, calling }: { b: Booking; onChat: () => void; onCall: () => void; calling: boolean }) {
  const { t } = useT();
  const r = b.rider_info;
  const tr = b.tracking?.rider;
  const name = r?.first_name || tr?.first_name || t("Your rider");
  return (
    <Card>
      <div className="flex items-center gap-3">
        {r?.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photo_url} alt="" className="h-14 w-14 rounded-full object-cover ring-2 ring-gold-300" />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-lg font-bold text-white ring-2 ring-gold-300">{initials(name)}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold leading-tight">{t(name)}</p>
          <p className="flex items-center gap-1 text-sm text-muted">
            <RatingBadge rating={r?.rating ?? tr?.rating ?? null} count={r?.rating_count ?? tr?.rating_count} tier={r?.rating_tier ?? tr?.rating_tier} /> · {r?.completed_trips ?? 0}{" "}{t("trips")}</p>
          {r?.bike && <p className="truncate text-xs text-muted">{r.bike}</p>}
        </div>
        {r?.plate_number && (
          <span className="rounded-lg border-2 border-brand-900 bg-white px-2 py-1 font-mono text-sm font-extrabold tracking-wider text-brand-900" aria-label={t("Plate {plate_number}", { plate_number: r.plate_number })}>
            {r.plate_number}
          </span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onChat}>
          <MessageCircle className="h-5 w-5" />{" "}{t("Message")}</Button>
        <Button variant="secondary" onClick={onCall} loading={calling}>
          <Phone className="h-5 w-5" />{" "}{t("Call")}</Button>
      </div>
    </Card>
  );
}

function PaySheet({ b, open, onClose, onDone }: { b: Booking; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useT();
  const { config } = useConfig();
  const toast = useToast();
  const [method, setMethod] = useState<"momo" | "card">("momo");
  const [network, setNetwork] = useState("mtn");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const cardTotal = b.fare_breakdown?.amount_due_by_card;
  const giftDue = Number(b.gift_applied ?? 0) > 0 && b.amount_to_pay !== undefined ? b.amount_to_pay : null;
  async function go() {
    if (method === "momo" && !normalisePhone(phone)) return toast("error", t("Enter a Ghana Mobile Money number."));
    setBusy(true);
    try {
      const i = await api.bookings.pay(b.id, method === "momo" ? { method, network, phone: normalisePhone(phone)! } : { method, callback_url: appUrl(`/payments/callback?booking=${b.id}`) });
      const url = i.authorization_url || i.next_action?.authorization_url;
      if (method === "card" && url && !DEMO_MODE) return window.location.assign(url);
      toast("info", i.display_text || t("Approve the prompt on your phone to pay."));
      onDone();
      onClose();
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title={t("Pay for this trip")} footer={<Button block size="lg" variant="gold" loading={busy} onClick={() => void go()}>{t("Pay {money}", { money: money(giftDue ?? (method === "card" ? cardTotal ?? b.total_fare : b.total_fare)) })}</Button>}>
      <div className="space-y-3 pb-2">
        <div className="grid grid-cols-2 gap-2">
          {(["momo", "card"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m} className={`h-12 rounded-xl font-semibold ring-1 ${method === m ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-line"}`}>
              {m === "momo" ? t("Mobile Money") : t("Card")}
            </button>
          ))}
        </div>
        {method === "momo" ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              {(config?.momo_networks ?? []).map((n) => (
                <button key={n.key} type="button" onClick={() => setNetwork(n.key)} aria-pressed={network === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${network === n.key ? "bg-gold-400 ring-gold-500" : "bg-surface ring-line"}`}>
                  {t(NETWORK_LABEL[n.key]?.split(" ")[0]) ?? t(n.label)}
                </button>
              ))}
            </div>
            <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("MoMo number")} aria-label={t("Mobile Money number")} />
          </>
        ) : (
          b.fare_breakdown && Number(b.fare_breakdown.card_fee?.amount) > 0 && <Notice>{t("Card processing fee {money} is added. Total by card {money2}.", { money: money(b.fare_breakdown.card_fee.amount), money2: money(cardTotal) })}</Notice>
        )}
      </div>
    </Sheet>
  );
}

export default function TripPage() {
  const { t: tt } = useT();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const { config } = useConfig();
  const { t } = useT();
  const { busy, run } = useAction();
  // One poll: the booking payload carries the tracking snapshot, so there is no separate
  // /tracking/ call that can race the trip ending (that endpoint answers 409 once it's over).
  const q = useQuery(() => api.bookings.get(id), [id], { pollMs: 4000 });
  const b = q.data;
  const live = b && isActive(b.status);
  const [chat, setChat] = useState(false);
  const [sos, setSos] = useState(false);
  const [paying, setPaying] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tip, setTip] = useState("0");
  const { call, busy: calling, info } = useMaskedCall(id, "customer");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  // ETA bubble on the map: pickup while the rider is coming, drop-off once the trip has started.
  const mapEta = b?.tracking?.rider?.eta_minutes;
  const mapLabels = useMemo(() => {
    if (mapEta == null || !b || b.status === "arrived") return undefined;
    const txt = mapEta <= 1 ? "1 min" : `${Math.round(mapEta)} min`;
    return b.trip_started ? { dropoff: txt } : { pickup: txt };
  }, [mapEta, b]);

  const riderPos = useMemo(() => {
    const r = b?.tracking?.rider;
    return r?.lat != null && r?.lng != null ? { lat: r.lat, lng: r.lng } : null;
  }, [b]);

  if (q.loading)
    return (
      <div className="space-y-3 pt-3">
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  if (q.error || !b) return <ErrorState message={tt(q.error ?? "") || tt("Trip not found.")} onRetry={q.reload} />;

  const started = !!b.trip_started;
  const disposal = customerDisposal(b);
  const wasteText = wasteDescriptionOf(b);
  const wasteKind = wasteCategoryLabel(wasteCategoryOf(b));
  const freeUntil = b.free_cancellation_until ? new Date(b.free_cancellation_until).getTime() : null;
  const inFree = !b.rider_id || (freeUntil != null && freeUntil > now);
  const fee = config?.cancellation.fee ?? b.cancellation_fee;
  const canCancel = live && !started;
  const unpaid = ["momo", "mobile_money", "card"].includes(String(b.payment_method)) && !["paid", "succeeded", "success"].includes(b.payment_status) && b.status !== "cancelled" && !(Number(b.gift_applied ?? 0) > 0 && Number(b.amount_to_pay ?? 1) <= 0);
  const eta = b.tracking?.rider?.eta_minutes;
  const sheetMode: boolean = !!live || b.status === "scheduled";
  const headline = b.status === "pending" ? t("trip.finding") : b.status === "collected" ? "Collected" : b.status === "arrived" ? (started ? t("trip.onTrip") : t("trip.arrived")) : b.status === "accepted" || b.status === "en-route" ? t("trip.onTheWay") : null;

  async function cancel() {
    const body = inFree ? (
      <p>{tt("Cancelling now is free.")}</p>
    ) : (
      <p>{tt("Your rider is already on the way. A cancellation fee of")}{" "}<b>{money(fee)}</b>{" "}{tt("applies.")}</p>
    );
    const r = await confirm({ title: tt("Cancel this booking?"), body, confirmLabel: tt("Yes, cancel"), danger: true, reason: { label: tt("Why are you cancelling? (optional)"), placeholder: tt("e.g. Plans changed") } });
    if (!r.ok) return;
    const res = await run("cancel", () => api.bookings.cancel(id, r.reason || "Cancelled by customer"), tt("Booking cancelled"));
    if (res) q.setData(res);
  }
  async function rate() {
    if (!rating) return toast("error", tt("Tap a star to rate."));
    const res = await run("rate", () => api.bookings.rate(id, rating, composeFeedback(tags, comment), tip !== "0" ? tip : undefined), tt("Thanks for your rating!"));
    if (res) q.setData(res);
  }

  return (
    <div className="pb-6">
      <TopBar title={b.status === "completed" ? tt("Trip receipt") : tt(service(b.service_type).label)} sub={b.reference} back="/trips" action={live ? <button onClick={() => setSos(true)} className="flex h-10 items-center gap-1 rounded-full bg-red-600 px-3 text-sm font-bold text-white" aria-label={tt("SOS — safety")}>
            <ShieldAlert className="h-4 w-4" /> SOS
          </button> : undefined} />

      {sheetMode ? (
        <MapSheet
          peek={b.status === "pending" ? 330 : 380}
          map={(pb) => (
            <Map
              height="100%"
              paddingBottom={pb}
              pickup={b.pickup}
              dropoff={b.destination}
              stops={(b.stops ?? []).map((st) => ({ lat: st.lat, lng: st.lng, done: st.status === "done" }))}
              rider={b.status === "pending" ? null : riderPos}
              labels={mapLabels}
            />
          )}
        >
        {live && (
          <Card className="slide-up">
            {b.status === "pending" ? (
              <Finding b={b} />
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <h2 className="text-xl font-extrabold text-brand-900">{tt(headline ?? "")}</h2>
                  <p className="text-sm text-muted">{tt((() => {
                    const next = b.trip_started ? (b.stops ?? []).find((st) => st.status !== "done" && st.status !== "skipped") : undefined;
                    if (!next) return b.status_message;
                    return next.status === "arrived" ? tt("Rider is at stop {order} of {length}", { order: next.order, length: b.stops.length }) : tt("Heading to stop {order} of {length}", { order: next.order, length: b.stops.length });
                  })())}</p>
                </div>
                {eta != null && b.status !== "arrived" && (
                  <div className="rounded-2xl bg-brand-700 px-3 py-2 text-center text-white">
                    <p className="text-2xl font-extrabold leading-none">{eta}</p>
                    <p className="text-[10px] font-semibold uppercase">{tt("min")}</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}
        {b.status === "scheduled" && <Notice>{tt("Scheduled for {dateTime}. We'll find a rider shortly before.", { dateTime: dateTime(b.scheduled_for) })}</Notice>}

        {live && b.status !== "pending" && <RiderCard b={b} onChat={() => setChat(true)} onCall={() => void call()} calling={calling} />}
        {info && <Notice>{tt("Calling through Rydnow's private line {number}. If it doesn't connect, use Message.", { number: info.number })}</Notice>}

        {live && b.start_pin && !started && <PinCard label={t("trip.pin")} hint={t("trip.pinHint")} pin={b.start_pin} />}
        {live && b.service_type === "parcel" && b.handover_pin && !b.handover_verified && <PinCard label={t("trip.deliveryPin")} hint={t("trip.deliveryPinHint")} pin={b.handover_pin} />}

        {live && <LiveWaitingTimer b={b} compact />}
        {live && <CustomerAddStop b={b} onChange={() => void q.reload()} />}

        {!!b.stops?.length && (live || b.status === "scheduled") && <StopsProgress stops={b.stops} started={!!started} showPins={b.service_type === "parcel"} title={tt("Your {length} stop{v}", { length: b.stops.length, v: b.stops.length > 1 ? "s" : "" })} />}

        {live && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => void shareTrip(id, toast)}>
              <Share2 className="h-5 w-5" /> {t("trip.share")}
            </Button>
            <Button variant="secondary" onClick={() => setSos(true)} className="!text-red-700">
              <ShieldAlert className="h-5 w-5" />{" "}{tt("Safety")}</Button>
          </div>
        )}

        {b.status === "completed" && (
          <Card className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-2 text-xl font-extrabold text-brand-900">{b.service_type === "parcel" ? tt("Delivered") : b.service_type === "waste-bin" ? (disposal ? tt("Disposed") : tt("Collected")) : tt("You've arrived")}</h2>
            <p className="text-sm text-muted">{dateTime(b.completed_at || b.created_at)}</p>
          </Card>
        )}
        {b.status === "cancelled" && <Notice tone="grey" icon={<X className="h-5 w-5" />}>{tt("This booking was cancelled")}{b.cancellation_reason ? `: ${b.cancellation_reason}` : "."}{Number(b.cancellation_fee) > 0 ? tt(" A fee of {money} applied.", { money: money(b.cancellation_fee) }) : ""}</Notice>}
        {b.status === "failed" && (
          <Notice tone="red">
            {tt(b.failure_reason ?? "") || tt("We couldn't find a rider this time.")} <Link href={`/book?service=${b.service_type}`} className="font-bold underline">{tt("Try again")}</Link>
          </Notice>
        )}

        {b.status === "completed" && b.customer_rating == null && b.rider_id && (
          <Card>
            <h3 className="text-center text-lg font-bold">{t("trip.rate")}</h3>
            <p className="text-center text-sm text-muted">{tt("Rate")}{" "}{tt(b.rider_info?.first_name ?? "") || tt("your rider")}</p>
            <div className="mt-3">
              <Stars value={rating} onChange={setRating} size={40} />
            </div>
            {rating > 0 && (
              <div className="mt-4 space-y-3">
                <div>
                  <p className="mb-2 text-sm font-semibold">{tt("Add a tip? (100% goes to your rider)")}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {TIPS.map((v) => (
                      <button key={v} type="button" onClick={() => setTip(v)} aria-pressed={tip === v} className={`h-12 rounded-xl font-bold ring-1 ${tip === v ? "bg-gold-400 text-brand-900 ring-gold-500" : "bg-white ring-line"}`}>
                        {v === "0" ? tt("No tip") : `GH₵${v}`}
                      </button>
                    ))}
                  </div>
                </div>
                <FeedbackTags kind="rider" rating={rating} selected={tags} onChange={setTags} />
                <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={tt("Anything to add? (optional)")} aria-label={tt("Comment")} />
                <Button block variant="gold" size="lg" onClick={() => void rate()} loading={busy === "rate"}>{tt("Submit rating")}</Button>
              </div>
            )}
          </Card>
        )}
        {b.customer_rating != null && (
          <Card className="flex items-center justify-between">
            <span className="font-semibold">{tt("You rated")}</span>
            <Stars value={b.customer_rating} size={22} />
          </Card>
        )}

        {/* Details & receipt */}
        <Card className="space-y-3">
          <div className="flex items-center gap-3">
            <ServiceIcon value={b.service_type} size={40} />
            <div className="flex-1">
              <p className="font-bold">{tt(service(b.service_type).label)}</p>
              <p className="text-xs text-muted">{tt("Booked {dateTime}", { dateTime: dateTime(b.created_at) })}</p>
            </div>
            <StatusBadge status={b.status} started={started} />
          </div>
          <ol className="relative space-y-3 border-l-2 border-dashed border-line pl-4">
            <li>
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-brand-700" />
              <p className="text-xs font-semibold uppercase text-muted">{b.service_type === "waste-bin" ? tt("Collect from") : tt("Pickup")}</p>
              <p className="font-semibold">{b.pickup.address}</p>
              {b.pickup.landmark && <p className="text-xs text-muted">{tt("Near {landmark}", { landmark: b.pickup.landmark })}</p>}
            </li>
            {(b.stops ?? []).map((st) => (
              <li key={st.order}>
                <span className={`absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 ${st.status === "done" ? "border-emerald-600 bg-emerald-600" : "border-brand-900 bg-white"}`} />
                <p className="text-xs font-semibold uppercase text-muted">{tt("Stop {order}", { order: st.order })}{st.added_mid_trip ? tt(" · added during trip") : ""}{st.status === "skipped" ? tt(" · skipped") : ""}</p>
                <p className="font-semibold">{st.address}</p>
                {(st.arrived_at || st.departed_at || st.completed_at) && (
                  <p className="text-xs text-muted">
                    {st.arrived_at ? tt("Arrived {timeOnly}", { timeOnly: timeOnly(st.arrived_at) }) : ""}
                    {st.departed_at || st.completed_at ? tt(" · Left {timeOnly}", { timeOnly: timeOnly((st.departed_at || st.completed_at)!) }) : ""}
                  </p>
                )}
                {st.status === "skipped" && st.skip_reason && <p className="text-xs text-muted">{tt("Skipped: {skip_reason}", { skip_reason: st.skip_reason })}</p>}
                {(() => {
                  const w = b.waiting?.stops.find((x) => x.order === st.order);
                  return w && Number(w.fee) > 0 ? <p className="text-xs font-semibold text-gold-800">{tt("Waiting charge {money} ({billable_minutes} paid min)", { money: money(w.fee), billable_minutes: w.billable_minutes })}</p> : null;
                })()}
              </li>
            ))}
            {b.destination && (
              <li>
                <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-gold-400" />
                <p className="text-xs font-semibold uppercase text-muted">{tt("Drop-off")}</p>
                <p className="font-semibold">{b.destination.address}</p>
              </li>
            )}
          </ol>
          {(b.passenger_name || b.recipient_name) && <p className="text-sm text-muted">{b.service_type === "parcel" ? tt("Receiver: {recipient_name}", { recipient_name: b.recipient_name }) : tt("Passenger: {passenger_name}", { passenger_name: b.passenger_name })}</p>}
          {wasteText && (
            <p className="text-sm">
              <span className="font-semibold">{tt("Waste:")}{" "}</span>
              {tt(wasteText)}
              {wasteKind ? <span className="text-muted"> · {tt(wasteKind)}</span> : null}
            </p>
          )}
        </Card>

        {b.loading_proof?.photo_url && (
          <Card className="space-y-3">
            <p className="text-xs font-semibold uppercase text-muted">{tt("Loaded at {dateTime}", { dateTime: dateTime(b.loading_proof.captured_at || b.loading_proof.created_at) })}</p>
            <AuthedImage src={b.loading_proof.photo_url} alt={tt("Photo of the waste being loaded")} />
          </Card>
        )}

        {disposal && (
          <Card className="space-y-3" data-testid="disposal-proof">
            <p className="text-xs font-semibold uppercase text-emerald-800">{tt("Disposed at {dateTime}", { dateTime: dateTime(disposal.at) })}</p>
            {disposal.proof.matched_site ? <p className="text-sm text-muted">{disposal.proof.matched_site}</p> : null}
            <div className="overflow-hidden rounded-2xl">
              <Map height={180} pickup={b.pickup} disposal={{ lat: disposal.proof.latitude, lng: disposal.proof.longitude }} />
            </div>
            <AuthedImage src={disposal.proof.photo_url} alt={tt("Photo of where the waste was disposed")} />
          </Card>
        )}

        <Card className="space-y-2" aria-label={tt("Receipt")}>
          <h3 className="flex items-center gap-2 font-bold">
            <Receipt className="h-5 w-5 text-brand-700" />{" "}{tt("Payment")}</h3>
          {(b.fare_breakdown?.lines ?? []).map((l) => (
            <div key={l.key} className="flex justify-between text-sm">
              <span className="text-muted">{tt(l.label)}</span>
              <span className="font-semibold">{money(l.amount)}</span>
            </div>
          ))}
          {Number(b.tip_amount) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt("Tip")}</span>
              <span className="font-semibold">{money(b.tip_amount)}</span>
            </div>
          )}
          {b.payment_method === "card" && Number(b.fare_breakdown?.card_fee?.amount ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt(b.fare_breakdown!.card_fee.label) || t("book.cardFee")}</span>
              <span className="font-semibold">{money(b.fare_breakdown!.card_fee.amount)}</span>
            </div>
          )}
          {Number(b.gift_applied ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt("Paid with gift balance")}</span>
              <span className="font-semibold text-emerald-700">− {money(b.gift_applied)}</span>
            </div>
          )}
          {Number(b.gift_returned ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt("Gift balance returned")}</span>
              <span className="font-semibold">{money(b.gift_returned)}</span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-line pt-2">
            <span className="font-bold">{Number(b.gift_applied ?? 0) > 0 ? tt("Total to pay") : tt("Total")}</span>
            <span className="text-xl font-extrabold">{money(Number(b.gift_applied ?? 0) > 0 && b.amount_to_pay !== undefined ? b.amount_to_pay : b.payment_method === "card" ? b.fare_breakdown?.amount_due_by_card ?? b.total_fare : b.fare_breakdown?.amount_due ?? b.total_fare)}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">{tt(PAYMENT_LABEL[b.payment_method]) ?? tt(b.payment_method)}</span>
            <Badge tone={b.payment_status === "paid" ? "green" : "gold"}>{tt(b.payment_status.replace(/_/g, " "))}</Badge>
          </div>
          {unpaid && (
            <Button block onClick={() => setPaying(true)}>{tt("Pay now")}</Button>
          )}
          <button type="button" onClick={() => void navigator.clipboard?.writeText(b.reference).then(() => toast("success", tt("Reference copied")))} className="flex h-10 items-center gap-1 text-xs font-semibold text-muted">
            <Copy className="h-3.5 w-3.5" /> {b.reference}
          </button>
        </Card>

        {canCancel && (
          <div className="text-center">
            <Button variant="ghost" className="!text-red-600" onClick={() => void cancel()} loading={busy === "cancel"}>
              {t("trip.cancel")}
            </Button>
            <p className="text-xs text-muted">{inFree ? (freeUntil ? tt("Free to cancel until {timeOnly}", { timeOnly: timeOnly(b.free_cancellation_until) }) : tt("Free to cancel until a rider accepts")) : tt("Cancellation fee {money}", { money: money(fee) })}</p>
          </div>
        )}
        <div className="flex justify-center gap-4 text-sm">
          <Link href={`/support?booking=${b.id}`} className="font-semibold text-brand-700">{tt("Report a problem")}</Link>
          {!live && (
            <button type="button" onClick={() => router.push(`/book?service=${b.service_type}`)} className="font-semibold text-brand-700">{tt("Book again")}</button>
          )}
        </div>
        <SupportContact prompt="Need help with this trip, cancellation or payment? Email us at" subject={"Trip " + b.reference} className="mt-2" />
        </MapSheet>
      ) : (
        <>
          {b.status === "scheduled" ? (
            <div className="-mx-4 overflow-hidden lg:mx-0 lg:rounded-3xl">
              <Map height={300} pickup={b.pickup} dropoff={b.destination} stops={(b.stops ?? []).map((st) => ({ lat: st.lat, lng: st.lng, done: st.status === "done" }))} rider={null} />
            </div>
          ) : null}
          <div className={`relative z-10 space-y-3 ${b.status === "scheduled" ? "-mt-5 lg:mt-3" : ""}`}>
        {live && (
          <Card className="slide-up">
            {b.status === "pending" ? (
              <Finding b={b} />
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <h2 className="text-xl font-extrabold text-brand-900">{tt(headline ?? "")}</h2>
                  <p className="text-sm text-muted">{tt((() => {
                    const next = b.trip_started ? (b.stops ?? []).find((st) => st.status !== "done" && st.status !== "skipped") : undefined;
                    if (!next) return b.status_message;
                    return next.status === "arrived" ? tt("Rider is at stop {order} of {length}", { order: next.order, length: b.stops.length }) : tt("Heading to stop {order} of {length}", { order: next.order, length: b.stops.length });
                  })())}</p>
                </div>
                {eta != null && b.status !== "arrived" && (
                  <div className="rounded-2xl bg-brand-700 px-3 py-2 text-center text-white">
                    <p className="text-2xl font-extrabold leading-none">{eta}</p>
                    <p className="text-[10px] font-semibold uppercase">{tt("min")}</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}
        {b.status === "scheduled" && <Notice>{tt("Scheduled for {dateTime}. We'll find a rider shortly before.", { dateTime: dateTime(b.scheduled_for) })}</Notice>}

        {live && b.status !== "pending" && <RiderCard b={b} onChat={() => setChat(true)} onCall={() => void call()} calling={calling} />}
        {info && <Notice>{tt("Calling through Rydnow's private line {number}. If it doesn't connect, use Message.", { number: info.number })}</Notice>}

        {live && b.start_pin && !started && <PinCard label={t("trip.pin")} hint={t("trip.pinHint")} pin={b.start_pin} />}
        {live && b.service_type === "parcel" && b.handover_pin && !b.handover_verified && <PinCard label={t("trip.deliveryPin")} hint={t("trip.deliveryPinHint")} pin={b.handover_pin} />}

        {live && <LiveWaitingTimer b={b} compact />}
        {live && <CustomerAddStop b={b} onChange={() => void q.reload()} />}

        {!!b.stops?.length && (live || b.status === "scheduled") && <StopsProgress stops={b.stops} started={!!started} showPins={b.service_type === "parcel"} title={tt("Your {length} stop{v}", { length: b.stops.length, v: b.stops.length > 1 ? "s" : "" })} />}

        {live && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => void shareTrip(id, toast)}>
              <Share2 className="h-5 w-5" /> {t("trip.share")}
            </Button>
            <Button variant="secondary" onClick={() => setSos(true)} className="!text-red-700">
              <ShieldAlert className="h-5 w-5" />{" "}{tt("Safety")}</Button>
          </div>
        )}

        {b.status === "completed" && (
          <Card className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-2 text-xl font-extrabold text-brand-900">{b.service_type === "parcel" ? tt("Delivered") : b.service_type === "waste-bin" ? (disposal ? tt("Disposed") : tt("Collected")) : tt("You've arrived")}</h2>
            <p className="text-sm text-muted">{dateTime(b.completed_at || b.created_at)}</p>
          </Card>
        )}
        {b.status === "cancelled" && <Notice tone="grey" icon={<X className="h-5 w-5" />}>{tt("This booking was cancelled")}{b.cancellation_reason ? `: ${b.cancellation_reason}` : "."}{Number(b.cancellation_fee) > 0 ? tt(" A fee of {money} applied.", { money: money(b.cancellation_fee) }) : ""}</Notice>}
        {b.status === "failed" && (
          <Notice tone="red">
            {tt(b.failure_reason ?? "") || tt("We couldn't find a rider this time.")} <Link href={`/book?service=${b.service_type}`} className="font-bold underline">{tt("Try again")}</Link>
          </Notice>
        )}

        {b.status === "completed" && b.customer_rating == null && b.rider_id && (
          <Card>
            <h3 className="text-center text-lg font-bold">{t("trip.rate")}</h3>
            <p className="text-center text-sm text-muted">{tt("Rate")}{" "}{tt(b.rider_info?.first_name ?? "") || tt("your rider")}</p>
            <div className="mt-3">
              <Stars value={rating} onChange={setRating} size={40} />
            </div>
            {rating > 0 && (
              <div className="mt-4 space-y-3">
                <div>
                  <p className="mb-2 text-sm font-semibold">{tt("Add a tip? (100% goes to your rider)")}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {TIPS.map((v) => (
                      <button key={v} type="button" onClick={() => setTip(v)} aria-pressed={tip === v} className={`h-12 rounded-xl font-bold ring-1 ${tip === v ? "bg-gold-400 text-brand-900 ring-gold-500" : "bg-white ring-line"}`}>
                        {v === "0" ? tt("No tip") : `GH₵${v}`}
                      </button>
                    ))}
                  </div>
                </div>
                <FeedbackTags kind="rider" rating={rating} selected={tags} onChange={setTags} />
                <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={tt("Anything to add? (optional)")} aria-label={tt("Comment")} />
                <Button block variant="gold" size="lg" onClick={() => void rate()} loading={busy === "rate"}>{tt("Submit rating")}</Button>
              </div>
            )}
          </Card>
        )}
        {b.customer_rating != null && (
          <Card className="flex items-center justify-between">
            <span className="font-semibold">{tt("You rated")}</span>
            <Stars value={b.customer_rating} size={22} />
          </Card>
        )}

        {/* Details & receipt */}
        <Card className="space-y-3">
          <div className="flex items-center gap-3">
            <ServiceIcon value={b.service_type} size={40} />
            <div className="flex-1">
              <p className="font-bold">{tt(service(b.service_type).label)}</p>
              <p className="text-xs text-muted">{tt("Booked {dateTime}", { dateTime: dateTime(b.created_at) })}</p>
            </div>
            <StatusBadge status={b.status} started={started} />
          </div>
          <ol className="relative space-y-3 border-l-2 border-dashed border-line pl-4">
            <li>
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-brand-700" />
              <p className="text-xs font-semibold uppercase text-muted">{b.service_type === "waste-bin" ? tt("Collect from") : tt("Pickup")}</p>
              <p className="font-semibold">{b.pickup.address}</p>
              {b.pickup.landmark && <p className="text-xs text-muted">{tt("Near {landmark}", { landmark: b.pickup.landmark })}</p>}
            </li>
            {(b.stops ?? []).map((st) => (
              <li key={st.order}>
                <span className={`absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 ${st.status === "done" ? "border-emerald-600 bg-emerald-600" : "border-brand-900 bg-white"}`} />
                <p className="text-xs font-semibold uppercase text-muted">{tt("Stop {order}", { order: st.order })}{st.added_mid_trip ? tt(" · added during trip") : ""}{st.status === "skipped" ? tt(" · skipped") : ""}</p>
                <p className="font-semibold">{st.address}</p>
                {(st.arrived_at || st.departed_at || st.completed_at) && (
                  <p className="text-xs text-muted">
                    {st.arrived_at ? tt("Arrived {timeOnly}", { timeOnly: timeOnly(st.arrived_at) }) : ""}
                    {st.departed_at || st.completed_at ? tt(" · Left {timeOnly}", { timeOnly: timeOnly((st.departed_at || st.completed_at)!) }) : ""}
                  </p>
                )}
                {st.status === "skipped" && st.skip_reason && <p className="text-xs text-muted">{tt("Skipped: {skip_reason}", { skip_reason: st.skip_reason })}</p>}
                {(() => {
                  const w = b.waiting?.stops.find((x) => x.order === st.order);
                  return w && Number(w.fee) > 0 ? <p className="text-xs font-semibold text-gold-800">{tt("Waiting charge {money} ({billable_minutes} paid min)", { money: money(w.fee), billable_minutes: w.billable_minutes })}</p> : null;
                })()}
              </li>
            ))}
            {b.destination && (
              <li>
                <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-gold-400" />
                <p className="text-xs font-semibold uppercase text-muted">{tt("Drop-off")}</p>
                <p className="font-semibold">{b.destination.address}</p>
              </li>
            )}
          </ol>
          {(b.passenger_name || b.recipient_name) && <p className="text-sm text-muted">{b.service_type === "parcel" ? tt("Receiver: {recipient_name}", { recipient_name: b.recipient_name }) : tt("Passenger: {passenger_name}", { passenger_name: b.passenger_name })}</p>}
          {wasteText && (
            <p className="text-sm">
              <span className="font-semibold">{tt("Waste:")}{" "}</span>
              {tt(wasteText)}
              {wasteKind ? <span className="text-muted"> · {tt(wasteKind)}</span> : null}
            </p>
          )}
        </Card>

        {b.loading_proof?.photo_url && (
          <Card className="space-y-3">
            <p className="text-xs font-semibold uppercase text-muted">{tt("Loaded at {dateTime}", { dateTime: dateTime(b.loading_proof.captured_at || b.loading_proof.created_at) })}</p>
            <AuthedImage src={b.loading_proof.photo_url} alt={tt("Photo of the waste being loaded")} />
          </Card>
        )}

        {disposal && (
          <Card className="space-y-3" data-testid="disposal-proof">
            <p className="text-xs font-semibold uppercase text-emerald-800">{tt("Disposed at {dateTime}", { dateTime: dateTime(disposal.at) })}</p>
            {disposal.proof.matched_site ? <p className="text-sm text-muted">{disposal.proof.matched_site}</p> : null}
            <div className="overflow-hidden rounded-2xl">
              <Map height={180} pickup={b.pickup} disposal={{ lat: disposal.proof.latitude, lng: disposal.proof.longitude }} />
            </div>
            <AuthedImage src={disposal.proof.photo_url} alt={tt("Photo of where the waste was disposed")} />
          </Card>
        )}

        <Card className="space-y-2" aria-label={tt("Receipt")}>
          <h3 className="flex items-center gap-2 font-bold">
            <Receipt className="h-5 w-5 text-brand-700" />{" "}{tt("Payment")}</h3>
          {(b.fare_breakdown?.lines ?? []).map((l) => (
            <div key={l.key} className="flex justify-between text-sm">
              <span className="text-muted">{tt(l.label)}</span>
              <span className="font-semibold">{money(l.amount)}</span>
            </div>
          ))}
          {Number(b.tip_amount) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt("Tip")}</span>
              <span className="font-semibold">{money(b.tip_amount)}</span>
            </div>
          )}
          {b.payment_method === "card" && Number(b.fare_breakdown?.card_fee?.amount ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt(b.fare_breakdown!.card_fee.label) || t("book.cardFee")}</span>
              <span className="font-semibold">{money(b.fare_breakdown!.card_fee.amount)}</span>
            </div>
          )}
          {Number(b.gift_applied ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt("Paid with gift balance")}</span>
              <span className="font-semibold text-emerald-700">− {money(b.gift_applied)}</span>
            </div>
          )}
          {Number(b.gift_returned ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">{tt("Gift balance returned")}</span>
              <span className="font-semibold">{money(b.gift_returned)}</span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-line pt-2">
            <span className="font-bold">{Number(b.gift_applied ?? 0) > 0 ? tt("Total to pay") : tt("Total")}</span>
            <span className="text-xl font-extrabold">{money(Number(b.gift_applied ?? 0) > 0 && b.amount_to_pay !== undefined ? b.amount_to_pay : b.payment_method === "card" ? b.fare_breakdown?.amount_due_by_card ?? b.total_fare : b.fare_breakdown?.amount_due ?? b.total_fare)}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">{tt(PAYMENT_LABEL[b.payment_method]) ?? tt(b.payment_method)}</span>
            <Badge tone={b.payment_status === "paid" ? "green" : "gold"}>{tt(b.payment_status.replace(/_/g, " "))}</Badge>
          </div>
          {unpaid && (
            <Button block onClick={() => setPaying(true)}>{tt("Pay now")}</Button>
          )}
          <button type="button" onClick={() => void navigator.clipboard?.writeText(b.reference).then(() => toast("success", tt("Reference copied")))} className="flex h-10 items-center gap-1 text-xs font-semibold text-muted">
            <Copy className="h-3.5 w-3.5" /> {b.reference}
          </button>
        </Card>

        {canCancel && (
          <div className="text-center">
            <Button variant="ghost" className="!text-red-600" onClick={() => void cancel()} loading={busy === "cancel"}>
              {t("trip.cancel")}
            </Button>
            <p className="text-xs text-muted">{inFree ? (freeUntil ? tt("Free to cancel until {timeOnly}", { timeOnly: timeOnly(b.free_cancellation_until) }) : tt("Free to cancel until a rider accepts")) : tt("Cancellation fee {money}", { money: money(fee) })}</p>
          </div>
        )}
        <div className="flex justify-center gap-4 text-sm">
          <Link href={`/support?booking=${b.id}`} className="font-semibold text-brand-700">{tt("Report a problem")}</Link>
          {!live && (
            <button type="button" onClick={() => router.push(`/book?service=${b.service_type}`)} className="font-semibold text-brand-700">{tt("Book again")}</button>
          )}
        </div>
        <SupportContact prompt="Need help with this trip, cancellation or payment? Email us at" subject={"Trip " + b.reference} className="mt-2" />
          </div>
        </>
      )}

      <ChatSheet bookingId={id} open={chat} onClose={() => setChat(false)} as="customer" />
      <SosSheet bookingId={id} open={sos} onClose={() => setSos(false)} />
      <PaySheet b={b} open={paying} onClose={() => setPaying(false)} onDone={q.reload} />
    </div>
  );
}
