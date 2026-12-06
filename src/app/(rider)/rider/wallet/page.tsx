"use client";

import { ArrowDownToLine, ArrowUpFromLine, KeyRound, Lock, Smartphone, Zap } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { TxList } from "@/components/TxList";
import { useConfig, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Field, Input, ListSkeleton, Notice, Segmented, Sheet, Skeleton, TopBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dateTime, momoProvider, money, NETWORK_LABEL, normalisePhone, shownNetwork, uuid } from "@/lib/format";
import { isStepDone } from "@/lib/rider-onboarding";
import type { OnboardingStep, RiderWalletSummary } from "@/lib/types";

function PinInput({ value, onChange, label, id }: { value: string; onChange: (v: string) => void; label: string; id: string }) {
  return (
    <Field label={label} htmlFor={id}>
      <Input id={id} type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} className="text-center font-mono text-2xl tracking-[0.5em]" />
    </Field>
  );
}

function depositNote(s: RiderWalletSummary, step?: OnboardingStep) {
  if (step && isStepDone(step)) return null;
  const reason = step?.reason || (Number(s.deposit_shortfall) > 0 ? `Add ${money(s.deposit_shortfall)} to reach the ${money(s.required_deposit)} job deposit.` : !s.job_eligible ? "Top up your wallet before you can receive trips." : "");
  if (!reason) return null;
  return <Notice tone="gold" className="mt-3">{reason} It stays in your wallet — it is not a fee. Cash jobs need at least this amount or the commission on that job, whichever is higher.</Notice>;
}

function WalletInner() {
  const sp = useSearchParams();
  const { config } = useConfig();
  const toast = useToast();
  const w = useQuery(() => api.rider.wallet(), []);
  const tx = useQuery(() => api.rider.walletTx(), []);
  const wd = useQuery(() => api.rider.withdrawals(), []);
  const onboard = useQuery(() => api.rider.onboarding(), []);
  const [tab, setTab] = useState<"activity" | "payouts">("activity");
  const [sheet, setSheet] = useState<null | "deposit" | "withdraw" | "pin" | "account">(null);
  const [busy, setBusy] = useState(false);
  // deposit
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("mtn");
  const [phone, setPhone] = useState("");
  // withdraw
  const [wAmount, setWAmount] = useState("");
  const [pin, setPin] = useState("");
  const idem = useRef(uuid());
  // pin / account
  const [cur, setCur] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPin2, setNewPin2] = useState("");
  const [accName, setAccName] = useState("");
  const [accNum, setAccNum] = useState("");
  const [accNet, setAccNet] = useState("mtn");

  const s = w.data;
  useEffect(() => {
    if (!s) return;
    if (sp.get("deposit")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAmount(Number(s.deposit_shortfall) > 0 ? s.deposit_shortfall : config?.rider.min_job_deposit ?? "50");
      setSheet("deposit");
    } else if (sp.get("setup")) {
      if (s.payout_account_name) setAccName(s.payout_account_name);
      if (s.payout_provider) setAccNet(shownNetwork(s.payout_provider, config?.momo_networks ?? []));
      setSheet(s.pin_set ? "account" : "pin");
    }
  }, [s, sp, config]);

  const reload = () => {
    w.reload();
    tx.reload();
    wd.reload();
    onboard.reload();
  };
  async function go(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast("success", ok);
      setSheet(null);
      reload();
      return true;
    } catch (e) {
      toast("error", errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function deposit() {
    if (!(Number(amount) > 0) || !normalisePhone(phone)) return toast("error", "Enter the amount and your MoMo number.");
    setBusy(true);
    try {
      const i = await api.rider.deposit({ amount, network, phone: normalisePhone(phone)! });
      toast("info", i.display_text || "Approve the MoMo prompt on your phone. This checklist step completes once the top-up is paid.");
      setSheet(null);
      reload();
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function withdraw() {
    if (!(Number(wAmount) > 0) || pin.length !== 6) return toast("error", "Enter the amount and your 6-digit PIN.");
    const ok = await go(() => api.rider.withdraw({ amount: wAmount, pin, idempotency_key: idem.current }), Number(wAmount) <= Number(s?.instant_payout_threshold ?? 0) ? "Payout sent to your MoMo" : "Payout requested — we'll review it shortly");
    if (ok) {
      idem.current = uuid();
      setPin("");
      setWAmount("");
    }
  }
  async function savePin() {
    if (newPin.length !== 6 || newPin !== newPin2) return toast("error", "Enter the same 6-digit PIN twice.");
    await go(() => api.rider.setPin(newPin, s?.pin_set ? cur : undefined), "PIN saved");
    setCur("");
    setNewPin("");
    setNewPin2("");
  }
  async function saveAccount() {
    const num = normalisePhone(accNum);
    if (!accName.trim() || !num || pin.length !== 6) return toast("error", "Fill in the name, MoMo number and your PIN.");
    await go(() => api.rider.setPayoutAccount({ account_name: accName.trim(), account_number: "0" + num.slice(4), provider: momoProvider(accNet), pin }), "Payout account saved");
    setPin("");
  }

  const instant = Number(wAmount) > 0 && Number(wAmount) <= Number(s?.instant_payout_threshold ?? 0);

  return (
    <div>
      <TopBar title={sp.get("deposit") ? "Top up to receive trips" : sp.get("setup") ? "Mobile money payout" : "Wallet"} back={sp.get("deposit") || sp.get("setup") ? "/rider/onboarding" : false} />
      {w.loading ? (
        <Skeleton className="h-52 rounded-3xl" />
      ) : w.error || !s ? (
        <ErrorState message={w.error || ""} onRetry={w.reload} />
      ) : (
        <>
          <div className="rounded-3xl bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white shadow-lg">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-white/75">Balance</p>
                <p className="text-4xl font-extrabold" data-testid="rider-balance">{money(s.balance)}</p>
              </div>
              {s.job_eligible ? <Badge tone="green">Getting jobs</Badge> : <Badge tone="red">Top up needed</Badge>}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-white/70">You can withdraw</p>
                <p className="text-lg font-bold text-gold-300" data-testid="rider-withdrawable">{money(s.withdrawable)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-white/70">Job deposit</p>
                <p className="text-lg font-bold">{money(s.required_deposit)}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button
                variant="gold"
                onClick={() => {
                  setAmount(Number(s.deposit_shortfall) > 0 ? s.deposit_shortfall : "50");
                  setSheet("deposit");
                }}
              >
                <ArrowDownToLine className="h-5 w-5" /> Top up
              </Button>
              <Button variant="secondary" onClick={() => setSheet(!s.pin_set ? "pin" : !s.payout_account ? "account" : "withdraw")} data-testid="cash-out">
                <ArrowUpFromLine className="h-5 w-5" /> Cash out
              </Button>
            </div>
          </div>
          {depositNote(s, onboard.data?.steps.find((st) => st.key === "deposit"))}
          {s.is_frozen && <Notice tone="red" className="mt-3">Your wallet is on hold. Please contact support.</Notice>}

          <Card className="mt-4 divide-y divide-line p-0">
            <button type="button" onClick={() => {
              if (s.payout_account_name) setAccName(s.payout_account_name);
              if (s.payout_provider) setAccNet(shownNetwork(s.payout_provider, config?.momo_networks ?? []));
              setSheet("account");
            }} className="flex min-h-16 w-full items-center gap-3 px-4 text-left">
              <Smartphone className="h-5 w-5 text-brand-700" />
              <span className="flex-1">
                <span className="block font-semibold">Payout account</span>
                <span className="block text-xs text-muted">{s.payout_account ? `${s.payout_account_name || ""} ${s.payout_account}` : "Not set up yet"}</span>
              </span>
              <span className="text-sm font-semibold text-brand-700">{s.payout_account ? "Change" : "Set up"}</span>
            </button>
            <button type="button" onClick={() => setSheet("pin")} className="flex min-h-16 w-full items-center gap-3 px-4 text-left">
              <KeyRound className="h-5 w-5 text-brand-700" />
              <span className="flex-1">
                <span className="block font-semibold">Wallet PIN</span>
                <span className="block text-xs text-muted">{s.pin_set ? "Set — needed for every payout" : "Create a 6-digit PIN to cash out"}</span>
              </span>
              <span className="text-sm font-semibold text-brand-700">{s.pin_set ? "Change" : "Create"}</span>
            </button>
          </Card>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Zap className="h-3.5 w-3.5 text-gold-600" /> Payouts up to {money(s.instant_payout_threshold)} are sent instantly.
            {s.security_cooldown_hours ? ` After a PIN or account change, payouts pause for ${s.security_cooldown_hours} h.` : ""}
          </p>
        </>
      )}

      <div className="mt-6">
        <Segmented label="History" value={tab} onChange={setTab} options={[{ value: "activity", label: "Activity" }, { value: "payouts", label: "Payouts" }]} />
        <div className="mt-3">
          {tab === "activity" ? (
            tx.loading ? <ListSkeleton /> : <TxList items={tx.data?.results ?? []} />
          ) : wd.loading ? (
            <ListSkeleton />
          ) : !wd.data?.results.length ? (
            <p className="rounded-2xl bg-white p-4 text-sm text-muted ring-1 ring-line">No payouts yet.</p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
              {wd.data.results.map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-4 py-3">
                  <ArrowUpFromLine className="h-5 w-5 text-brand-700" />
                  <div className="flex-1">
                    <p className="font-semibold">{money(x.amount)}</p>
                    <p className="text-xs text-muted">
                      {dateTime(x.requested_at)} · to {x.account_number}
                    </p>
                    {x.failure_reason && <p className="text-xs text-red-600">{x.failure_reason}</p>}
                  </div>
                  <Badge tone={x.status === "completed" || x.status === "paid" ? "green" : x.status === "failed" || x.status === "rejected" ? "red" : "gold"}>{x.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Sheet open={sheet === "deposit"} onClose={() => setSheet(null)} title="Top up to receive trips" footer={<Button block size="lg" variant="gold" loading={busy} onClick={() => void deposit()}>Top up {money(amount)}</Button>}>
        <div className="space-y-3 pb-2">
          <Notice tone="gold">Cash jobs need at least {money(s?.required_deposit || onboard.data?.steps.find((st) => st.key === "deposit")?.required_amount || "50")} or the commission on that job, whichever is higher. The money stays yours.</Notice>
          <Field label="Amount (GH₵)" htmlFor="da">
            <Input id="da" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            {(config?.momo_networks ?? []).map((n) => (
              <button key={n.key} type="button" onClick={() => setNetwork(n.key)} aria-pressed={network === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${network === n.key ? "bg-gold-400 ring-gold-500" : "bg-surface ring-line"}`}>
                {NETWORK_LABEL[n.key]?.split(" ")[0] ?? n.label}
              </button>
            ))}
          </div>
          <Field label="MoMo number" htmlFor="dp">
            <Input id="dp" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="024 000 0000" />
          </Field>
        </div>
      </Sheet>

      <Sheet open={sheet === "withdraw"} onClose={() => setSheet(null)} title="Cash out" footer={<Button block size="lg" loading={busy} onClick={() => void withdraw()} data-testid="confirm-withdraw">{instant ? "Send now" : "Request payout"}</Button>}>
        <div className="space-y-3 pb-2">
          <Notice>
            Available: <b>{money(s?.withdrawable)}</b> · to {s?.payout_account}
          </Notice>
          <Field label="Amount (GH₵)" htmlFor="wa" hint={s ? `Min ${money(s.min_withdrawal)} · max ${money(s.max_withdrawal)} per payout` : undefined}>
            <Input id="wa" inputMode="decimal" value={wAmount} onChange={(e) => setWAmount(e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <button type="button" className="text-sm font-semibold text-brand-700" onClick={() => setWAmount(s?.withdrawable ?? "")}>
            Use full amount
          </button>
          <PinInput id="wp" label="Wallet PIN" value={pin} onChange={setPin} />
          {Number(wAmount) > 0 && <p className="flex items-center gap-1 text-sm text-muted">{instant ? <><Zap className="h-4 w-4 text-gold-600" /> Arrives in minutes</> : <><Lock className="h-4 w-4" /> Larger payouts are checked by our team first</>}</p>}
        </div>
      </Sheet>

      <Sheet open={sheet === "pin"} onClose={() => setSheet(null)} title={s?.pin_set ? "Change wallet PIN" : "Create wallet PIN"} footer={<Button block size="lg" loading={busy} onClick={() => void savePin()}>Save PIN</Button>}>
        <div className="space-y-3 pb-2">
          <p className="text-sm text-muted">6 digits. Avoid easy ones like 123456 or your birthday.</p>
          {s?.pin_set && <PinInput id="cp" label="Current PIN" value={cur} onChange={setCur} />}
          <PinInput id="np" label="New PIN" value={newPin} onChange={setNewPin} />
          <PinInput id="np2" label="Repeat new PIN" value={newPin2} onChange={setNewPin2} />
        </div>
      </Sheet>

      <Sheet open={sheet === "account"} onClose={() => setSheet(null)} title="Payout account" footer={<Button block size="lg" loading={busy} onClick={() => void saveAccount()} disabled={!s?.pin_set}>Save account</Button>}>
        <div className="space-y-3 pb-2">
          {!s?.pin_set && (
            <Notice tone="gold">
              Create your wallet PIN first.{" "}
              <button className="font-bold underline" onClick={() => setSheet("pin")}>
                Create PIN
              </button>
            </Notice>
          )}
          <div className="grid grid-cols-3 gap-2">
            {(config?.momo_networks ?? []).map((n) => (
              <button key={n.key} type="button" onClick={() => setAccNet(n.key)} aria-pressed={accNet === n.key} className={`h-11 rounded-xl text-sm font-semibold ring-1 ${accNet === n.key ? "bg-gold-400 ring-gold-500" : "bg-surface ring-line"}`}>
                {NETWORK_LABEL[n.key]?.split(" ")[0] ?? n.label}
              </button>
            ))}
          </div>
          <Field label="Name on the MoMo account" htmlFor="an">
            <Input id="an" value={accName} onChange={(e) => setAccName(e.target.value)} />
          </Field>
          <Field label="MoMo number" htmlFor="anum">
            <Input id="anum" type="tel" inputMode="tel" value={accNum} onChange={(e) => setAccNum(e.target.value)} />
          </Field>
          <PinInput id="ap" label="Wallet PIN" value={pin} onChange={setPin} />
          <p className="text-xs text-muted">This is where your trip earnings are sent. Saving it completes the mobile money step on your checklist. For your safety, payouts pause for a short time after you change this.</p>
        </div>
      </Sheet>
    </div>
  );
}

export default function RiderWallet() {
  return (
    <Suspense>
      <WalletInner />
    </Suspense>
  );
}
