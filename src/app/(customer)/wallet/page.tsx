"use client";

import { CreditCard, Plus, Star, Trash2 } from "lucide-react";
import { TxList } from "@/components/TxList";
import { useState } from "react";
import { useAction, useConfig, useConfirm, useQuery, useToast } from "@/components/providers";
import { Badge, Button, ErrorState, Input, ListSkeleton, Section, Sheet, Skeleton, TopBar } from "@/components/ui";
import { api, DEMO_MODE, errorMessage } from "@/lib/api";
import { appUrl, money, NETWORK_LABEL, normalisePhone } from "@/lib/format";

const PRESETS = ["20", "50", "100", "200"];

export default function WalletPage() {
  const { config } = useConfig();
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const w = useQuery(() => api.wallet.get(), []);
  const tx = useQuery(() => api.wallet.tx(), []);
  const cards = useQuery(() => api.cards.list(), []);
  const [topup, setTopup] = useState(false);
  const [amount, setAmount] = useState("50");
  const [method, setMethod] = useState<"momo" | "card">("momo");
  const [network, setNetwork] = useState("mtn");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);

  async function doTopup() {
    if (!(Number(amount) > 0)) return toast("error", "Enter an amount.");
    if (method === "momo" && !normalisePhone(phone)) return toast("error", "Enter a Ghana Mobile Money number.");
    setSending(true);
    try {
      const i = await api.wallet.deposit(method === "momo" ? { amount, method, network, phone: normalisePhone(phone)! } : { amount, method, callback_url: appUrl("/payments/callback?next=/wallet") });
      const url = i.authorization_url || i.next_action?.authorization_url;
      if (method === "card" && url && !DEMO_MODE) return window.location.assign(url);
      toast("info", i.display_text || "Approve the prompt on your phone. Your balance updates once it's paid.");
      setTopup(false);
      w.reload();
      tx.reload();
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setSending(false);
    }
  }
  async function addCard() {
    const i = await run("add-card", () => api.cards.add(appUrl("/payments/callback?next=/wallet")));
    if (!i) return;
    const url = i.authorization_url || i.next_action?.authorization_url;
    if (url && !DEMO_MODE) window.location.assign(url);
    else {
      toast("success", "Card added (demo)");
      cards.reload();
    }
  }
  async function removeCard(id: number, label: string) {
    const r = await confirm({ title: `Remove ${label}?`, body: "You can add it again any time.", confirmLabel: "Remove", danger: true });
    if (!r.ok) return;
    if ((await run(`rm-${id}`, () => api.cards.remove(id), "Card removed")) !== null) cards.reload();
  }

  return (
    <div>
      <TopBar title="Wallet" back={false} />
      {w.loading ? (
        <Skeleton className="h-44 rounded-3xl" />
      ) : w.error ? (
        <ErrorState message={w.error} onRetry={w.reload} />
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white shadow-lg">
          <svg className="absolute -right-8 -top-8 h-40 w-40 text-gold-400/20" viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="48" fill="currentColor" />
          </svg>
          <p className="text-sm font-medium text-white/75">Rydnow balance</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight" data-testid="wallet-balance">{money(w.data?.balance)}</p>
          {Number(w.data?.bonus_credit) > 0 && <p className="mt-1 text-sm text-gold-300">+ {money(w.data?.bonus_credit)} bonus credit</p>}
          <div className="mt-5 flex gap-2">
            <Button variant="gold" onClick={() => setTopup(true)}>
              <Plus className="h-5 w-5" /> Top up
            </Button>
          </div>
        </div>
      )}

      <Section title="Cards" className="mt-6" action={<Button size="sm" variant="ghost" onClick={() => void addCard()} loading={busy === "add-card"}><Plus className="h-4 w-4" /> Add card</Button>}>
        {cards.loading ? (
          <ListSkeleton rows={2} />
        ) : cards.data?.length ? (
          <ul className="space-y-2">
            {cards.data.map((c) => (
              <li key={c.id} className="card flex items-center gap-3 p-3">
                <span className="flex h-10 w-14 items-center justify-center rounded-lg bg-brand-900 text-[10px] font-extrabold uppercase text-gold-300">{c.brand}</span>
                <div className="flex-1">
                  <p className="font-semibold">•••• {c.last4}</p>
                  <p className="text-xs text-muted">
                    Expires {c.exp_month}/{c.exp_year} {c.bank ? `· ${c.bank}` : ""}
                  </p>
                </div>
                {c.is_default ? (
                  <Badge tone="blue">Default</Badge>
                ) : (
                  <button aria-label="Make default" onClick={() => void run(`def-${c.id}`, () => api.cards.setDefault(c.id), "Default card updated").then(() => cards.reload())} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-brand-50">
                    <Star className="h-5 w-5" />
                  </button>
                )}
                <button aria-label={`Remove card ending ${c.last4}`} onClick={() => void removeCard(c.id, `card ending ${c.last4}`)} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-5 w-5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card flex items-center gap-3 p-4 text-sm text-muted">
            <CreditCard className="h-6 w-6 text-brand-600" />
            Save a Visa or Mastercard for one-tap payments.{Number(config?.card_save_charge_amount) > 0 ? ` We charge ${money(config?.card_save_charge_amount)} to check it and add it to your wallet.` : ""}
          </div>
        )}
      </Section>

      <Section title="Activity" className="mt-6">
        {tx.loading ? <ListSkeleton rows={4} /> : tx.error ? <ErrorState message={tx.error} onRetry={tx.reload} /> : <TxList items={tx.data?.results ?? []} />}
      </Section>

      <Sheet open={topup} onClose={() => setTopup(false)} title="Top up wallet" footer={<Button block size="lg" variant="gold" loading={sending} onClick={() => void doTopup()}>Top up {money(amount)}</Button>}>
        <div className="space-y-4 pb-2">
          <div className="grid grid-cols-4 gap-2">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setAmount(p)} aria-pressed={amount === p} className={`h-12 rounded-xl font-bold ring-1 ${amount === p ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-line"}`}>
                {p}
              </button>
            ))}
          </div>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Amount in cedis" />
          <div className="grid grid-cols-2 gap-2">
            {(["momo", "card"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m} className={`h-12 rounded-xl font-semibold ring-1 ${method === m ? "bg-gold-400 text-brand-900 ring-gold-500" : "bg-white ring-line"}`}>
                {m === "momo" ? "Mobile Money" : "Card"}
              </button>
            ))}
          </div>
          {method === "momo" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(config?.momo_networks ?? []).map((n) => (
                  <button key={n.key} type="button" onClick={() => setNetwork(n.key)} aria-pressed={network === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${network === n.key ? "bg-brand-50 ring-brand-400" : "bg-surface ring-line"}`}>
                    {NETWORK_LABEL[n.key]?.split(" ")[0] ?? n.label}
                  </button>
                ))}
              </div>
              <Input type="tel" inputMode="tel" placeholder="MoMo number" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Mobile Money number" />
            </>
          )}
          {method === "card" && Number(config?.card_fee.pct) + Number(config?.card_fee.fixed) > 0 && config?.card_fee.bearer === "customer" && <p className="text-xs text-muted">A card processing fee is shown on the secure payment page before you pay.</p>}
        </div>
      </Sheet>
    </div>
  );
}
