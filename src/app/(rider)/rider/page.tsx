"use client";

import { Camera, ChevronRight, Flame, MapPin, Megaphone, Navigation, Power, Star, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAction, useAuth, useConfig, useLocation, useQuery, useToast } from "@/components/providers";
import { ProofCapture } from "@/components/ProofCapture";
import { Badge, Button, Card, Countdown, Notice, ServiceIcon, Skeleton } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { money, PAYMENT_LABEL, service } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
import { RatingBadge } from "@/components/RatingBadge";
import { RiderRatingCard } from "@/components/RiderRatingCard";
import { ACTION_HREF, ACTION_LABEL, actionForCode } from "@/lib/rider";
import { isStepDone, serviceTripReason } from "@/lib/rider-onboarding";
import type { Offer } from "@/lib/types";
import { binSummary, parseBinSizes } from "@/lib/bins";
import { collectedJobCount, normaliseTripStatus, offersPaused, tripLocksShift, wasteDescriptionOf } from "@/lib/waste";

function OfferCard({ offer, total, onAccept, onDecline, busy }: { offer: Offer; total: number; onAccept: () => void; onDecline: () => void; busy: string | null }) {
  const { t } = useT();
  const [left, setLeft] = useState(offer.seconds_left);
  useEffect(() => {
    const end = Date.now() + offer.seconds_left * 1000;
    const id = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [offer.id, offer.seconds_left]);
  const meta = service(offer.service_type);
  const binsQ = useQuery(() => api.pricing.wasteBins(), [], { enabled: offer.service_type === "waste-bin" });
  const binsLabel = binSummary(offer.bin_count ?? offer.details?.bin_count, offer.bin_size || offer.details?.bin_size, parseBinSizes(binsQ.data) ?? []);
  const dist = offer.estimated_distance_km ?? (offer.distance_km ? Number(offer.distance_km) : null);
  return (
    <div className="fixed inset-0 z-[1600] flex items-end justify-center bg-brand-900/50 backdrop-blur-[2px] sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby="offer-title">
      <div className="slide-up w-full max-w-lg rounded-t-[28px] bg-white p-5 pb-safe shadow-2xl sm:rounded-[28px]">
        <div className="flex items-center gap-3">
          <ServiceIcon value={offer.service_type} size={48} />
          <div className="flex-1">
            <p id="offer-title" className="text-xs font-bold uppercase tracking-wider text-gold-700">
              {t("rider.newJob")} · {t(meta.short)}
            </p>
            <p className="text-3xl font-extrabold text-brand-900" data-testid="offer-fare">{money(offer.fare)}</p>
            <p className="text-sm text-muted">
              {t(PAYMENT_LABEL[offer.payment_method]) ?? t(offer.payment_method)}
              {dist != null ? t(" · {toFixed} km trip", { toFixed: dist.toFixed(1) }) : ""}
            </p>
          </div>
          <Countdown seconds={left} total={total} size={68} />
        </div>
        <ol className="relative mt-4 space-y-3 border-l-2 border-dashed border-line pl-4">
          <li>
            <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-brand-700" />
            <p className="text-xs font-semibold uppercase text-muted">{t("Pickup")}</p>
            <p className="font-semibold">{offer.pickup}</p>
            {offer.pickup_landmark && <p className="text-xs text-muted">{t("Near {pickup_landmark}", { pickup_landmark: offer.pickup_landmark })}</p>}
          </li>
          {(offer.stops ?? []).map((st) => (
            <li key={st.order}>
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-brand-900 bg-white" />
              <p className="text-xs font-semibold uppercase text-muted">{t("Stop {order}", { order: st.order })}</p>
              <p className="font-semibold">{st.address}</p>
            </li>
          ))}
          {offer.destination && (
            <li>
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-gold-400" />
              <p className="text-xs font-semibold uppercase text-muted">{t("Drop-off")}</p>
              <p className="font-semibold">{offer.destination}</p>
            </li>
          )}
        </ol>
        {offer.stops?.length ? <Badge tone="blue" className="mr-2 mt-3">{t(offer.stops.length > 1 ? "{length} stops on the way" : "{length} stop on the way", { length: offer.stops.length })}</Badge> : null}
        {offer.service_type === "parcel" && offer.details?.size ? <Badge tone="gold" className="mt-3">{t("Parcel size: {String}", { String: String(offer.details.size) })}</Badge> : null}
        {offer.service_type === "waste-bin" && wasteDescriptionOf(offer) ? (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm">
            <span className="font-semibold">{t("Waste:")}{" "}</span>
            {t(wasteDescriptionOf(offer))}
          </p>
        ) : null}
        {offer.service_type === "waste-bin" && binsLabel ? <Badge tone="green" className="mt-3" data-testid="offer-bins">{t(binsLabel)}</Badge> : null}
        <div className="mt-5 grid grid-cols-[1fr_2fr] gap-2">
          <Button variant="secondary" size="lg" onClick={onDecline} loading={busy === "decline"} disabled={!!busy}>
            {t("rider.decline")}
          </Button>
          <Button variant="gold" size="lg" onClick={onAccept} loading={busy === "accept"} disabled={!!busy || left <= 0} data-testid="accept-offer">
            {t("rider.accept")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function RiderHome() {
  const { me } = useAuth();
  const { config } = useConfig();
  const router = useRouter();
  const toast = useToast();
  const { t } = useT();
  const { busy, run } = useAction();
  const status = useQuery(() => api.rider.status(), [], { pollMs: 20000 });
  const online = !!status.data?.is_online;
  const { pos, denied: locationDenied } = useLocation(online);
  const offers = useQuery(() => api.rider.offers(), [], { pollMs: 3000, enabled: online });
  const jobs = useQuery(() => api.rider.jobs(), [], { pollMs: 10000 });
  const tripQ = useQuery(() => api.rider.wasteTrip(), [], { pollMs: 8000 });
  const wasteTrip = tripQ.data ?? null;
  const tripStatus = normaliseTripStatus(wasteTrip?.status);
  const paused = offersPaused(wasteTrip);
  const shiftLocked = tripLocksShift(wasteTrip);
  const loadedCount = collectedJobCount(wasteTrip);
  const today = useQuery(() => api.rider.earnings("day"), []);
  const news = useQuery(() => api.rider.announcements(), []);
  const [hidden, setHidden] = useState<number[]>([]);
  const [blocked, setBlocked] = useState<{ message: string; code: string } | null>(null);
  const offer = offers.data?.find((o) => !hidden.includes(o.id) && o.seconds_left > 0) ?? null;
  const selfieRef = useRef<HTMLInputElement>(null);
  const name = (me?.rider_profile?.full_name || "").split(" ")[0];
  const s = status.data;
  const active = jobs.data?.find((job) => ["accepted", "en-route", "arrived"].includes(job.status));

  // Share location while online (every 15 s).
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);
  useEffect(() => {
    if (!online) return;
    const ping = () => posRef.current && void api.rider.ping({ lat: posRef.current.lat, lng: posRef.current.lng }).catch(() => {});
    ping();
    const id = setInterval(ping, 15000);
    return () => clearInterval(id);
  }, [online]);

  const toggle = useCallback(async () => {
    if (!s) return;
    if (online) {
      if (shiftLocked) {
        toast("error", t("You still have waste on the tricycle. Submit the disposal photo before you end your shift."));
        return;
      }
      const r = await run("toggle", () => api.rider.goOffline(), t("You're offline"));
      if (r) status.reload();
    } else {
      if (s.selfie_required) {
        // The backend refuses to go online without a current selfie; ask for it instead of failing.
        toast("info", t("Take a quick selfie first, then you'll go online."));
        selfieRef.current?.click();
        return;
      }
      const r = await run("toggle", async () => {
        try {
          return await api.rider.goOnline(pos?.lat, pos?.lng);
        } catch (e) {
          setBlocked({ message: errorMessage(e), code: e instanceof ApiError ? e.code : "" });
          throw e;
        }
      }, t("You're online — jobs will appear here"));
      if (r) {
        setBlocked(null);
        status.reload();
      }
    }
  }, [s, online, run, pos, status, toast, shiftLocked, t]);

  async function accept() {
    if (!offer) return;
    if (paused) {
      setBlocked({ message: t("You are en route to disposal — new jobs are currently paused."), code: "collector_disposal_pending" });
      toast("error", t("You are en route to disposal — new jobs are currently paused."));
      return;
    }
    const b = await run("accept", async () => {
      try {
        return await api.rider.accept(offer.id);
      } catch (e) {
        setBlocked({ message: errorMessage(e), code: e instanceof ApiError ? e.code : "" });
        throw e;
      }
    }, t("Job accepted"));
    if (b) router.push(`/rider/job/${b.id}`);
    else {
      setHidden((h) => [...h, offer.id]);
      offers.reload();
    }
  }
  async function decline() {
    if (!offer) return;
    setHidden((h) => [...h, offer.id]);
    await run("decline", () => api.rider.decline(offer.id, "declined_in_app"));
  }
  async function selfie(file: File) {
    try {
      await api.rider.uploadSelfie(file);
      toast("success", t("Selfie sent. Thanks!"));
      if (!online) await run("toggle", () => api.rider.goOnline(pos?.lat, pos?.lng), t("You're online — jobs will appear here"));
      status.reload();
    } catch (e) {
      toast("error", errorMessage(e));
    }
  }

  const blockers = (s?.readiness.blockers ?? []).filter((b) => b.code !== "offline" && b.code !== "busy");
  const services = s?.onboarding.services ?? [];
  const serviceStep = s?.onboarding.steps.find((st) => st.key === "service");
  const serviceApproved = services.some((sv) => sv.qualification_status === "approved" || sv.status === "approved") || (!services.length && (!serviceStep || isStepDone(serviceStep)));
  const extra = (s?.onboarding.blockers ?? [])
    .filter((b) => b.code !== "offline" && b.code !== "busy" && !blockers.some((x) => x.code === b.code))
    .map((b) => ({ code: b.code, message: b.message, action: b.action || actionForCode(b.code) }));
  const shown = [...blockers, ...extra];
  const canGo = !!s?.readiness.can_go_online && (s?.wallet.eligible ?? false) && serviceApproved;

  return (
    <div className="space-y-4 pt-3">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">{t("Hi")}{" "}{t(name) || "rider"}</p>
          <h1 className="text-2xl font-extrabold text-brand-900">{online ? t("rider.online") : t("rider.offline")}</h1>
        </div>
        {s && (
          <Link href="/rider/earnings" className="flex items-center gap-1 rounded-full bg-gold-100 px-3 py-1.5 text-sm font-bold text-gold-800">
            <RatingBadge rating={s.stats.rating_average} count={s.stats.rating_count} tier={s.stats.rating_tier} showTier="none" iconClassName="h-4 w-4" /> · {t(s.tier.label)}
          </Link>
        )}
      </header>

      {status.loading ? (
        <Skeleton className="h-56 rounded-3xl" />
      ) : s ? (
        <div className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-lg ${online ? "bg-gradient-to-br from-brand-700 to-brand-900" : "bg-gradient-to-br from-slate-600 to-slate-800"}`}>
          {online && (
            <div className="absolute right-5 top-5 flex h-3 w-3">
              <span className="relative h-3 w-3 rounded-full bg-emerald-400" />
            </div>
          )}
          <p className="text-sm text-white/75">{online ? (active ? t("You have a job in progress") : t("rider.waiting")) : canGo ? t("Go online to start getting jobs") : t("You can't go online yet")}</p>
          <button
            type="button"
            onClick={() => void toggle()}
            disabled={busy === "toggle" || (!online && !canGo)}
            data-testid="online-toggle"
            aria-pressed={online}
            className={`mx-auto mt-5 flex h-32 w-32 flex-col items-center justify-center rounded-full text-lg font-extrabold shadow-xl ring-8 transition active:scale-95 disabled:opacity-50 ${online ? "bg-white text-brand-800 ring-white/20" : "bg-gold-400 text-brand-900 ring-gold-400/30"}`}
          >
            <Power className="h-9 w-9" />
            {online ? t("rider.goOffline") : t("rider.goOnline")}
          </button>
          {!online && !canGo && (blocked || shown[0]) && <p className="mt-4 text-center text-sm text-white/90">{t(blocked?.message ?? "") || t(shown[0]?.message)}</p>}
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-sm">
            <div>
              <p className="text-xl font-extrabold">{money(today.data?.net_earnings ?? "0")}</p>
              <p className="text-white/70">{t("rider.today")}</p>
            </div>
            <div>
              <p className="text-xl font-extrabold">{today.data?.trips ?? 0}</p>
              <p className="text-white/70">{t("Trips")}</p>
            </div>
            <div>
              <p className="text-xl font-extrabold">{s.stats.acceptance_rate != null ? `${Math.round(s.stats.acceptance_rate)}%` : "—"}</p>
              <p className="text-white/70">{t("Acceptance")}</p>
            </div>
          </div>
        </div>
      ) : (
        <Notice tone="red">{t(status.error ?? "")}</Notice>
      )}

      {online && locationDenied && <Notice tone="gold" icon={<MapPin className="h-5 w-5" />}>{t("Turn on location so customers nearby can find you.")}</Notice>}

      {s && (
        <div className="mt-4">
          <RiderRatingCard rating={s.stats.rating_average} meta={s.stats} />
        </div>
      )}

      {wasteTrip && tripStatus !== "complete" && (loadedCount > 0 || paused) && (
        <Card className="space-y-3" data-testid="waste-trip">
          {paused ? (
            <Notice tone="gold">
              {wasteTrip.message
                ? t(wasteTrip.message)
                : tripStatus === "under_review"
                  ? t("Your disposal photo is with the office. New jobs stay paused until it is approved.")
                  : tripStatus === "rejected"
                    ? t("The office needs another disposal photo. New jobs stay paused until it is accepted.")
                    : t("You are en route to disposal — new jobs are currently paused.")}
            </Notice>
          ) : (
            <p className="text-sm text-muted">{t(loadedCount === 1 ? "{loadedCount} pickup on the tricycle. You can still accept another waste job if you have space." : "{loadedCount} pickups on the tricycle. You can still accept another waste job if you have space.", { loadedCount })}</p>
          )}
          {wasteTrip.review_note ? <p className="text-sm">{t("Office note: {review_note}", { review_note: wasteTrip.review_note })}</p> : null}
          {!paused && loadedCount > 0 && (tripStatus === "open" || tripStatus === "loading") && (
            <Button
              block
              size="lg"
              variant="gold"
              data-testid="tricycle-full"
              loading={busy === "depart"}
              onClick={() =>
                void run("depart", () => api.rider.markTripFull(), t("Heading to disposal. New jobs are paused.")).then((r) => {
                  if (r) tripQ.setData(r);
                })
              }
            >{t("Tricycle Full — Going to Disposal")}</Button>
          )}
          {(tripStatus === "en_route_to_disposal" || tripStatus === "rejected") && (
            <ProofCapture
              testId="disposal-proof"
              title={t("Photo of your motor/tricycle or truck unloading at the disposal site")}
              hint={t("Take a clear photo of your motor/tricycle or truck unloading at the approved disposal site. We attach your location and the time, and you stay paused until this is verified.")}
              submitLabel="Submit disposal photo"
              onSubmit={async (shot, onProgress) => {
                const next = await api.rider.disposalProof(shot, onProgress);
                tripQ.setData(next);
                const done = normaliseTripStatus(next.status) === "complete";
                toast(done ? "success" : "info", done ? t("Disposal verified. You can take new jobs.") : t("Photo sent. The office will review it before new jobs resume."));
              }}
            />
          )}
        </Card>
      )}

      {blocked && (
        <Notice tone="red">
          {t(blocked.message)}{" "}
          {ACTION_HREF[actionForCode(blocked.code)] && (
            <Link href={ACTION_HREF[actionForCode(blocked.code)]} className="font-bold underline">
              {t(ACTION_LABEL[actionForCode(blocked.code)]) ?? t("Fix this")}
            </Link>
          )}
        </Notice>
      )}

      {s?.selfie_required && (
        <Card className="flex items-center gap-3 ring-2 ring-gold-300">
          <Camera className="h-8 w-8 text-gold-600" />
          <div className="flex-1">
            <p className="font-bold">{t("Quick selfie check")}</p>
            <p className="text-sm text-muted">{t("Take a selfie so customers know it's really you.")}</p>
          </div>
          <Button size="sm" variant="gold" onClick={() => selfieRef.current?.click()}>{t("Take selfie")}</Button>
          <input ref={selfieRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => e.target.files?.[0] && void selfie(e.target.files[0])} />
        </Card>
      )}

      {active && (
        <Link href={`/rider/job/${active.id}`} className="flex items-center gap-3 rounded-3xl bg-gold-400 p-4 text-brand-900 shadow">
          <Navigation className="h-7 w-7" />
          <div className="flex-1">
            <p className="text-xs font-bold uppercase">{t("Current job · {reference}", { reference: active.reference })}</p>
            <p className="font-bold">{t(active.status_message) || active.pickup.address}</p>
            {!!active.stops?.length && (
              <p className="text-xs font-semibold" data-testid="current-job-stops">{t(active.stops.length > 1 ? "{length} stops" : "{length} stop", { length: active.stops.length })}: {active.stops.map((st) => `${st.order}. ${st.address}${st.status === "done" ? " ✓" : st.status === "skipped" ? t(" (skipped)") : ""}`).join(" · ")}
              </p>
            )}
            {active.stop_request?.status === "pending" && <p className="text-xs font-bold text-red-700">{t("New stop request waiting for your answer")}</p>}
          </div>
          <ChevronRight className="h-5 w-5" />
        </Link>
      )}

      {shown.length > 0 && (
        <Card className="space-y-2">
          <p className="font-bold text-ink">{t("To start getting jobs")}</p>
          <ul className="space-y-2">
            {shown.map((b) => (
              <li key={b.code} className="flex items-center gap-3 rounded-2xl bg-surface p-3">
                <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />
                <span className="flex-1 text-sm">{t(b.message)}</span>
                {ACTION_HREF[b.action] && (
                  <Link href={ACTION_HREF[b.action]} className="flex h-9 items-center rounded-xl bg-brand-700 px-3 text-xs font-bold text-white">
                    {t(ACTION_LABEL[b.action]) ?? t("Fix")}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {s && !s.wallet.eligible && <p className="text-xs text-muted" data-testid="wallet-low">{t("Your wallet is {money}. Cash jobs need at least {money2} or the commission on that job, whichever is higher. Top up to take them. The money stays yours.", { money: money(s.wallet.balance), money2: money(s.wallet.required_deposit || config?.rider.min_job_deposit) })}</p>}
        </Card>
      )}

      {services.length > 0 && (
        <Card className="space-y-2">
          <p className="font-bold text-ink">{t("Trips you can receive")}</p>
          {!serviceApproved && <p className="text-sm text-red-700">{t("You can't go online or receive trips until a service is approved.")}</p>}
          <ul className="space-y-2">
            {services.map((sv) => {
              const why = serviceTripReason(sv);
              const approved = sv.qualification_status === "approved" || sv.status === "approved";
              return (
                <li key={sv.service} className="rounded-2xl bg-surface p-3">
                  <p className="text-sm font-semibold">{t(sv.name)} · {approved ? t("Approved") : sv.qualification_status === "pending" ? t("Waiting for approval") : sv.qualification_status === "not_applied" ? t("Not applied") : t("Not approved")}</p>
                  {why && <p className="text-xs text-muted">{t(why)}</p>}
                </li>
              );
            })}
          </ul>
          <Link href="/rider/onboarding?step=service" className="inline-flex text-sm font-bold text-brand-700">{t("Review services")}</Link>
          {services.some((sv) => !(sv.qualification_status === "approved" || sv.status === "approved")) && <SupportContact prompt="Need help with your approval? Email us at" subject="Rider service approval" align="left" className="mt-1" />}
        </Card>
      )}
      {(s?.readiness.warnings.length ?? 0) > 0 && (
        <div className="space-y-2">
          {s!.readiness.warnings.map((w) => (
            <Notice key={w.code} tone="gold">
              {t(w.message)}{" "}
              {ACTION_HREF[w.action] && (
                <Link href={ACTION_HREF[w.action]} className="font-bold underline">
                  {t(ACTION_LABEL[w.action]) ?? t("Fix")}
                </Link>
              )}
            </Notice>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/rider/demand" className="card flex flex-col gap-2 p-4">
          <Flame className="h-6 w-6 text-red-500" />
          <span className="font-bold">{t("Busy areas")}</span>
          <span className="text-xs text-muted">{t("Where customers are booking now")}</span>
        </Link>
        <Link href="/rider/earnings" className="card flex flex-col gap-2 p-4">
          <TrendingUp className="h-6 w-6 text-emerald-600" />
          <span className="font-bold">{t("Goals")}</span>
          <span className="text-xs text-muted">{t("Track your weekly target")}</span>
        </Link>
      </div>

      {(news.data?.length ?? 0) > 0 && (
        <Link href="/rider/announcements" className="card flex items-center gap-3 p-4">
          <Megaphone className="h-6 w-6 text-brand-700" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{t(news.data![0].title)}</p>
            <p className="truncate text-sm text-muted">{t(news.data![0].body)}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      )}

      {offer && !paused && <OfferCard offer={offer} total={config?.rider.offer_ttl_seconds ?? 45} onAccept={() => void accept()} onDecline={() => void decline()} busy={busy === "accept" || busy === "decline" ? busy : null} />}
    </div>
  );
}
