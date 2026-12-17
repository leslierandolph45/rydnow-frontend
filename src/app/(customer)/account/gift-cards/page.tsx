"use client";

import { Check, Copy, Gift, MessageSquare, Share2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useAction, useConfig, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, Empty, ErrorState, Input, ListSkeleton, Notice, Section, Sheet, Skeleton, TopBar } from "@/components/ui";
import { api, DEMO_MODE, errorMessage } from "@/lib/api";
import { appUrl, dateTime, money, NETWORK_LABEL, normalisePhone } from "@/lib/format";
import type { GiftPurchase } from "@/lib/types";

import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
import { tr } from "@/lib/translate";
const LEDGER_LABEL: Record<string, string> = {
  redeem: "Gift card redeemed",
  hold: "Reserved for a trip",
  release: "Returned to gift balance",
  spend: "Used on a trip",
  refund: "Returned after a refund",
  expire: "Expired",
  purchase_refund: "Purchase refunded",
};

function shareText(p: GiftPurchase) {
  const to = p.recipient_name ? tr("{recipient_name}, here's", { recipient_name: p.recipient_name }) : "Here's";
  const msg = p.message ? ` "${p.message}"` : "";
  return tr("{to} a {money} Rydnow gift card!{msg} Redeem code {code} in the Rydnow app: Account > Gift cards > Redeem. {appUrl}", { to: to, money: money(p.amount), msg: msg, code: p.code, appUrl: appUrl("/account/gift-cards") });
}

function cardLabel(p: GiftPurchase) {
  if (p.status === "pending") return tr("Waiting for payment");
  if (p.status !== "issued") return p.status === "failed" ? tr("Payment failed") : p.status === "refunded" ? "Refunded" : p.status;
  switch (p.card_status) {
    case "active":
      return tr("Active · ready to share");
    case "redeemed":
      return "Redeemed";
    case "expired":
      return "Expired";
    case "voided":
    case "refunded":
      return "Cancelled";
    default:
      return (p.card_status || "issued").replace(/_/g, " ");
  }
}

function CodeCard({ p }: { p: GiftPurchase }) {
  const { t } = useT();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const usable = p.status === "issued" && p.card_status === "active" && !!p.code;
  const text = shareText(p);
  async function copy() {
    try {
      await navigator.clipboard.writeText(p.code || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("error", t("Couldn't copy. Select the code and copy it."));
    }
  }
  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: t("Rydnow gift card"), text });
        return;
      } catch {
        /* fall through to WhatsApp */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }
  return (
    <li className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-extrabold text-brand-900">{money(p.amount)}</p>
          <p className="text-xs text-muted">
            {p.recipient_name ? t("For {recipient_name} · ", { recipient_name: p.recipient_name }) : ""}
            {p.issued_at ? dateTime(p.issued_at) : p.created_at ? dateTime(p.created_at) : ""}
          </p>
        </div>
        <Badge tone={p.status === "issued" ? (p.card_status === "active" ? "green" : p.card_status === "redeemed" ? "blue" : "red") : p.status === "pending" ? "gold" : "red"}>
          {t(cardLabel(p))}
        </Badge>
      </div>
      {p.status === "issued" && p.code && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2">
          <code className="flex-1 select-all font-mono text-lg font-bold tracking-wider text-brand-900" data-testid="gift-code">{p.code}</code>
          <button type="button" onClick={() => void copy()} aria-label={t("Copy code")} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white">
            {copied ? <Check className="h-5 w-5 text-emerald-600" /> : <Copy className="h-5 w-5 text-brand-700" />}
          </button>
        </div>
      )}
      {p.message && <p className="mt-2 text-sm italic text-muted">“{t(p.message)}”</p>}
      {usable && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={() => void share()}>
            <Share2 className="h-4 w-4" />{" "}{t("Share")}</Button>
          <a href={`sms:?&body=${encodeURIComponent(text)}`} className="inline-flex h-9 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:bg-brand-50">
            <MessageSquare className="h-4 w-4" />{" "}{t("SMS")}</a>
        </div>
      )}
      {p.status === "issued" && p.card_status === "redeemed" && p.redeemed_at && <p className="mt-2 text-xs text-muted">{t("Redeemed {dateTime}", { dateTime: dateTime(p.redeemed_at) })}</p>}
      {p.expires_at && p.status === "issued" && p.card_status !== "redeemed" && <p className="mt-2 text-xs text-muted">{p.card_status === "expired" ? t("Expired") : t("Valid until")} {dateTime(p.expires_at)}</p>}
    </li>
  );
}

function GiftCardsInner() {
  const { t } = useT();
  const sp = useSearchParams();
  const toast = useToast();
  const { config } = useConfig();
  const { busy, run } = useAction();
  const summary = useQuery(() => api.gifts.summary(), []);
  const purchases = useQuery(() => api.gifts.purchases(), []);
  const ledger = useQuery(() => api.gifts.ledger(), []);

  const [code, setCode] = useState("");
  const [redeemErr, setRedeemErr] = useState("");
  const [buy, setBuy] = useState(false);
  const [amount, setAmount] = useState("50");
  const [recipient, setRecipient] = useState("");
  const [message, setMessage] = useState("");
  const [method, setMethod] = useState<"momo" | "card">("momo");
  const [network, setNetwork] = useState("mtn");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);

  function reloadAll() {
    summary.reload();
    purchases.reload();
    ledger.reload();
  }

  // Returning from card checkout: find the newest pending purchase and check it.
  useEffect(() => {
    if (sp.get("purchase") && purchases.data) {
      const p = purchases.data.find((x) => x.status === "pending");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (p) setPendingId(p.id);
    }
  }, [sp, purchases.data]);

  useEffect(() => {
    if (!pendingId) return;
    let tries = 0;
    let stop = false;
    const tick = async () => {
      try {
        const r = await api.gifts.purchase(pendingId);
        if (stop) return;
        if (r.purchase.status === "issued") {
          toast("success", t("Your {money} gift card is ready.", { money: money(r.purchase.amount) }));
          setPendingId(null);
          reloadAll();
          return;
        }
        if (r.purchase.status === "failed") {
          toast("error", t("The payment didn't go through. No gift card was issued."));
          setPendingId(null);
          reloadAll();
          return;
        }
      } catch {
        /* keep polling */
      }
      if (++tries < 40 && !stop) setTimeout(tick, 3000);
      else if (!stop) setPendingId(null);
    };
    void tick();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingId]);

  const redeeming = useRef(false);
  async function redeem() {
    if (redeeming.current) return; // ignore double taps while a redeem is in flight
    setRedeemErr("");
    const c = code.trim();
    if (c.length < 4) return setRedeemErr("Enter your gift card code.");
    redeeming.current = true;
    try {
      const r = await run("redeem", () => api.gifts.redeem(c));
      if (r) {
        toast("success", r.already_redeemed_by_you ? t("You already redeemed this gift card. Your gift balance is {money}.", { money: money(r.gift_balance) }) : t("{money} added to your gift balance.", { money: money(r.amount) }));
        setCode("");
        reloadAll();
      }
    } finally {
      redeeming.current = false;
    }
  }

  const presets = summary.data?.purchase.presets ?? ["20.00", "50.00", "100.00", "200.00"];
  const min = Number(summary.data?.purchase.min ?? 10);
  const max = Number(summary.data?.purchase.max ?? 1000);

  async function doBuy() {
    const amt = Number(amount);
    if (!(amt >= min && amt <= max)) return toast("error", t("Choose an amount between {money} and {money2}.", { money: money(min), money2: money(max) }));
    if (method === "momo" && !normalisePhone(phone)) return toast("error", t("Enter a Ghana Mobile Money number."));
    setSending(true);
    try {
      const r = await api.gifts.buy({
        amount: amt.toFixed(2),
        method,
        recipient_name: recipient.trim(),
        message: message.trim(),
        ...(method === "momo" ? { network, phone: normalisePhone(phone)! } : { callback_url: appUrl("/payments/callback?next=/account/gift-cards%3Fpurchase%3D1") }),
      });
      const url = r.payment.authorization_url || r.payment.next_action?.authorization_url;
      if (method === "card" && url && !DEMO_MODE) return window.location.assign(url);
      setBuy(false);
      if (r.purchase.status === "issued") toast("success", t("Your gift card is ready."));
      else {
        toast("info", r.payment.display_text || t("Approve the prompt on your phone. Your gift card appears once it's paid."));
        setPendingId(r.purchase.id);
      }
      reloadAll();
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const s = summary.data;
  return (
    <div>
      <TopBar title={t("Gift cards")} />
      {summary.loading ? (
        <Skeleton className="h-40 rounded-3xl" />
      ) : summary.error ? (
        <ErrorState message={t(summary.error)} onRetry={summary.reload} />
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white shadow-lg">
          <Gift className="absolute -right-4 -top-4 h-32 w-32 text-gold-400/20" aria-hidden />
          <p className="text-sm font-medium text-white/75">{t("Gift balance")}</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight" data-testid="gift-balance">{money(s?.gift_balance)}</p>
          {Number(s?.gift_held) > 0 && <p className="mt-1 text-sm text-gold-300">{t("{money} reserved for a trip", { money: money(s?.gift_held) })}</p>}
          <p className="mt-2 text-xs text-white/70">{t("Pays for trips only. Not withdrawable or transferable.")}</p>
          <div className="mt-4">
            <Button variant="gold" onClick={() => setBuy(true)}>
              <Gift className="h-5 w-5" />{" "}{t("Buy a gift card")}</Button>
          </div>
        </div>
      )}

      {s?.lots?.some((l) => l.expires_at || l.min_trip_fare) && (
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {s.lots.map((l, i) => (
            <li key={i}>
              {money(l.amount)}
              {l.expires_at ? t(" · expires {dateTime}", { dateTime: dateTime(l.expires_at) }) : ""}
              {l.min_trip_fare ? t(" · trips from {money}", { money: money(l.min_trip_fare) }) : ""}
            </li>
          ))}
        </ul>
      )}

      <Section title={t("Redeem a gift card")} className="mt-6">
        <Card className="space-y-3">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t("RYD-XXXX-XXXX")}
            autoCapitalize="characters"
            autoComplete="off"
            aria-label={t("Gift card code")}
            className="font-mono tracking-wider"
          />
          {redeemErr && <p className="text-sm text-red-600">{t(redeemErr)}</p>}
          <Button block loading={busy === "redeem"} onClick={() => void redeem()}>{t("Redeem")}</Button>
          <p className="text-xs text-muted">{t("The value goes to your gift balance and is used first when you book with “Use gift balance”.")}</p>
        </Card>
      </Section>

      {pendingId && <Notice tone="gold" className="mt-4">{t("Checking your payment… your gift card appears here once it's confirmed.")}</Notice>}

      <Section title={t("My gift cards")} className="mt-6">
        {purchases.loading ? (
          <ListSkeleton rows={2} />
        ) : purchases.error ? (
          <ErrorState message={t(purchases.error)} onRetry={purchases.reload} />
        ) : purchases.data?.length ? (
          <ul className="space-y-3">
            {purchases.data.map((p) => (
              <CodeCard key={p.id} p={p} />
            ))}
          </ul>
        ) : (
          <Empty icon={<Gift className="h-8 w-8" />} title={t("No gift cards bought yet")} body={t("Buy one for a friend or family member. They redeem it in their Rydnow app.")} />
        )}
      </Section>

      <Section title={t("Gift balance activity")} className="mt-6">
        {ledger.loading ? (
          <ListSkeleton rows={3} />
        ) : ledger.data?.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            {ledger.data.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <div className="flex-1">
                  <p className="font-semibold">{t(LEDGER_LABEL[r.type]) ?? t(r.type)}</p>
                  <p className="text-xs text-muted">{dateTime(r.created_at)}{r.reference ? ` · ${r.reference}` : ""}</p>
                </div>
                <div className="text-right">
                  {Number(r.amount) !== 0 && <p className={`font-bold ${Number(r.amount) > 0 ? "text-emerald-700" : ""}`}>{Number(r.amount) > 0 ? "+" : ""}{money(r.amount)}</p>}
                  <p className="text-xs text-muted">{t("Balance {money}", { money: money(r.balance_after) })}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t("Nothing yet.")}</p>
        )}
      </Section>

      <SupportContact prompt="Problem buying, redeeming or using a gift card? Email us at" subject="Gift card problem" className="mt-6" />

      <Sheet open={buy} onClose={() => setBuy(false)} title={t("Buy a gift card")} footer={<Button block size="lg" variant="gold" loading={sending} onClick={() => void doBuy()}>{t("Pay {money}", { money: money(amount || 0) })}</Button>}>
        <div className="space-y-4 pb-2">
          <div className="grid grid-cols-4 gap-2">
            {presets.map((p) => (
              <button key={p} type="button" onClick={() => setAmount(String(Number(p)))} aria-pressed={Number(amount) === Number(p)} className={`h-12 rounded-xl font-bold ring-1 ${Number(amount) === Number(p) ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-line"}`}>
                {Number(p)}
              </button>
            ))}
          </div>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-label={t("Gift card amount in cedis")} placeholder={`${min} – ${max}`} />
          <Input value={recipient} onChange={(e) => setRecipient(e.target.value.slice(0, 80))} placeholder={t("Recipient name (optional)")} aria-label={t("Recipient name")} />
          <Input value={message} onChange={(e) => setMessage(e.target.value.slice(0, 240))} placeholder={t("Message (optional)")} aria-label={t("Message")} />
          <div className="grid grid-cols-2 gap-2">
            {(["momo", "card"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m} className={`h-12 rounded-xl font-semibold ring-1 ${method === m ? "bg-gold-400 text-brand-900 ring-gold-500" : "bg-white ring-line"}`}>
                {m === "momo" ? t("Mobile Money") : t("Card")}
              </button>
            ))}
          </div>
          {method === "momo" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(config?.momo_networks ?? []).map((n) => (
                  <button key={n.key} type="button" onClick={() => setNetwork(n.key)} aria-pressed={network === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${network === n.key ? "bg-brand-50 ring-brand-400" : "bg-surface ring-line"}`}>
                    {t(NETWORK_LABEL[n.key]?.split(" ")[0]) ?? t(n.label)}
                  </button>
                ))}
              </div>
              <Input type="tel" inputMode="tel" placeholder={t("MoMo number")} value={phone} onChange={(e) => setPhone(e.target.value)} aria-label={t("Mobile Money number")} />
            </>
          )}
          <p className="text-xs text-muted">{t("Your gift card code is created only after the payment is confirmed. Gift cards are valid for 12 months.")}</p>
        </div>
      </Sheet>
    </div>
  );
}

export default function GiftCardsPage() {
  return (
    <Suspense>
      <GiftCardsInner />
    </Suspense>
  );
}
