"use client";

import { Gift, Minus, ArrowDown, ArrowUp, Calendar, ChevronRight, CreditCard, Plus, Smartphone, Tag, Users, Wallet as WalletIcon, Banknote, Clock, Route, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Map } from "@/components/Map";
import { PlaceField } from "@/components/PlacePicker";
import { useConfig, useLocation, useQuery, useToast } from "@/components/providers";
import { Button, Card, Field, Input, Notice, Segmented, ServiceIcon, Textarea, TopBar } from "@/components/ui";
import { api, ApiError, DEMO_MODE, errorMessage } from "@/lib/api";
import { appUrl, money, NETWORK_LABEL, normalisePhone, service } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
import { clearedLocationError, dropoffChoiceError, pickupChoiceError, stopChoiceError } from "@/lib/place";
import { bookingCreateBody, buildQuoteRequest, isQuoteExpired, multiplierLabel, QUOTE_DEBOUNCE_MS, quoteInputKey, quoteRows, routeSourceLabel, secondsUntilExpiry, toPricingService } from "@/lib/pricing";
import type { Point, PriceQuote, ServiceKey, StopInput } from "@/lib/types";
import { FALLBACK_BIN_SIZES, MAX_BIN_COUNT, MIN_BIN_COUNT, binCapacityLabel, binSummary, clampBinCount, defaultBinSize, parseBinSizes } from "@/lib/bins";
import { WASTE_CATEGORY_CHIPS, wasteCategoryLabel, wasteDescriptionError, type WasteCategory } from "@/lib/waste";
import { tr } from "@/lib/translate";

type StopRow = { key: number; point: Point | null; contact_name: string; contact_phone: string; note: string };
const NO_STOPS: StopRow[] = [];

type Pay = "cash" | "momo" | "card" | "wallet";
const SIZES = [
  { value: "small", label: "Small", hint: "Fits in a bag" },
  { value: "medium", label: "Medium", hint: "Shoebox size" },
  { value: "large", label: "Large", hint: "Box on the bike" },
];

function fmtLeft(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function BookInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { t } = useT();
  const { config } = useConfig();
  const { pos } = useLocation();
  const initialService = (sp.get("service") as ServiceKey) || "okada";
  const [svc, setSvc] = useState<ServiceKey>(["okada", "parcel", "waste-bin"].includes(initialService) ? initialService : "okada");
  const [step, setStep] = useState<"plan" | "confirm">("plan");
  const [pickup, setPickup] = useState<Point | null>(null);
  const [dropoff, setDropoff] = useState<Point | null>(null);
  const [forOther, setForOther] = useState(false);
  const [useGift, setUseGift] = useState(true);
  const [otherName, setOtherName] = useState("");
  const [otherPhone, setOtherPhone] = useState("");
  const [size, setSize] = useState("small");
  const [what, setWhat] = useState("");
  const [weight, setWeight] = useState("");
  const [recName, setRecName] = useState("");
  const [recPhone, setRecPhone] = useState("");
  const [wasteDescription, setWasteDescription] = useState("");
  const [wasteCategory, setWasteCategory] = useState<WasteCategory | "">("");
  const [binSize, setBinSize] = useState("");
  const [binCount, setBinCount] = useState(MIN_BIN_COUNT);
  const binsQ = useQuery(() => api.pricing.wasteBins(), [], { enabled: svc === "waste-bin" });
  const [notes, setNotes] = useState("");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const [promo, setPromo] = useState((sp.get("promo") || "").toUpperCase());
  const [promoInput, setPromoInput] = useState("");
  const [promoOpen, setPromoOpen] = useState(false);
  const [stops, setStops] = useState<StopRow[]>([]);
  const stopSeq = useRef(1);
  const [quote, setQuote] = useState<PriceQuote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [now, setNow] = useState(0);
  const quoteReq = useRef(0);
  const expiryFor = useRef("");
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState<Pay>("cash");
  const [network, setNetwork] = useState("mtn");
  const [momoPhone, setMomoPhone] = useState("");
  const [cardId, setCardId] = useState<number | "new">("new");
  const [booking, setBooking] = useState(false);

  const wallet = useQuery(() => api.wallet.get(), [], { enabled: step === "confirm" });
  const cards = useQuery(() => api.cards.list(), [], { enabled: step === "confirm" });
  const savedTo = sp.get("to");
  const places = useQuery(() => api.places.list(), [], { enabled: !!savedTo });

  useEffect(() => {
    if (!pickup && pos) {
      const point = { address: "My current location", lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- default pickup from the GPS fix
      setPickup(point);
      setErr((e) => clearedLocationError(e, { kind: "pickup", point }));
    }
  }, [pos, pickup]);
  useEffect(() => {
    const p = places.data?.find((x) => String(x.id) === savedTo);
    if (p && !dropoff) {
      const point = { address: p.address || p.name, lat: p.lat, lng: p.lng, landmark: p.landmark, ghana_post_gps: p.ghana_post_gps, directions: p.directions };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill from a saved place link
      setDropoff(point);
      setErr((e) => clearedLocationError(e, { kind: "dropoff", point }));
    }
  }, [places.data, savedTo, dropoff]);
  useEffect(() => {
    const def = cards.data?.find((c) => c.is_default) ?? cards.data?.[0];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preselect the default card once loaded
    if (def) setCardId(def.id);
  }, [cards.data]);

  const svcCfg = config?.services.find((s) => s.key === svc);
  const maxStops = svc === "waste-bin" ? 0 : (svcCfg?.fare?.max_stops ?? 0);
  const activeStops = maxStops > 0 ? stops : NO_STOPS;

  const promos = useQuery(() => api.promos.list(), []);
  const offerCount = promos.data?.results.length ?? 0;
  const savedApplied = useRef(false);
  useEffect(() => {
    const code = promos.data?.saved_code;
    if (code && !savedApplied.current && !promo) {
      savedApplied.current = true;
      setPromo(code.toUpperCase());
    }
  }, [promos.data, promo]);

  function addStop() {
    if (activeStops.length >= maxStops) return;
    setStops((xs) => [...xs, { key: stopSeq.current++, point: null, contact_name: "", contact_phone: "", note: "" }]);
  }
  function updateStop(key: number, patch: Partial<StopRow>) {
    setStops((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  }
  function moveStop(i: number, dir: -1 | 1) {
    setStops((xs) => {
      const j = i + dir;
      if (j < 0 || j >= xs.length) return xs;
      const next = xs.slice();
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  }
  function removeStop(key: number) {
    setStops((xs) => xs.filter((x) => x.key !== key));
  }
  const stopsBody = (rows: StopRow[]): StopInput[] =>
    rows
      .filter((r) => r.point && r.point.lat != null)
      .map((r) => ({ ...r.point!, contact_name: r.contact_name.trim(), contact_phone: normalisePhone(r.contact_phone) || r.contact_phone.trim(), note: r.note.trim() }));
  const stopsKey = JSON.stringify(stopsBody(activeStops));

  const weightKg = Number(weight);
  const isWaste = svc === "waste-bin";
  const binSizes = parseBinSizes(binsQ.data) ?? FALLBACK_BIN_SIZES;
  const chosenBin = isWaste ? defaultBinSize(binSizes, binSize) : "";
  const liveKey = quoteInputKey({
    service: svc,
    pickup,
    dropoff: isWaste ? null : dropoff,
    weightKg: Number.isFinite(weightKg) ? weightKg : null,
    wasteDescription: isWaste ? wasteDescription : null,
    wasteCategory: isWaste ? wasteCategory : null,
    promoCode: isWaste ? promo : null,
    binSize: isWaste && chosenBin ? chosenBin : null,
    binCount: isWaste ? binCount : null,
    stops: isWaste ? null : stopsBody(activeStops),
  });

  const refreshQuote = useCallback(
    async (reason: "input" | "expired" | "retry") => {
      const body = buildQuoteRequest({
        service: svc,
        pickup,
        dropoff,
        weightKg: Number(weight),
        wasteDescription,
        wasteCategory,
        promoCode: promo,
        binSize: svc === "waste-bin" && chosenBin ? chosenBin : null,
        binCount: svc === "waste-bin" ? binCount : null,
        stops: svc === "waste-bin" ? null : stopsBody(activeStops),
      });
      if (!body) {
        setQuote(null);
        setQuoteErr(null);
        setQuoteBusy(false);
        return null;
      }
      const n = ++quoteReq.current;
      setQuoteBusy(true);
      try {
        const next = await api.pricing.quote(body);
        if (n !== quoteReq.current) return null;
        setQuote(next);
        setQuoteErr(null);
        setNeedsConfirm(reason === "expired");
        if (reason === "expired") toast("info", t("That price expired. Here's the new one — please confirm it."));
        return next;
      } catch (e) {
        if (n !== quoteReq.current) return null;
        if (e instanceof ApiError && e.status === 400 && e.code === "bin_size_invalid") {
          // That size is no longer offered: reload the list and fall back to the default size.
          setBinSize("");
          setQuote(null);
          setQuoteErr("That bin size isn't available any more. We've refreshed the list — please choose a size.");
          binsQ.reload();
        } else setQuoteErr(errorMessage(e));
        return null;
      } finally {
        if (n === quoteReq.current) setQuoteBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stops are tracked through stopsKey
    [svc, pickup, dropoff, weight, wasteDescription, wasteCategory, promo, toast, chosenBin, binCount, stopsKey],
  );

  useEffect(() => {
    if (!liveKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the price until the route is complete
      setQuote(null);
      setQuoteErr(null);
      setQuoteBusy(false);
      return;
    }
    const id = setTimeout(() => void refreshQuote("input"), QUOTE_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [liveKey, refreshQuote]);

  useEffect(() => {
    if (!quote) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [quote]);

  useEffect(() => {
    if (!quote || !isQuoteExpired(quote, now || Date.now())) return;
    if (expiryFor.current === quote.quote_id) return;
    expiryFor.current = quote.quote_id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a held price is fetched again when it expires
    void refreshQuote(step === "confirm" ? "expired" : "input");
  }, [now, quote, step, refreshQuote]);

  const left = quote ? secondsUntilExpiry(quote.expires_at, now || Date.now()) : 0;
  const quotedTotal = quote ? Number(quote.total) : 0;

  function validate(): string | null {
    const pickupErr = pickupChoiceError(pickup, svc === "waste-bin");
    if (pickupErr) return pickupErr;
    if (svc !== "waste-bin") {
      const dropErr = dropoffChoiceError(dropoff);
      if (dropErr) return dropErr;
    }
    for (let i = 0; i < activeStops.length; i++) {
      const stopErr = stopChoiceError(activeStops[i]?.point, i);
      if (stopErr) return stopErr;
    }
    if (svc === "parcel") {
      const noContact = activeStops.findIndex((x) => !x.contact_name.trim() || !normalisePhone(x.contact_phone));
      if (noContact >= 0) return t("Add who receives the parcel at stop {v} (name and Ghana phone number).", { v: noContact + 1 });
    }
    if (svc === "okada" && forOther && (!otherName.trim() || !normalisePhone(otherPhone))) return t("Add the rider's passenger name and a Ghana phone number.");
    if (svc === "parcel" && !(Number(weight) > 0)) return t("Enter the parcel weight in kilograms.");
    if (svc === "parcel" && (!recName.trim() || !normalisePhone(recPhone))) return t("Add who receives the parcel and their phone number.");
    if (svc === "waste-bin") {
      const wasteErr = wasteDescriptionError(wasteDescription);
      if (wasteErr) return wasteErr;
    }
    if (when === "later") {
      if (!at) return t("Pick a date and time.");
      if (new Date(at).getTime() < Date.now() + 10 * 60000) return t("Schedule at least 10 minutes from now.");
    }
    return null;
  }

  function seePrice() {
    const v = validate();
    if (v) {
      setErr(v);
      return;
    }
    if (!quote || quoteErr || isQuoteExpired(quote)) {
      setErr(t("We're still getting the price. Please try again."));
      void refreshQuote("retry");
      return;
    }
    setErr(null);
    setNeedsConfirm(false);
    setStep("confirm");
  }

  const walletBalance = Number(wallet.data?.balance ?? 0) + Number(wallet.data?.bonus_credit ?? 0);
  const gift = useQuery(() => api.gifts.summary(quotedTotal), [quotedTotal], { enabled: step === "confirm" && quotedTotal > 0 });
  const giftApplicable = Number(gift.data?.applicable_to_fare ?? 0);
  const giftUsed = useGift && giftApplicable > 0 ? Math.min(giftApplicable, quotedTotal) : 0;
  const dueAfterGift = Math.max(0, quotedTotal - giftUsed);

  async function confirm() {
    if (!quote) return;
    if (isQuoteExpired(quote)) {
      await refreshQuote("expired");
      return;
    }
    if (pay === "momo" && !normalisePhone(momoPhone)) return setErr(t("Enter the Mobile Money number to charge."));
    if (pay === "wallet" && walletBalance < dueAfterGift) return setErr(t("Your wallet doesn't have enough. Top up or choose another way to pay."));
    setErr(null);
    setBooking(true);
    try {
      const b = await api.bookings.create(
        bookingCreateBody({
          quote_id: quote.quote_id,
          service_type: toPricingService(svc) ?? "okada",
          payment_method: pay,
          ...(giftUsed > 0 ? { use_gift_balance: true } : {}),
          notes: notes.trim(),
          pickup_landmark: pickup?.landmark ?? "",
          pickup_directions: pickup?.directions ?? "",
          pickup: pickup ? { address: pickup.address, lat: pickup.lat, lng: pickup.lng, landmark: pickup.landmark ?? "", directions: pickup.directions ?? "" } : undefined,
          ...(svc === "waste-bin" ? {} : { dropoff: dropoff ? { address: dropoff.address, lat: dropoff.lat, lng: dropoff.lng, landmark: dropoff.landmark ?? "" } : undefined }),
          ...(activeStops.length ? { stops: stopsBody(activeStops) } : {}),
          ...(when === "later" && at ? { scheduled_for: new Date(at).toISOString() } : {}),
          ...(promo ? { promo_code: promo } : {}),
          ...(svc === "okada" && forOther ? { passenger_name: otherName.trim(), passenger_phone: normalisePhone(otherPhone) } : {}),
          ...(svc === "parcel" ? { weight_kg: Number(weight), size, item_description: what.trim(), recipient_name: recName.trim(), recipient_phone: normalisePhone(recPhone) } : {}),
          ...(svc === "waste-bin" ? { waste_description: wasteDescription.trim(), ...(wasteCategory ? { waste_category: wasteCategory } : {}) } : {}),
          ...(pay === "card" && typeof cardId === "number" ? { saved_card_id: cardId } : {}),
        }),
      );
      if ((pay === "momo" || pay === "card") && !(giftUsed > 0 && Number(b.amount_to_pay ?? dueAfterGift) <= 0)) {
        try {
          const intent = await api.bookings.pay(b.id, pay === "momo" ? { method: "momo", network, phone: normalisePhone(momoPhone)! } : { method: "card", ...(typeof cardId === "number" ? { saved_card_id: cardId } : {}), callback_url: appUrl(`/payments/callback?booking=${b.id}`) });
          const url = intent.authorization_url || intent.next_action?.authorization_url;
          if (pay === "card" && url && !DEMO_MODE) {
            window.location.assign(url);
            return;
          }
          toast("info", intent.display_text || intent.next_action?.display_text || (pay === "momo" ? t("Approve the payment prompt on your phone.") : t("Payment started.")));
        } catch (e) {
          toast("error", t("Booking made, but payment didn't start: {errorMessage} You can pay from the trip screen.", { errorMessage: errorMessage(e) }));
        }
      }
      router.replace(`/trips/${b.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 400 && (e.code === "quote_expired" || e.code === "tampered_quote")) {
        toast("info", errorMessage(e));
        await refreshQuote("expired");
      } else setErr(errorMessage(e));
    } finally {
      setBooking(false);
    }
  }

  const meta = service(svc);
  const [minDate] = useState(() => {
    const d = new Date(Date.now() + 15 * 60000);
    d.setSeconds(0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const routeStops = activeStops.flatMap((x) => (x.point && x.point.lat != null ? [x.point] : []));

  if (step === "confirm" && quote) {
    return (
      <div className="pb-40">
        <TopBar title={t("Confirm your booking")} back={false} action={<Button variant="ghost" size="sm" onClick={() => setStep("plan")}>{t("Edit")}</Button>} />
        <Card className="overflow-hidden p-0">
          <Map height={240} pickup={pickup} dropoff={svc === "waste-bin" ? null : dropoff} stops={routeStops} />
          <div className="space-y-1 p-4">
            <div className="flex items-start gap-3">
              <ServiceIcon value={svc} size={44} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{t(meta.label)}</p>
                <p className="truncate text-sm text-muted">{pickup?.address}{svc !== "waste-bin" && dropoff ? ` → ${dropoff.address}` : ""}</p>
                {svc === "waste-bin" && wasteDescription.trim() && (
                  <p className="mt-1 text-sm">
                    <span className="font-semibold">{t("Waste:")}{" "}</span>
                    {t(wasteDescription.trim())}
                    {wasteCategory ? <span className="text-muted"> · {t(wasteCategoryLabel(wasteCategory))}</span> : null}
                  </p>
                )}
                {routeStops.length > 0 && (
                  <ol className="mt-1 space-y-0.5 text-sm" aria-label={t("Stops")}>
                    {routeStops.map((st, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-brand-900 text-[10px] font-extrabold text-brand-900">{i + 1}</span>
                        <span className="truncate">{st.address}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <p className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <Route className="h-3.5 w-3.5" />{" "}{t("{distance_km} km", { distance_km: quote.breakdown.distance_km })}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />{" "}{t("about {duration_min} min", { duration_min: quote.breakdown.duration_min })}</span>
                  {when === "later" && at && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" /> {t(new Date(at).toLocaleString("en-GB", { timeZone: "Africa/Accra", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <div className="mt-3">
          <PriceDetails quote={quote} busy={quoteBusy} error={t(quoteErr ?? "")} binsLabel={isWaste ? binSummary(quote?.bin_count ?? binCount, quote?.bin_size || chosenBin, binSizes) : ""} onRetry={() => void refreshQuote("retry")} held={left > 0 ? t("Price held for {fmtLeft}", { fmtLeft: fmtLeft(left) }) : t("Price expired — confirming fetches a new one")} heldUrgent={left < 60} />
        </div>
        {needsConfirm && <Notice tone="gold" className="mt-3">{t("Please confirm the new price before we book.")}</Notice>}

        <PromoBox
          className="mt-3"
          applied={promo}
          saving={null}
          requested=""
          offers={offerCount}
          open={promoOpen}
          setOpen={setPromoOpen}
          input={promoInput}
          setInput={setPromoInput}
          busy={false}
          onApply={(c) => {
            setPromo(c.trim().toUpperCase());
            setPromoInput("");
            setPromoOpen(false);
          }}
          onRemove={() => setPromo("")}
        />

        {Number(gift.data?.gift_balance ?? 0) > 0 && (
          <label className={`mt-4 flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 ring-1 ${useGift ? "ring-2 ring-brand-600" : "ring-line"}`}>
            <Gift className="h-6 w-6 text-gold-600" />
            <span className="flex-1">
              <span className="block font-semibold">{t("Use gift balance")}</span>
              <span className="block text-xs text-muted">
                {giftApplicable > 0 ? t("{money} available · pays {money2} of this trip", { money: money(gift.data?.gift_balance), money2: money(Math.min(giftApplicable, quotedTotal)) }) : t("{money} available · not usable on this trip (minimum fare or expiry)", { money: money(gift.data?.gift_balance) })}
              </span>
            </span>
            <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={useGift} disabled={giftApplicable <= 0} onChange={(e) => setUseGift(e.target.checked)} aria-label={t("Use gift balance")} />
          </label>
        )}
        {giftUsed > 0 && (
          <div className="mt-2 space-y-1 rounded-2xl bg-brand-50 px-4 py-3 text-sm">
            <div className="flex justify-between"><span className="text-muted">{t("Fare")}</span><span className="font-semibold">{money(quotedTotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted">{t("Gift balance")}</span><span className="font-semibold text-emerald-700">− {money(giftUsed)}</span></div>
            <div className="flex justify-between border-t border-line pt-1"><span className="font-bold">{t("To pay")}{" "}{pay === "cash" ? t("in cash") : ""}</span><span className="font-extrabold">{money(dueAfterGift)}</span></div>
          </div>
        )}

        <section className="mt-4" aria-label={t("book.payWith")}>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{t("book.payWith")}</h2>
          <div className="space-y-2" role="radiogroup">
            {(
              [
                { key: "cash", icon: Banknote, title: t("Cash"), sub: t("Pay the rider at the end") },
                { key: "momo", icon: Smartphone, title: t("Mobile Money"), sub: t("MTN, Telecel or AirtelTigo") },
                { key: "card", icon: CreditCard, title: t("Visa or Mastercard"), sub: t("Pay securely with Paystack") },
                { key: "wallet", icon: WalletIcon, title: t("Rydnow wallet"), sub: wallet.data ? t("Balance {money}", { money: money(walletBalance) }) : t("Loading balance…") },
              ] as const
            )
              .filter((m) => !config || config.payment_methods.includes(m.key))
              .map((m) => {
                const on = pay === m.key;
                const short = m.key === "wallet" && wallet.data && walletBalance < quotedTotal;
                return (
                  <div key={m.key} className={`rounded-2xl bg-white ring-1 transition ${on ? "ring-2 ring-brand-600" : "ring-line"}`}>
                    <button type="button" role="radio" aria-checked={on} onClick={() => setPay(m.key)} className="flex min-h-16 w-full items-center gap-3 px-4 text-left">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${on ? "bg-brand-700 text-white" : "bg-brand-50 text-brand-700"}`}>
                        <m.icon className="h-5 w-5" />
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold">{t(m.title)}</span>
                        <span className={`block text-xs ${short ? "text-red-600" : "text-muted"}`}>{short ? t("Not enough — balance {money}", { money: money(walletBalance) }) : t(m.sub)}</span>
                      </span>
                      <span className={`h-5 w-5 rounded-full border-2 ${on ? "border-[6px] border-brand-700" : "border-slate-300"}`} />
                    </button>
                    {on && m.key === "momo" && (
                      <div className="space-y-3 px-4 pb-4">
                        <div className="grid grid-cols-3 gap-2">
                          {(config?.momo_networks ?? [{ key: "mtn", label: "MTN" }, { key: "telecel", label: t("Telecel") }, { key: "airteltigo", label: "AirtelTigo" }]).map((n) => (
                            <button key={n.key} type="button" onClick={() => setNetwork(n.key)} aria-pressed={network === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${network === n.key ? "bg-gold-400 text-brand-900 ring-gold-500" : "bg-surface ring-line"}`}>
                              {t(NETWORK_LABEL[n.key]?.split(" ")[0]) ?? t(n.label)}
                            </button>
                          ))}
                        </div>
                        <Input type="tel" inputMode="tel" placeholder={t("MoMo number, e.g. 024 123 4567")} value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} aria-label={t("Mobile Money number")} />
                      </div>
                    )}
                    {on && m.key === "card" && (
                      <div className="space-y-2 px-4 pb-4">
                        {cards.data?.map((c) => (
                          <button key={c.id} type="button" onClick={() => setCardId(c.id)} aria-pressed={cardId === c.id} className={`flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold ring-1 ${cardId === c.id ? "bg-brand-50 ring-brand-300" : "ring-line"}`}>
                            <CreditCard className="h-4 w-4" /> {c.brand.toUpperCase()} •••• {c.last4}
                            <span className="ml-auto text-xs text-muted">
                              {c.exp_month}/{c.exp_year.slice(-2)}
                            </span>
                          </button>
                        ))}
                        <button type="button" onClick={() => setCardId("new")} aria-pressed={cardId === "new"} className={`flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold ring-1 ${cardId === "new" ? "bg-brand-50 ring-brand-300" : "ring-line"}`}>
                          <Plus className="h-4 w-4" />{" "}{t("Pay with a new card (secure Paystack page)")}</button>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </section>

        {err && (
          <>
            <Notice tone="red" className="mt-3">{t(err)}</Notice>
            <SupportContact prompt="Still stuck with this booking? Email us at" subject="Booking problem" className="mt-2" />
          </>
        )}

        <div className="pb-safe fixed inset-x-0 bottom-16 z-[950] border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-64">
          <div className="mx-auto max-w-lg lg:max-w-3xl">
            <Button variant="gold" size="lg" block onClick={() => void confirm()} loading={booking} data-testid="confirm-booking">
              {needsConfirm ? t("Confirm new price") : t("book.confirm")} · {money(quote.total)}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-40">
      <TopBar title={svc === "waste-bin" ? t("Book a waste pickup") : svc === "parcel" ? t("Send a parcel") : t("Book an okada")} back="/home" />
      <Segmented
        label={t("Service")}
        value={svc}
        onChange={(v) => (setSvc(v), setErr(null))}
        options={(config?.services ?? []).filter((s) => s.bookable).map((s) => ({ value: s.key, label: tr(service(s.key).short) }))}
      />
      {svcCfg && !svcCfg.bookable && <Notice tone="gold" className="mt-3">{t("{label} is paused right now. Please try again later.", { label: t(meta.label) })}</Notice>}

      <div className="mt-4 overflow-hidden rounded-3xl ring-1 ring-line">
        <Map height={230} pickup={pickup} dropoff={svc === "waste-bin" ? null : dropoff} me={pos} stops={routeStops} />
      </div>

      <div className="mt-3 space-y-2">
        <PlaceField kind="pickup" label={svc === "waste-bin" ? t("Collect from") : t("book.pickup")} value={pickup} onPick={(p) => { setPickup(p); setErr((e) => clearedLocationError(e, { kind: "pickup", point: p })); }} placeholder={t("home.whereFrom")} />
        {svc === "waste-bin" && (
          <div className="rounded-2xl bg-white p-4 ring-1 ring-line" data-testid="waste-description">
            <Field label={t("Waste description")} htmlFor="waste-description" error={err && wasteDescriptionError(wasteDescription) === err ? t(err) : null} hint={`${wasteDescription.trim().length}/500`}>
              <Textarea
                id="waste-description"
                rows={3}
                maxLength={500}
                value={wasteDescription}
                onChange={(e) => {
                  setWasteDescription(e.target.value);
                  setErr((current) => (current && wasteDescriptionError(e.target.value) == null && wasteDescriptionError(wasteDescription) === current ? null : current));
                }}
                placeholder={t("e.g. Plastic bottles, Household waste, Construction debris...")}
              />
            </Field>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("Waste type")}>
              {WASTE_CATEGORY_CHIPS.map((chip) => {
                const on = wasteCategory === chip.value;
                return (
                  <button
                    key={chip.value}
                    type="button"
                    data-testid={`waste-category-${chip.value}`}
                    aria-pressed={on}
                    onClick={() => setWasteCategory(on ? "" : chip.value)}
                    className={`h-10 rounded-full px-3 text-sm font-semibold ring-1 ${on ? "bg-emerald-600 text-white ring-emerald-600" : "bg-white text-brand-800 ring-line"}`}
                  >
                    {t(chip.label)}
                  </button>
                );
              })}
            </div>
            <div className="mt-4" data-testid="bin-size-picker">
              <p className="mb-2 text-sm font-semibold text-brand-900">{t("Bin size")}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("Bin size")}>
                {binSizes.map((size) => {
                  const on = size.key === chosenBin;
                  const litres = binCapacityLabel(size);
                  return (
                    <button
                      key={size.key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      data-testid={`bin-size-${size.key}`}
                      onClick={() => { setBinSize(size.key); setQuoteErr(null); }}
                      className={`rounded-2xl p-3 text-left ring-1 ${on ? "bg-emerald-50 ring-2 ring-emerald-600" : "bg-white ring-line"}`}
                    >
                      <span className="block text-sm font-bold text-brand-900">{t(size.name)}</span>
                      {litres && <span className="block text-xs text-muted">{litres}</span>}
                      {size.price_ghs && <span className="mt-1 block text-xs font-semibold text-brand-800">{t("{money} per bin", { money: money(size.price_ghs) })}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-brand-900" id="bin-count-label">{t("Number of bins")}</span>
                <div className="flex items-center gap-3" role="group" aria-labelledby="bin-count-label">
                  <button type="button" aria-label={t("Fewer bins")} disabled={binCount <= MIN_BIN_COUNT} onClick={() => setBinCount((n) => clampBinCount(n - 1))} className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-brand-800 disabled:opacity-40" data-testid="bin-count-minus">
                    <Minus className="h-5 w-5" />
                  </button>
                  <span className="w-6 text-center text-lg font-extrabold text-brand-900" aria-live="polite" data-testid="bin-count">{binCount}</span>
                  <button type="button" aria-label={t("More bins")} disabled={binCount >= MAX_BIN_COUNT} onClick={() => setBinCount((n) => clampBinCount(n + 1))} className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-brand-800 disabled:opacity-40" data-testid="bin-count-plus">
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
            <a href="/account/recurring" className="mt-3 flex items-center text-sm font-semibold text-brand-700">{t("Want a weekly pickup? Set up a repeat booking")}{" "}<ChevronRight className="h-4 w-4" />
            </a>
          </div>
        )}
        {activeStops.map((st, i) => (
          <div key={st.key} className="rounded-2xl bg-surface p-2 ring-1 ring-line" data-testid={`stop-row-${i + 1}`}>
            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <PlaceField kind="stop" label={t("Stop {v}", { v: i + 1 })} value={st.point} onPick={(p) => { updateStop(st.key, { point: p }); setErr((e) => clearedLocationError(e, { kind: "stop", point: p, stopIndex: i })); }} tone="stop" placeholder={t("Where should the rider stop?")} />
              </div>
              <div className="flex flex-col">
                <button type="button" aria-label={t("Move stop {v} up", { v: i + 1 })} disabled={i === 0} onClick={() => moveStop(i, -1)} className="flex h-9 w-10 items-center justify-center rounded-lg text-brand-800 hover:bg-white disabled:opacity-30">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label={t("Move stop {v} down", { v: i + 1 })} disabled={i === activeStops.length - 1} onClick={() => moveStop(i, 1)} className="flex h-9 w-10 items-center justify-center rounded-lg text-brand-800 hover:bg-white disabled:opacity-30">
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
              <button type="button" aria-label={t("Remove stop {v}", { v: i + 1 })} onClick={() => removeStop(st.key)} className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-white hover:text-red-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            {svc !== "parcel" && (
              <div className="mt-2 px-1 pb-1">
                <Input aria-label={t("Stop {v} note", { v: i + 1 })} placeholder={t("Note for the rider (optional)")} value={st.note} maxLength={255} onChange={(e) => updateStop(st.key, { note: e.target.value })} />
              </div>
            )}
            {svc === "parcel" && (
              <div className="mt-2 grid grid-cols-2 gap-2 px-1 pb-1">
                <Input aria-label={t("Stop {v} receiver name", { v: i + 1 })} placeholder={t("Receiver name")} value={st.contact_name} onChange={(e) => updateStop(st.key, { contact_name: e.target.value })} />
                <Input aria-label={t("Stop {v} receiver phone", { v: i + 1 })} type="tel" inputMode="tel" placeholder={t("Phone")} value={st.contact_phone} onChange={(e) => updateStop(st.key, { contact_phone: e.target.value })} />
                <Input className="col-span-2" aria-label={t("Stop {v} what to hand over", { v: i + 1 })} placeholder={t("What to drop here (optional)")} value={st.note} onChange={(e) => updateStop(st.key, { note: e.target.value })} />
              </div>
            )}
          </div>
        ))}
        {svc !== "waste-bin" && (
          <PlaceField kind="dropoff" label={t("book.dropoff")} value={dropoff} onPick={(p) => { setDropoff(p); setErr((e) => clearedLocationError(e, { kind: "dropoff", point: p })); }} tone="gold" placeholder={t("home.whereTo")} />
        )}
        {maxStops > 0 && activeStops.length < maxStops && (
          <button type="button" onClick={addStop} data-testid="add-stop" className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-left font-semibold text-brand-700 hover:bg-brand-50">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 ring-1 ring-brand-200">
              <Plus className="h-4 w-4" />
            </span>
            <span className="flex-1">{t("Add stop")}</span>
            <span className="text-xs font-medium text-muted">{t("Up to {maxStops}", { maxStops: maxStops })}</span>
          </button>
        )}
        {maxStops > 0 && activeStops.length >= maxStops && <p className="px-1 text-xs text-muted">{t("That's the most stops for one booking ({maxStops}).", { maxStops: maxStops })}</p>}
        {svc === "parcel" && activeStops.length > 0 && <p className="px-1 text-xs text-muted">{t("Each stop gets its own delivery PIN. Share it with that stop's receiver.")}</p>}
        {maxStops > 0 && activeStops.length > 0 && (
          <p className="px-1 text-xs text-muted" data-testid="waiting-note">{t("Waiting fees: first")}{" "}{svcCfg?.fare?.stops?.free_wait_minutes ?? 3}{" "}{t("min free per stop, then GH₵{toFixed}/min", { toFixed: Number(svcCfg?.fare?.stops?.wait_per_minute ?? 0.5).toFixed(2) })}{svcCfg?.fare?.stops?.wait_cap ? t(" (up to GH₵{toFixed} per stop)", { toFixed: Number(svcCfg.fare.stops.wait_cap).toFixed(2) }) : ""}.
            
          </p>
        )}
      </div>

      <PromoBox
        className="mt-3"
        applied={promo}
        saving={null}
        requested=""
        offers={offerCount}
        open={promoOpen}
        setOpen={setPromoOpen}
        input={promoInput}
        setInput={setPromoInput}
        busy={false}
        onApply={(c) => (setPromo(c.trim().toUpperCase()), setPromoInput(""), setPromoOpen(false))}
        onRemove={() => setPromo("")}
      />

      {svc === "okada" && (
        <Card className="mt-4">
          <button type="button" onClick={() => setForOther((x) => !x)} className="flex w-full items-center gap-3 text-left" aria-expanded={forOther}>
            <Users className="h-5 w-5 text-brand-700" />
            <span className="flex-1 font-semibold">{t("book.forSomeoneElse")}</span>
            <span className={`relative h-7 w-12 rounded-full transition ${forOther ? "bg-brand-700" : "bg-slate-300"}`}>
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${forOther ? "left-6" : "left-1"}`} />
            </span>
          </button>
          {forOther && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label={t("Passenger name")} htmlFor="pn">
                <Input id="pn" value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder={t("Kofi")} />
              </Field>
              <Field label={t("Their phone")} htmlFor="pp">
                <Input id="pp" type="tel" inputMode="tel" value={otherPhone} onChange={(e) => setOtherPhone(e.target.value)} placeholder="020 000 0000" />
              </Field>
              <p className="col-span-2 text-xs text-muted">{t("We'll text them the rider details and trip PIN.")}</p>
            </div>
          )}
        </Card>
      )}

      {svc === "parcel" && (
        <Card className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold">{t("Parcel size")}</p>
            <div className="grid grid-cols-3 gap-2">
              {SIZES.map((s) => (
                <button key={s.value} type="button" onClick={() => setSize(s.value)} aria-pressed={size === s.value} className={`rounded-2xl px-2 py-3 text-center ring-1 ${size === s.value ? "bg-gold-50 ring-2 ring-gold-400" : "bg-white ring-line"}`}>
                  <span className="block font-bold">{t(s.label)}</span>
                  <span className="block text-[11px] text-muted">{t(s.hint)}</span>
                </button>
              ))}
            </div>
          </div>
          <Field label={t("Weight (kg)")} htmlFor="weight">
            <Input id="weight" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 2.5" />
          </Field>
          <Field label={t("What are you sending? (optional)")} htmlFor="what">
            <Input id="what" value={what} onChange={(e) => setWhat(e.target.value)} placeholder={t("Documents, food, phone…")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Receiver's name")} htmlFor="rn">
              <Input id="rn" value={recName} onChange={(e) => setRecName(e.target.value)} placeholder={t("Abena")} />
            </Field>
            <Field label={t("Receiver's phone")} htmlFor="rp">
              <Input id="rp" type="tel" inputMode="tel" value={recPhone} onChange={(e) => setRecPhone(e.target.value)} placeholder="024 000 0000" />
            </Field>
          </div>
          <p className="text-xs text-muted">{t("The receiver gives the rider a delivery PIN, so your parcel goes to the right person. The price comes from the weight you enter.")}</p>
        </Card>
      )}

      <Card className="mt-4 space-y-3">
        <Segmented
          label={t("When")}
          value={when}
          onChange={setWhen}
          options={[
            { value: "now", label: t("Now") },
            { value: "later", label: t("book.schedule") },
          ]}
        />
        {when === "later" && (
          <Field label={t("Date and time")} htmlFor="at">
            <Input id="at" type="datetime-local" min={minDate} value={at} onChange={(e) => setAt(e.target.value)} />
          </Field>
        )}
        <Field label={t("Note for the rider (optional)")} htmlFor="notes">
          <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("e.g. Call when you reach the junction")} />
        </Field>
      </Card>

      {err && (
          <>
            <Notice tone="red" className="mt-3">{t(err)}</Notice>
            <SupportContact prompt="Still stuck with this booking? Email us at" subject="Booking problem" className="mt-2" />
          </>
        )}

      <div className="pb-safe fixed inset-x-0 bottom-16 z-[950] border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-64">
        <div className="mx-auto max-w-lg space-y-2 lg:max-w-3xl">
          <PriceDetails quote={quote} busy={quoteBusy} error={t(quoteErr ?? "")} binsLabel={isWaste ? binSummary(quote?.bin_count ?? binCount, quote?.bin_size || chosenBin, binSizes) : ""} onRetry={() => void refreshQuote("retry")} />
          <Button size="lg" block onClick={seePrice} loading={quoteBusy} disabled={!!svcCfg && !svcCfg.bookable} data-testid="see-price">
            {t("book.seePrice")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PriceDetails(props: { quote: PriceQuote | null; busy: boolean; error: string | null; onRetry: () => void; held?: string; heldUrgent?: boolean; binsLabel?: string }) {
  const { quote, busy, error, onRetry, held, heldUrgent, binsLabel } = props;
  const { t } = useT();
  if (!quote && error) {
    return (
      <div className="space-y-2" data-testid="live-fare">
        <Notice tone="red">{t(error)}</Notice>
        <Button size="sm" variant="secondary" onClick={onRetry}>{t("Try again")}</Button>
      </div>
    );
  }
  if (!quote) {
    return busy ? <p className="text-sm text-muted" aria-live="polite" data-testid="live-fare">{t("Getting your price…")}</p> : null;
  }
  const source = routeSourceLabel(quote.breakdown.source);
  return (
    <Card className={`space-y-2 ${busy ? "opacity-70" : ""}`} aria-label={t("Price")} data-testid="live-fare">
      {binsLabel && (
        <div className="flex justify-between text-[15px]" data-testid="quote-bins">
          <span className="text-muted">{t("Bins")}</span>
          <span className="text-right font-semibold">{t(binsLabel)}</span>
        </div>
      )}
      {quoteRows(quote).map((row) => (
        <div key={row.key} className="flex justify-between text-[15px]">
          <span className="text-muted">{t(row.label)}</span>
          <span className="font-semibold">{money(row.amount)}</span>
        </div>
      ))}
      <div className="flex justify-between text-[15px]">
        <span className="text-muted">{t("Subtotal")}</span>
        <span className="font-semibold">{money(quote.breakdown.subtotal)}</span>
      </div>
      {quote.breakdown.multipliers_applied.map((m) => (
        <div key={`${m.name}-${m.value}`} className="flex justify-between text-[15px]">
          <span className="text-muted">{t(multiplierLabel(m.name, String(m.value)))}</span>
          <span className="font-semibold">x{t(m.value)}</span>
        </div>
      ))}
      <div className="flex items-end justify-between border-t border-line pt-2">
        <span className="font-bold">{t("book.total")}</span>
        <span className="text-2xl font-extrabold text-brand-900" data-testid="quote-total">{money(quote.total)}</span>
      </div>
      {quote.breakdown.minimum_applied && <p className="text-xs font-semibold text-brand-800">{t("Minimum fare applied")}</p>}
      {source && <p className="text-xs text-muted">{t("Distance from {source}", { source: source })}</p>}
      {held && <p className={`text-xs ${heldUrgent ? "font-semibold text-red-600" : "text-muted"}`}>{held}</p>}
      {busy && <p className="text-xs text-muted">{t("Updating the price…")}</p>}
      {error && (
        <div className="space-y-2">
          <Notice tone="red">{t(error)}</Notice>
          <Button size="sm" variant="secondary" onClick={onRetry}>{t("Try again")}</Button>
        </div>
      )}
    </Card>
  );
}

function PromoBox(props: {
  className?: string;
  applied: string;
  saving: string | null;
  requested: string;
  offers: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  input: string;
  setInput: (v: string) => void;
  busy: boolean;
  pending?: boolean;
  onApply: (code: string) => void;
  onRemove: () => void;
}) {
  const { t } = useT();
  const { className = "", applied, saving, requested, offers, open, setOpen, input, setInput, busy, pending, onApply, onRemove } = props;
  const rejected = !!requested && !pending && !applied;
  if (applied) {
    return (
      <Card className={`flex items-center gap-3 ring-2 ring-emerald-200 ${className}`} data-testid="promo-applied">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Tag className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{t("Promo {applied}", { applied: applied })}</p>
          <p className="text-sm text-emerald-700">{saving && Number(saving) > 0 ? t("You save {money}", { money: money(saving) }) : t("We'll pass this code with your booking.")}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onRemove} loading={busy}>{t("Remove")}</Button>
      </Card>
    );
  }
  return (
    <Card className={className}>
      {open ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) onApply(input);
          }}
        >
          <Tag className="h-5 w-5 shrink-0 text-gold-600" />
          <input autoFocus value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} placeholder={t("Enter promo code")} aria-label={t("Promo code")} className="h-11 min-w-0 flex-1 bg-transparent font-semibold uppercase outline-none placeholder:font-normal placeholder:normal-case" />
          <Button size="sm" type="submit" disabled={!input.trim()} loading={busy} data-testid="apply-promo">{t("Apply")}</Button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 w-full items-center gap-3 text-left" data-testid="add-promo">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-50 text-gold-600 ring-1 ring-gold-200">
            <Tag className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block font-bold text-brand-800">{t("Add promo code")}</span>
            {offers > 0 && <span className="block text-xs text-muted">{t(offers > 1 ? "{offers} offers available — see Promotions" : "{offers} offer available — see Promotions", { offers })}</span>}
          </span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </button>
      )}
      {rejected && <p className="mt-2 text-sm text-red-600">{t("“{requested}” can't be used on this booking.", { requested: requested })}</p>}
    </Card>
  );
}

export default function BookPage() {
  return (
    <Suspense>
      <BookInner />
    </Suspense>
  );
}
