"use client";

import { Banknote, CheckCircle2, KeyRound, MessageCircle, Navigation, Phone, ShieldAlert, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Map } from "@/components/Map";
import { useAction, useConfirm, useLocation, useQuery } from "@/components/providers";
import { StopsProgress } from "@/components/Stops";
import { LiveWaitingTimer } from "@/components/MidTripStops";
import { RiderStopRequest } from "@/components/RiderStopRequest";
import { ChatSheet, SosSheet, useMaskedCall } from "@/components/TripTools";
import { ProofCapture } from "@/components/ProofCapture";
import { Badge, Button, Card, ErrorState, Notice, Skeleton, Stars, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { mapsLink, money, PAYMENT_LABEL, service } from "@/lib/format";
import type { Booking, Receipt } from "@/lib/types";
import { binSummary, parseBinSizes } from "@/lib/bins";
import { wasteCategoryLabel, wasteCategoryOf, wasteDescriptionOf } from "@/lib/waste";

function PinEntry({ label, hint, onSubmit, busy }: { label: string; hint: string; onSubmit: (pin: string) => void; busy: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <Card className="space-y-3 ring-2 ring-gold-300">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-gold-700" />
        <p className="font-bold">{label}</p>
      </div>
      <p className="text-sm text-muted">{hint}</p>
      <input
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        aria-label={label}
        placeholder="• • • •"
        className="h-16 w-full rounded-2xl bg-surface text-center font-mono text-3xl font-extrabold tracking-[0.5em] outline-none ring-1 ring-line focus:ring-2 focus:ring-brand-600"
      />
      <Button block size="lg" variant="gold" disabled={pin.length < 4} loading={busy} onClick={() => onSubmit(pin)}>
        Check PIN
      </Button>
    </Card>
  );
}

export default function RiderJob() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const q = useQuery(() => api.bookings.get(id), [id], { pollMs: 6000 });
  const [loadOpen, setLoadOpen] = useState(false);
  const { busy, run } = useAction();
  const { pos } = useLocation(true);
  const [chat, setChat] = useState(false);
  const [sos, setSos] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [rating, setRating] = useState(0);
  const { call, busy: calling } = useMaskedCall(id, "rider");
  const b = q.data;

  // Live location with the booking id while the job is active.
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);
  const activeJob = !!b && ["accepted", "en-route", "arrived"].includes(b.status);
  useEffect(() => {
    if (!activeJob) return;
    const ping = () => posRef.current && void api.rider.ping({ lat: posRef.current.lat, lng: posRef.current.lng, booking_id: id }).catch(() => {});
    ping();
    const t = setInterval(ping, 10000);
    return () => clearInterval(t);
  }, [activeJob, id]);

  const isWaste = b?.service_type === "waste-bin";
  const binsQ = useQuery(() => api.pricing.wasteBins(), [], { enabled: isWaste });
  const confirm = useConfirm();

  if (q.loading) return <Skeleton className="mt-3 h-80 rounded-3xl" />;
  if (q.error || !b) return <ErrorState message={q.error || "Job not found."} onRetry={q.reload} />;

  const started = !!b.trip_started;
  const isParcel = b.service_type === "parcel";
  const binsLabel = isWaste ? binSummary(b.bin_count ?? b.details?.bin_count, b.bin_size || b.details?.bin_size, parseBinSizes(binsQ.data) ?? []) : "";
  const wasteText = wasteDescriptionOf(b);
  const wasteKind = wasteCategoryLabel(wasteCategoryOf(b));
  const needHandover = isParcel && !b.handover_verified;
  const stops = b.stops ?? [];
  const nextStop = started ? stops.find((st) => st.status !== "done" && st.status !== "skipped") : undefined;
  const target = nextStop ? { address: nextStop.address, lat: nextStop.lat, lng: nextStop.lng } : started && !isWaste ? (b.destination ?? b.pickup) : b.pickup;
  const nav = mapsLink(target.lat, target.lng);
  const set = (r: Booking | null) => r && q.setData(r);
  async function skipStop(order: number) {
    const r = await confirm({ title: `Skip stop ${order}?`, body: "Skip only if the stop can't be reached or isn't needed any more. The customer will see your reason.", confirmLabel: "Skip stop", danger: true, reason: { label: "Why are you skipping this stop?", placeholder: "e.g. Road closed", required: true } });
    if (!r.ok) return;
    if (!r.reason.trim()) return;
    const res = await run("stop-skip", () => api.bookings.stopSkip(id, order, r.reason.trim()), `Stop ${order} skipped`);
    set(res);
  }

  let step: { title: string; action?: React.ReactNode } = { title: "" };
  const showLoadForm = isWaste && b.status !== "collected" && (b.status === "arrived" || loadOpen);
  if (isWaste && b.status === "collected") step = { title: "Collected" };
  else if (isWaste && (b.status === "en-route" || b.status === "arrived"))
    step = {
      title: "Load the waste",
      action: showLoadForm ? undefined : (
        <Button
          block
          size="lg"
          variant="gold"
          data-testid="step-load"
          loading={busy === "arrive"}
          onClick={() =>
            void run("arrive", () => api.bookings.arrive(id)).then((r) => {
              if (r) {
                set(r);
                setLoadOpen(true);
              }
            })
          }
        >
          I&apos;ve arrived — ready to load
        </Button>
      ),
    };
  else if (b.status === "accepted") step = { title: "Head to the pickup", action: <Button block size="lg" onClick={() => void run("enroute", () => api.bookings.enRoute(id)).then(set)} loading={busy === "enroute"} data-testid="step-enroute">I&apos;m on my way</Button> };
  else if (b.status === "en-route") step = { title: "Going to pickup", action: <Button block size="lg" variant="gold" onClick={() => void run("arrive", () => api.bookings.arrive(id)).then(set)} loading={busy === "arrive"} data-testid="step-arrive">I&apos;ve arrived</Button> };
  else if (b.status === "arrived" && !started) step = { title: "Ask for the trip PIN" };
  else if (b.status === "arrived" && nextStop)
    step =
      nextStop.status === "pending"
        ? {
            title: `Go to stop ${nextStop.order} of ${stops.length}`,
            action: (
              <Button block size="lg" variant="gold" data-testid="step-stop-arrive" loading={busy === "stop-arrive"} onClick={() => void run("stop-arrive", () => api.bookings.stopArrive(id, nextStop.order), `At stop ${nextStop.order}`).then(set)}>
                Arrived at stop {nextStop.order}
              </Button>
            ),
          }
        : {
            title: `At stop ${nextStop.order} of ${stops.length}`,
            action: nextStop.needs_pin ? undefined : (
              <Button block size="lg" data-testid="step-stop-continue" loading={busy === "stop-done"} onClick={() => void run("stop-done", () => api.bookings.stopComplete(id, nextStop.order), nextStop.order < stops.length ? `Stop ${nextStop.order} done — on to stop ${nextStop.order + 1}` : `Stop ${nextStop.order} done — on to the drop-off`).then(set)}>
                Continue{nextStop.order < stops.length ? ` to stop ${nextStop.order + 1}` : " to drop-off"}
              </Button>
            ),
          };
  else if (b.status === "arrived" && started && needHandover) step = { title: stops.length ? "Final drop-off" : "Deliver the parcel" };
  else if (b.status === "arrived" && started)
    step = {
      title: b.service_type === "okada" ? "On the trip" : "Finish the job",
      action: (
        <Button
          block
          size="lg"
          variant="success"
          data-testid="step-complete"
          loading={busy === "complete"}
          onClick={() =>
            void run("complete", () => api.bookings.complete(id), "Job completed").then((r) => {
              if (r) {
                setReceipt(r);
                q.reload();
              }
            })
          }
        >
          <CheckCircle2 className="h-5 w-5" /> Complete {b.service_type === "okada" ? "trip" : "job"}
        </Button>
      ),
    };

  if (b.status === "completed" || receipt) {
    const r = receipt;
    return (
      <div className="pt-6">
        <Card className="text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <h1 className="mt-2 text-2xl font-extrabold text-brand-900">Job complete</h1>
          <p className="text-sm text-muted">{b.reference}</p>
          <p className="mt-4 text-xs font-semibold uppercase text-muted">You earned</p>
          <p className="text-4xl font-extrabold text-emerald-700" data-testid="job-earned">{money(r?.rider_earnings ?? b.rider_earnings)}</p>
          <p className="mt-1 text-sm text-muted">
            Fare {money(r?.total_fare ?? b.total_fare)} · Rydnow fee {money(r?.platform_fee ?? b.platform_fee)}{(r?.commission_rate ?? b.commission_rate) ? ` (${Number(r?.commission_rate ?? b.commission_rate)}%)` : ""}
          </p>
          {String(b.payment_method) === "cash" && (
            <Notice tone="gold" className="mt-4 text-left" icon={<Banknote className="h-5 w-5" />}>
              Collect <b>{money(Number(b.gift_applied ?? 0) > 0 && b.amount_to_pay !== undefined ? b.amount_to_pay : b.total_fare)}</b> in cash.{Number(b.gift_applied ?? 0) > 0 ? <> The customer paid <b>{money(b.gift_applied)}</b> with gift balance; Rydnow adds that to your wallet.</> : null} The Rydnow fee of <b>{money(r?.platform_fee ?? b.platform_fee)}</b> has been taken from your wallet.
            </Notice>
          )}
          {r?.rider_wallet && !r.rider_wallet.job_eligible && (
            <Notice tone="red" className="mt-3 text-left" icon={<ShieldAlert className="h-5 w-5" />}>
              <span data-testid="low-wallet">Your wallet is now {money(r.rider_wallet.balance)}, below the {money(r.rider_wallet.required_deposit)} minimum, so you will not get new jobs until you top up{Number(r.rider_wallet.shortfall) > 0 ? <> by at least <b>{money(r.rider_wallet.shortfall)}</b></> : null}.</span>{" "}
              <Link href="/rider/wallet" className="font-bold underline">Top up now</Link>
            </Notice>
          )}
        </Card>
        {b.rider_rating == null && (
          <Card className="mt-3 text-center">
            <p className="font-bold">Rate {b.customer_info?.first_name || "the customer"}</p>
            <div className="mt-2">
              <Stars value={rating} onChange={setRating} />
            </div>
            {rating > 0 && (
              <Button className="mt-3" block onClick={() => void run("rate", () => api.bookings.rate(id, rating, ""), "Thanks!").then(set)} loading={busy === "rate"}>
                Submit
              </Button>
            )}
          </Card>
        )}
        <Link href="/rider" className="mt-4 flex h-14 items-center justify-center rounded-2xl bg-brand-700 text-base font-bold text-white">
          Back to jobs
        </Link>
      </div>
    );
  }

  if (b.status === "cancelled" || b.status === "failed")
    return (
      <div className="pt-6">
        <Notice tone="grey">This job was cancelled{b.cancellation_reason ? `: ${b.cancellation_reason}` : "."}</Notice>
        <Link href="/rider" className="mt-4 flex h-14 items-center justify-center rounded-2xl bg-brand-700 font-bold text-white">
          Back to jobs
        </Link>
      </div>
    );

  return (
    <div className="pb-6">
      <TopBar
        title={step.title}
        sub={`${service(b.service_type).short} · ${b.reference}`}
        back="/rider"
        action={
          <button onClick={() => setSos(true)} className="flex h-10 items-center gap-1 rounded-full bg-red-600 px-3 text-sm font-bold text-white" aria-label="SOS — safety">
            <ShieldAlert className="h-4 w-4" /> SOS
          </button>
        }
      />
      <div className="-mx-4 overflow-hidden lg:mx-0 lg:rounded-3xl">
        <Map height={260} pickup={b.pickup} dropoff={b.destination} stops={stops.map((st) => ({ lat: st.lat, lng: st.lng, done: st.status === "done" }))} rider={pos} />
      </div>
      <div className="relative z-10 -mt-5 space-y-3 lg:mt-3">
        <Card>
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase text-muted">{nextStop ? `Stop ${nextStop.order} of ${stops.length}` : isWaste ? "Collect from" : started ? "Drop-off" : "Pickup"}</p>
              <p className="text-lg font-bold leading-snug">{target.address}</p>
              {nextStop?.landmark && <p className="text-sm text-muted">Near {nextStop.landmark}</p>}
              {nextStop && (nextStop.contact_name || nextStop.note) && (
                <p className="mt-1 text-sm">
                  {nextStop.contact_name && <b>{nextStop.contact_name}</b>}
                  {nextStop.contact_phone && (
                    <a href={`tel:${nextStop.contact_phone}`} className="ml-2 font-semibold text-brand-700 underline">
                      Call
                    </a>
                  )}
                  {nextStop.note && <span className="block text-muted">“{nextStop.note}”</span>}
                </p>
              )}
              {!started && !nextStop && b.pickup.landmark && <p className="text-sm text-muted">Near {b.pickup.landmark}</p>}
              {!started && b.pickup.directions && <p className="text-sm text-muted">{b.pickup.directions}</p>}
              {isWaste && wasteText && (
                <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm" data-testid="job-waste-description">
                  <span className="font-semibold">Waste: </span>
                  {wasteText}
                  {wasteKind ? <span className="text-muted"> · {wasteKind}</span> : null}
                </p>
              )}
              {isWaste && binsLabel && (
                <p className="mt-2 text-sm font-semibold text-brand-900" data-testid="job-bins">{binsLabel}</p>
              )}
              {b.notes && <p className="mt-1 rounded-xl bg-gold-50 px-3 py-2 text-sm">“{b.notes}”</p>}
            </div>
            {nav && (
              <a href={nav} target="_blank" rel="noreferrer" className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-700 text-[10px] font-bold text-white" aria-label="Navigate with Google Maps">
                <Navigation className="h-6 w-6" /> Go
              </a>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <div>
              <p className="font-semibold">
                {b.customer_info?.first_name || "Customer"}
                {b.passenger_name ? ` (for ${b.passenger_name})` : ""}
                {isParcel && b.recipient_name ? ` → ${b.recipient_name}` : ""}
              </p>
              {b.customer_info?.rating ? (
                <p className="flex items-center gap-1 text-xs text-muted">
                  <Star className="h-3 w-3 fill-gold-400 text-gold-400" /> {Number(b.customer_info.rating).toFixed(1)}
                </p>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setChat(true)} aria-label="Message customer">
                <MessageCircle className="h-5 w-5" />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void call()} loading={calling} aria-label="Call customer">
                <Phone className="h-5 w-5" />
              </Button>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface px-3 py-2 text-sm">
            <span>
              {PAYMENT_LABEL[String(b.payment_method)] ?? b.payment_method} <Badge tone={b.payment_status === "paid" ? "green" : "grey"}>{b.payment_status}</Badge>
            </span>
            <span className="font-bold">
              {money(b.total_fare)} <span className="font-normal text-muted">· you get {money(b.rider_earnings)}</span>
            </span>
          </div>
        </Card>

        {b.status === "arrived" && !started && !isWaste && <PinEntry label="Trip PIN" hint="Ask the customer for their 4-digit PIN to start." busy={busy === "pin"} onSubmit={(pin) => void run("pin", () => api.bookings.start(id, pin), "PIN correct — trip started").then(set)} />}
        {showLoadForm && (
          <Card>
            <ProofCapture
              testId="loading-proof"
              title="Photo of the waste going onto the tricycle"
              hint="Use the camera. We attach your location and the time automatically."
              submitLabel="Submit loading photo"
              onSubmit={async (shot, onProgress) => {
                await api.rider.loadingProof(id, shot, onProgress);
                router.push("/rider");
              }}
            />
          </Card>
        )}
        {isWaste && b.status === "collected" && (
          <Link href="/rider" className="flex h-14 items-center justify-center rounded-2xl bg-brand-700 text-base font-bold text-white">
            Back to jobs — this load is on the tricycle
          </Link>
        )}
        <RiderStopRequest b={b} onChange={(next) => q.setData(next)} />
        <LiveWaitingTimer b={b} />
        {nextStop && b.status === "arrived" && (
          <button type="button" onClick={() => void skipStop(nextStop.order)} disabled={busy === "stop-skip"} className="mx-auto block text-sm font-semibold text-muted underline" data-testid="step-stop-skip">
            Can&apos;t make stop {nextStop.order}? Skip it with a reason
          </button>
        )}

        {nextStop && nextStop.status === "arrived" && nextStop.needs_pin && (
          <PinEntry key={`stop-${nextStop.order}`} label={`Stop ${nextStop.order} PIN`} hint={`Ask ${nextStop.contact_name || "the receiver"} for this stop's delivery PIN before you hand over.`} busy={busy === "stop-pin"} onSubmit={(pin) => void run("stop-pin", () => api.bookings.stopComplete(id, nextStop.order, pin), `Stop ${nextStop.order} delivered`).then(set)} />
        )}
        {stops.length > 0 && <StopsProgress stops={stops} started={started} title={`Stops (${stops.length})`} />}
        {b.status === "arrived" && started && !nextStop && needHandover && <PinEntry label="Delivery PIN" hint={`Ask ${b.recipient_name || "the receiver"} for the delivery PIN before you hand over the parcel.`} busy={busy === "handover"} onSubmit={(pin) => void run("handover", () => api.bookings.confirmDelivery(id, pin), "Delivery confirmed").then(set)} />}
        {String(b.payment_method) === "cash" && started && <Notice tone="gold" icon={<Banknote className="h-5 w-5" />}>Collect {money(Number(b.gift_applied ?? 0) > 0 && b.amount_to_pay !== undefined ? b.amount_to_pay : b.total_fare)} cash from the customer.{Number(b.gift_applied ?? 0) > 0 ? ` ${money(b.gift_applied)} is paid with gift balance and is added to your wallet.` : ""}</Notice>}

        {step.action}
      </div>
      <ChatSheet bookingId={id} open={chat} onClose={() => setChat(false)} as="rider" />
      <SosSheet bookingId={id} open={sos} onClose={() => setSos(false)} />
    </div>
  );
}
