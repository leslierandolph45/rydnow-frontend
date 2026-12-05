"use client";

import { ArrowDown, ArrowUp, Calendar, ChevronRight, CreditCard, Minus, Plus, Smartphone, Tag, Users, Wallet as WalletIcon, Banknote, Clock, Route, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Map } from "@/components/Map";
import { PlaceField } from "@/components/PlacePicker";
import { useConfig, useLocation, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, Field, Input, Notice, Segmented, ServiceIcon, Skeleton, Textarea, TopBar } from "@/components/ui";
import { api, ApiError, DEMO_MODE, errorMessage } from "@/lib/api";
import { clearedLocationError, dropoffChoiceError, pickupChoiceError, stopChoiceError } from "@/lib/place";
import { appUrl, money, NETWORK_LABEL, normalisePhone, service } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Point, Quote, QuoteRequest, ServiceKey, StopInput } from "@/lib/types";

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
  // okada
  const [forOther, setForOther] = useState(false);
  const [otherName, setOtherName] = useState("");
  const [otherPhone, setOtherPhone] = useState("");
  // parcel
  const [size, setSize] = useState("small");
  const [what, setWhat] = useState("");
  const [recName, setRecName] = useState("");
  const [recPhone, setRecPhone] = useState("");
  // waste
  const [priceCode, setPriceCode] = useState("");
  const [bins, setBins] = useState(1);
  // all
  const [notes, setNotes] = useState("");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const [promo, setPromo] = useState((sp.get("promo") || "").toUpperCase());
  const [promoInput, setPromoInput] = useState("");
  const [promoOpen, setPromoOpen] = useState(false);
  // multi-stop (okada + parcel)
  const [stops, setStops] = useState<StopRow[]>([]);
  const stopSeq = useRef(1);
  const [live, setLive] = useState<{ total: string; stopFee: string; stopCount: number; discount: string; promoUsed: string } | null>(null);
  const [liveErr, setLiveErr] = useState<string | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const liveReq = useRef(0);
  // quote/confirm
  const [quote, setQuote] = useState<Quote | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(0);
  const [quoting, setQuoting] = useState(false);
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

  const wasteItems = useMemo(() => (config?.waste_price_items ?? []).filter((w) => w.kind !== "subscription"), [config]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first admin price item by default
    if (svc === "waste-bin" && !priceCode && wasteItems[0]) setPriceCode(wasteItems[0].code);
  }, [svc, priceCode, wasteItems]);
  const wasteItem = wasteItems.find((w) => w.code === priceCode);
  const svcCfg = config?.services.find((s) => s.key === svc);
  const maxStops = svc === "waste-bin" ? 0 : (svcCfg?.fare?.max_stops ?? 0);
  const perStopFee = svcCfg?.fare?.per_stop_fee ?? "0";
  const activeStops = maxStops > 0 ? stops : NO_STOPS;

  // A promo saved on the Promotions screen is applied to the next booking automatically.
  const promos = useQuery(() => api.promos.list(), []);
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

  // countdown on the held price
  useEffect(() => {
    if (!expiresAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  const left = expiresAt ? Math.max(0, Math.round((expiresAt - now) / 1000)) : 0;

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
      if (noContact >= 0) return `Add who receives the parcel at stop ${noContact + 1} (name and Ghana phone number).`;
    }
    if (svc === "okada" && forOther && (!otherName.trim() || !normalisePhone(otherPhone))) return "Add the rider's passenger name and a Ghana phone number.";
    if (svc === "parcel" && (!recName.trim() || !normalisePhone(recPhone))) return "Add who receives the parcel and their phone number.";
    if (svc === "waste-bin" && !priceCode) return "Choose what we're collecting.";
    if (when === "later") {
      if (!at) return "Pick a date and time.";
      if (new Date(at).getTime() < Date.now() + 10 * 60000) return "Schedule at least 10 minutes from now.";
    }
    return null;
  }

  const getQuote = useCallback(
    async (promoCode = promo) => {
      const v = validate();
      if (v) {
        setErr(v);
        return null;
      }
      setErr(null);
      setQuoting(true);
      const details: Record<string, unknown> = {};
      if (svc === "parcel") Object.assign(details, { size, item_description: what.trim() });
      if (svc === "waste-bin") Object.assign(details, { price_code: priceCode, bin_count: bins });
      const body: QuoteRequest = {
        service_type: svc,
        pickup: pickup!,
        ...(svc !== "waste-bin" ? { destination: dropoff! } : {}),
        ...(activeStops.length ? { stops: stopsBody(activeStops) } : {}),
        scheduled_for: when === "later" && at ? new Date(at).toISOString() : null,
        promo_code: promoCode || undefined,
        details,
      };
      try {
        const q = await api.quote(body);
        setQuote(q);
        setNow(Date.now());
        setExpiresAt(Date.now() + q.expires_in_seconds * 1000);
        setStep("confirm");
        return q;
      } catch (e) {
        setErr(errorMessage(e));
        return null;
      } finally {
        setQuoting(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [svc, pickup, dropoff, activeStops, forOther, otherName, otherPhone, size, what, recName, recPhone, priceCode, bins, when, at, promo],
  );

  // Live fare on the plan screen: re-quotes (debounced) whenever the route or stops change.
  const liveKey = JSON.stringify([svc, pickup?.lat, pickup?.lng, dropoff?.lat, dropoff?.lng, activeStops.map((x) => [x.point?.lat, x.point?.lng]), priceCode, bins, when, at, promo]);
  useEffect(() => {
    if (step !== "plan") return;
    const ready = pickup?.lat != null && (svc === "waste-bin" ? !!priceCode : dropoff?.lat != null) && activeStops.every((x) => x.point?.lat != null) && !(when === "later" && !at);
    if (!ready) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the estimate until the route is complete
      setLive(null);
      setLiveErr(null);
      return;
    }
    const n = ++liveReq.current;
    const id = setTimeout(async () => {
      setLiveBusy(true);
      try {
        const details: Record<string, unknown> = svc === "parcel" ? { size } : svc === "waste-bin" ? { price_code: priceCode, bin_count: bins } : {};
        const q = await api.quote({
          service_type: svc,
          pickup: pickup!,
          ...(svc !== "waste-bin" ? { destination: dropoff! } : {}),
          ...(activeStops.length ? { stops: stopsBody(activeStops) } : {}),
          scheduled_for: when === "later" && at ? new Date(at).toISOString() : null,
          promo_code: promo || undefined,
          details,
        });
        if (n !== liveReq.current) return;
        setLive({ total: q.total_fare, stopFee: q.stop_fee ?? "0", stopCount: q.stop_count ?? 0, discount: q.discount_amount, promoUsed: q.promo_code });
        setLiveErr(null);
      } catch (e) {
        if (n !== liveReq.current) return;
        setLive(null);
        setLiveErr(errorMessage(e));
      } finally {
        if (n === liveReq.current) setLiveBusy(false);
      }
    }, 600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey, step]);

  async function applyPromo(raw: string) {
    const code = raw.trim().toUpperCase();
    const q = await getQuote(code);
    if (!q) return;
    if (code && !q.promo_code) {
      toast("error", `“${code}” can't be used on this booking.`);
      setPromo("");
    } else {
      setPromo(code);
      setPromoInput("");
      setPromoOpen(false);
      if (code) toast("success", `Promo ${code} applied — you save ${money(q.discount_amount)}`);
    }
  }
  const offerCount = promos.data?.results.length ?? 0;

  const walletBalance = Number(wallet.data?.balance ?? 0) + Number(wallet.data?.bonus_credit ?? 0);
  const total = quote ? Number(quote.total_fare) : 0;
  const totalDue = pay === "card" && quote ? quote.fare_breakdown.amount_due_by_card : quote?.total_fare;
  const cardFee = quote ? Number(quote.fare_breakdown.card_fee?.amount ?? 0) : 0;

  async function confirm() {
    if (!quote) return;
    if (left <= 0) {
      toast("info", "That price expired — here is a fresh one.");
      await getQuote();
      return;
    }
    if (pay === "momo" && !normalisePhone(momoPhone)) return setErr("Enter the Mobile Money number to charge.");
    if (pay === "wallet" && walletBalance < total) return setErr("Your wallet doesn't have enough. Top up or choose another way to pay.");
    setErr(null);
    setBooking(true);
    try {
      const b = await api.bookings.create({
        quote_token: quote.quote_token,
        payment_method: pay,
        notes: notes.trim(),
        pickup_landmark: pickup?.landmark ?? "",
        pickup_directions: pickup?.directions ?? "",
        ...(svc === "okada" && forOther ? { passenger_name: otherName.trim(), passenger_phone: normalisePhone(otherPhone) } : {}),
        ...(svc === "parcel" ? { recipient_name: recName.trim(), recipient_phone: normalisePhone(recPhone) } : {}),
        ...(pay === "card" && typeof cardId === "number" ? { saved_card_id: cardId } : {}),
      });
      if (pay === "momo" || pay === "card") {
        try {
          const intent = await api.bookings.pay(b.id, pay === "momo" ? { method: "momo", network, phone: normalisePhone(momoPhone)! } : { method: "card", ...(typeof cardId === "number" ? { saved_card_id: cardId } : {}), callback_url: appUrl(`/payments/callback?booking=${b.id}`) });
          const url = intent.authorization_url || intent.next_action?.authorization_url;
          if (pay === "card" && url && !DEMO_MODE) {
            window.location.assign(url);
            return;
          }
          toast("info", intent.display_text || intent.next_action?.display_text || (pay === "momo" ? "Approve the payment prompt on your phone." : "Payment started."));
        } catch (e) {
          toast("error", `Booking made, but payment didn't start: ${errorMessage(e)} You can pay from the trip screen.`);
        }
      }
      router.replace(`/trips/${b.id}`);
    } catch (e) {
      if (e instanceof ApiError && (e.code === "quote_expired" || e.code === "tampered_quote")) {
        toast("info", errorMessage(e));
        await getQuote();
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

  if (step === "confirm" && quote) {
    const placeholder = !!quote.pricing_source?.is_placeholder;
    return (
      <div className="pb-40">
        <TopBar title="Confirm your booking" back={false} action={<Button variant="ghost" size="sm" onClick={() => setStep("plan")}>Edit</Button>} />
        <Card className="overflow-hidden p-0">
          <Map height={190} pickup={quote.pickup} dropoff={quote.destination} stops={quote.stops ?? []} />
          <div className="space-y-1 p-4">
            <div className="flex items-start gap-3">
              <ServiceIcon value={svc} size={44} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{meta.label}</p>
                <p className="truncate text-sm text-muted">{quote.pickup.address}{quote.destination ? ` → ${quote.destination.address}` : ""}</p>
                {!!quote.stops?.length && (
                  <ol className="mt-1 space-y-0.5 text-sm" aria-label="Stops">
                    {quote.stops.map((st, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-brand-900 text-[10px] font-extrabold text-brand-900">{i + 1}</span>
                        <span className="truncate">{st.address}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <p className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                  {svc !== "waste-bin" && (
                    <span className="flex items-center gap-1">
                      <Route className="h-3.5 w-3.5" /> {Number(quote.estimated_distance_km).toFixed(1)} km
                    </span>
                  )}
                  {quote.estimated_duration_minutes ? (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> about {quote.estimated_duration_minutes} min
                    </span>
                  ) : null}
                  {quote.scheduled_for && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" /> {new Date(quote.scheduled_for).toLocaleString("en-GB", { timeZone: "Africa/Accra", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card className="mt-3 space-y-2" aria-label="Price">
          {quote.fare_breakdown.lines.map((l) => (
            <div key={l.key} className="flex justify-between text-[15px]">
              <span className="text-muted">{l.label}</span>
              <span className={l.amount.startsWith("-") ? "font-semibold text-emerald-700" : "font-semibold"}>{money(l.amount)}</span>
            </div>
          ))}
          {pay === "card" && cardFee > 0 && (
            <div className="flex justify-between text-[15px]">
              <span className="text-muted">{t("book.cardFee")}</span>
              <span className="font-semibold">{money(cardFee)}</span>
            </div>
          )}
          <div className="flex items-end justify-between border-t border-line pt-2">
            <span className="font-bold">{pay === "card" && cardFee > 0 ? t("book.totalByCard") : t("book.total")}</span>
            <span className="text-2xl font-extrabold text-brand-900" data-testid="quote-total">{money(totalDue)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className={left < 60 ? "font-semibold text-red-600" : ""}>{left > 0 ? `Price held for ${fmtLeft(left)}` : "Price expired — confirming fetches a new one"}</span>
            {placeholder && <Badge tone="gold">Sample price set by admin</Badge>}
          </div>
        </Card>

        {/* promo */}
        <PromoBox
          className="mt-3"
          applied={quote.promo_code}
          saving={quote.discount_amount}
          requested={promo}
          offers={offerCount}
          open={promoOpen}
          setOpen={setPromoOpen}
          input={promoInput}
          setInput={setPromoInput}
          busy={quoting}
          onApply={(c) => void applyPromo(c)}
          onRemove={() => void applyPromo("")}
        />

        {/* pay with */}
        <section className="mt-4" aria-label={t("book.payWith")}>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{t("book.payWith")}</h2>
          <div className="space-y-2" role="radiogroup">
            {(
              [
                { key: "cash", icon: Banknote, title: "Cash", sub: "Pay the rider at the end" },
                { key: "momo", icon: Smartphone, title: "Mobile Money", sub: "MTN, Telecel or AirtelTigo" },
                { key: "card", icon: CreditCard, title: "Visa or Mastercard", sub: cardFee > 0 ? `Card fee ${money(cardFee)} shown separately` : "No extra card fee right now" },
                { key: "wallet", icon: WalletIcon, title: "Rydnow wallet", sub: wallet.data ? `Balance ${money(walletBalance)}` : "Loading balance…" },
              ] as const
            )
              .filter((m) => !config || config.payment_methods.includes(m.key))
              .map((m) => {
                const on = pay === m.key;
                const short = m.key === "wallet" && wallet.data && walletBalance < total;
                return (
                  <div key={m.key} className={`rounded-2xl bg-white ring-1 transition ${on ? "ring-2 ring-brand-600" : "ring-line"}`}>
                    <button type="button" role="radio" aria-checked={on} onClick={() => setPay(m.key)} className="flex min-h-16 w-full items-center gap-3 px-4 text-left">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${on ? "bg-brand-700 text-white" : "bg-brand-50 text-brand-700"}`}>
                        <m.icon className="h-5 w-5" />
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold">{m.title}</span>
                        <span className={`block text-xs ${short ? "text-red-600" : "text-muted"}`}>{short ? `Not enough — balance ${money(walletBalance)}` : m.sub}</span>
                      </span>
                      <span className={`h-5 w-5 rounded-full border-2 ${on ? "border-[6px] border-brand-700" : "border-slate-300"}`} />
                    </button>
                    {on && m.key === "momo" && (
                      <div className="space-y-3 px-4 pb-4">
                        <div className="grid grid-cols-3 gap-2">
                          {(config?.momo_networks ?? [{ key: "mtn", label: "MTN" }, { key: "telecel", label: "Telecel" }, { key: "airteltigo", label: "AirtelTigo" }]).map((n) => (
                            <button key={n.key} type="button" onClick={() => setNetwork(n.key)} aria-pressed={network === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${network === n.key ? "bg-gold-400 text-brand-900 ring-gold-500" : "bg-surface ring-line"}`}>
                              {NETWORK_LABEL[n.key]?.split(" ")[0] ?? n.label}
                            </button>
                          ))}
                        </div>
                        <Input type="tel" inputMode="tel" placeholder="MoMo number, e.g. 024 123 4567" value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} aria-label="Mobile Money number" />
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
                          <Plus className="h-4 w-4" /> Pay with a new card (secure Paystack page)
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </section>

        {err && <Notice tone="red" className="mt-3">{err}</Notice>}

        <div className="pb-safe fixed inset-x-0 bottom-16 z-[950] border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-64">
          <div className="mx-auto max-w-lg lg:max-w-3xl">
            <Button variant="gold" size="lg" block onClick={() => void confirm()} loading={booking} data-testid="confirm-booking">
              {t("book.confirm")} · {money(totalDue)}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-40">
      <TopBar title={svc === "waste-bin" ? "Book a waste pickup" : svc === "parcel" ? "Send a parcel" : "Book an okada"} back="/home" />
      <Segmented
        label="Service"
        value={svc}
        onChange={(v) => (setSvc(v), setErr(null))}
        options={(config?.services ?? []).filter((s) => s.bookable).map((s) => ({ value: s.key, label: service(s.key).short }))}
      />
      {svcCfg && !svcCfg.bookable && <Notice tone="gold" className="mt-3">{meta.label} is paused right now. Please try again later.</Notice>}

      <div className="mt-4 overflow-hidden rounded-3xl ring-1 ring-line">
        <Map height={180} pickup={pickup} dropoff={svc === "waste-bin" ? null : dropoff} me={pos} stops={activeStops.flatMap((x) => (x.point && x.point.lat != null ? [x.point] : []))} />
      </div>

      <div className="mt-3 space-y-2">
        <PlaceField kind="pickup" label={svc === "waste-bin" ? "Collect from" : t("book.pickup")} value={pickup} onPick={(p) => { setPickup(p); setErr((e) => clearedLocationError(e, { kind: "pickup", point: p })); }} placeholder={t("home.whereFrom")} />
        {activeStops.map((st, i) => (
          <div key={st.key} className="rounded-2xl bg-surface p-2 ring-1 ring-line" data-testid={`stop-row-${i + 1}`}>
            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <PlaceField kind="stop" label={`Stop ${i + 1}`} value={st.point} onPick={(p) => { updateStop(st.key, { point: p }); setErr((e) => clearedLocationError(e, { kind: "stop", point: p, stopIndex: i })); }} tone="stop" placeholder="Where should the rider stop?" />
              </div>
              <div className="flex flex-col">
                <button type="button" aria-label={`Move stop ${i + 1} up`} disabled={i === 0} onClick={() => moveStop(i, -1)} className="flex h-9 w-10 items-center justify-center rounded-lg text-brand-800 hover:bg-white disabled:opacity-30">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label={`Move stop ${i + 1} down`} disabled={i === activeStops.length - 1} onClick={() => moveStop(i, 1)} className="flex h-9 w-10 items-center justify-center rounded-lg text-brand-800 hover:bg-white disabled:opacity-30">
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
              <button type="button" aria-label={`Remove stop ${i + 1}`} onClick={() => removeStop(st.key)} className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-white hover:text-red-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            {svc === "parcel" && (
              <div className="mt-2 grid grid-cols-2 gap-2 px-1 pb-1">
                <Input aria-label={`Stop ${i + 1} receiver name`} placeholder="Receiver name" value={st.contact_name} onChange={(e) => updateStop(st.key, { contact_name: e.target.value })} />
                <Input aria-label={`Stop ${i + 1} receiver phone`} type="tel" inputMode="tel" placeholder="Phone" value={st.contact_phone} onChange={(e) => updateStop(st.key, { contact_phone: e.target.value })} />
                <Input className="col-span-2" aria-label={`Stop ${i + 1} what to hand over`} placeholder="What to drop here (optional)" value={st.note} onChange={(e) => updateStop(st.key, { note: e.target.value })} />
              </div>
            )}
          </div>
        ))}
        {svc !== "waste-bin" && <PlaceField kind="dropoff" label={t("book.dropoff")} value={dropoff} onPick={(p) => { setDropoff(p); setErr((e) => clearedLocationError(e, { kind: "dropoff", point: p })); }} tone="gold" placeholder={t("home.whereTo")} />}
        {maxStops > 0 && activeStops.length < maxStops && (
          <button type="button" onClick={addStop} data-testid="add-stop" className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-left font-semibold text-brand-700 hover:bg-brand-50">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 ring-1 ring-brand-200">
              <Plus className="h-4 w-4" />
            </span>
            <span className="flex-1">Add stop</span>
            <span className="text-xs font-medium text-muted">
              {Number(perStopFee) > 0 ? `+${money(perStopFee)} each` : "Free"} · up to {maxStops}
            </span>
          </button>
        )}
        {maxStops > 0 && activeStops.length >= maxStops && <p className="px-1 text-xs text-muted">That&apos;s the most stops for one booking ({maxStops}).</p>}
        {svc === "parcel" && activeStops.length > 0 && <p className="px-1 text-xs text-muted">Each stop gets its own delivery PIN. Share it with that stop&apos;s receiver.</p>}
      </div>

      <PromoBox
        className="mt-3"
        applied={live?.promoUsed ?? (promo || "")}
        saving={live?.promoUsed ? live.discount : null}
        requested={promo}
        offers={offerCount}
        open={promoOpen}
        setOpen={setPromoOpen}
        input={promoInput}
        setInput={setPromoInput}
        busy={liveBusy}
        pending={!live}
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
              <Field label="Passenger name" htmlFor="pn">
                <Input id="pn" value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="Kofi" />
              </Field>
              <Field label="Their phone" htmlFor="pp">
                <Input id="pp" type="tel" inputMode="tel" value={otherPhone} onChange={(e) => setOtherPhone(e.target.value)} placeholder="020 000 0000" />
              </Field>
              <p className="col-span-2 text-xs text-muted">We&apos;ll text them the rider details and trip PIN.</p>
            </div>
          )}
        </Card>
      )}

      {svc === "parcel" && (
        <Card className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold">Parcel size</p>
            <div className="grid grid-cols-3 gap-2">
              {SIZES.map((s) => (
                <button key={s.value} type="button" onClick={() => setSize(s.value)} aria-pressed={size === s.value} className={`rounded-2xl px-2 py-3 text-center ring-1 ${size === s.value ? "bg-gold-50 ring-2 ring-gold-400" : "bg-white ring-line"}`}>
                  <span className="block font-bold">{s.label}</span>
                  <span className="block text-[11px] text-muted">{s.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <Field label="What are you sending? (optional)" htmlFor="what">
            <Input id="what" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Documents, food, phone…" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Receiver's name" htmlFor="rn">
              <Input id="rn" value={recName} onChange={(e) => setRecName(e.target.value)} placeholder="Abena" />
            </Field>
            <Field label="Receiver's phone" htmlFor="rp">
              <Input id="rp" type="tel" inputMode="tel" value={recPhone} onChange={(e) => setRecPhone(e.target.value)} placeholder="024 000 0000" />
            </Field>
          </div>
          <p className="text-xs text-muted">The receiver gives the rider a delivery PIN, so your parcel goes to the right person.</p>
        </Card>
      )}

      {svc === "waste-bin" && (
        <Card className="mt-4 space-y-4">
          <p className="text-sm font-semibold">What should we collect?</p>
          {!config ? (
            <Skeleton className="h-28" />
          ) : wasteItems.length ? (
            <div className="space-y-2" role="radiogroup">
              {wasteItems.map((w) => (
                <button key={w.code} type="button" role="radio" aria-checked={priceCode === w.code} onClick={() => setPriceCode(w.code)} className={`flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left ring-1 ${priceCode === w.code ? "bg-emerald-50 ring-2 ring-emerald-500" : "bg-white ring-line"}`}>
                  <span className="flex-1">
                    <span className="block font-semibold">{w.label}</span>
                    <span className="block text-xs text-muted">{w.unit.replace(/_/g, " ")}</span>
                  </span>
                  <span className="font-bold">{money(w.price)}</span>
                </button>
              ))}
            </div>
          ) : (
            <Notice tone="gold">Waste prices haven&apos;t been set yet. Please check back soon.</Notice>
          )}
          {wasteItem && (wasteItem.kind === "bin" || wasteItem.unit === "per_bin") && (
            <div className="flex items-center justify-between">
              <span className="font-semibold">Number of bins</span>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Fewer bins" onClick={() => setBins((b) => Math.max(1, b - 1))} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface ring-1 ring-line">
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-6 text-center text-lg font-bold tabular-nums" aria-live="polite">{bins}</span>
                <button type="button" aria-label="More bins" onClick={() => setBins((b) => Math.min(20, b + 1))} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface ring-1 ring-line">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
          <a href="/account/recurring" className="flex items-center text-sm font-semibold text-brand-700">
            Want a weekly pickup? Set up a repeat booking <ChevronRight className="h-4 w-4" />
          </a>
        </Card>
      )}

      <Card className="mt-4 space-y-3">
        <Segmented
          label="When"
          value={when}
          onChange={setWhen}
          options={[
            { value: "now", label: "Now" },
            { value: "later", label: t("book.schedule") },
          ]}
        />
        {when === "later" && (
          <Field label="Date and time" htmlFor="at">
            <Input id="at" type="datetime-local" min={minDate} value={at} onChange={(e) => setAt(e.target.value)} />
          </Field>
        )}
        <Field label="Note for the rider (optional)" htmlFor="notes">
          <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Call when you reach the junction" />
        </Field>
      </Card>

      {err && <Notice tone="red" className="mt-3">{err}</Notice>}

      <div className="pb-safe fixed inset-x-0 bottom-16 z-[950] border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-64">
        <div className="mx-auto max-w-lg lg:max-w-3xl">
          {(live || liveBusy || liveErr) && (
            <div className="mb-2 flex items-center justify-between text-sm" aria-live="polite" data-testid="live-fare">
              {liveErr ? (
                <span className="text-red-600">{liveErr}</span>
              ) : (
                <>
                  <span className="text-muted">
                    {live && live.stopCount > 0 ? `Includes ${live.stopCount} stop${live.stopCount > 1 ? "s" : ""} (+${money(live.stopFee)})` : "Estimated fare"}
                    {live && Number(live.discount) > 0 ? ` · promo −${money(live.discount)}` : ""}
                  </span>
                  <span className={`text-lg font-extrabold text-brand-900 ${liveBusy ? "opacity-50" : ""}`}>{live ? money(live.total) : "…"}</span>
                </>
              )}
            </div>
          )}
          <Button size="lg" block onClick={() => void getQuote()} loading={quoting} disabled={!!svcCfg && !svcCfg.bookable} data-testid="see-price">
            {t("book.seePrice")}
          </Button>
        </div>
      </div>
    </div>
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
  const { className = "", applied, saving, requested, offers, open, setOpen, input, setInput, busy, pending, onApply, onRemove } = props;
  const rejected = !!requested && !pending && !applied;
  if (applied) {
    return (
      <Card className={`flex items-center gap-3 ring-2 ring-emerald-200 ${className}`} data-testid="promo-applied">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Tag className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">Promo {applied}</p>
          <p className="text-sm text-emerald-700">{saving && Number(saving) > 0 ? `You save ${money(saving)}` : pending ? "Applied when we price your trip" : "Applied"}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onRemove} loading={busy}>
          Remove
        </Button>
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
          <input autoFocus value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} placeholder="Enter promo code" aria-label="Promo code" className="h-11 min-w-0 flex-1 bg-transparent font-semibold uppercase outline-none placeholder:font-normal placeholder:normal-case" />
          <Button size="sm" type="submit" disabled={!input.trim()} loading={busy} data-testid="apply-promo">
            Apply
          </Button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 w-full items-center gap-3 text-left" data-testid="add-promo">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-50 text-gold-600 ring-1 ring-gold-200">
            <Tag className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block font-bold text-brand-800">Add promo code</span>
            {offers > 0 && <span className="block text-xs text-muted">{offers} offer{offers > 1 ? "s" : ""} available — see Promotions</span>}
          </span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </button>
      )}
      {rejected && <p className="mt-2 text-sm text-red-600">“{requested}” can&apos;t be used on this booking.</p>}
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
