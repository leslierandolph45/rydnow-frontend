"use client";

import { ArrowDownToLine, ArrowUpFromLine, Lock, Smartphone, Zap } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { TxList } from "@/components/TxList";
import { useConfig, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Field, Input, ListSkeleton, Notice, Segmented, Sheet, Skeleton, TopBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dateTime, momoProvider, money, NETWORK_LABEL, normalisePhone, shownNetwork, uuid } from "@/lib/format";
import { isStepDone } from "@/lib/rider-onboarding";
import { linkNote, maskedAccount, payoutSaved } from "@/lib/rider-payout";
import { TOPUP_MAX_POLLS, TOPUP_POLL_MS, topupFailureText, topupStage, topupWaitingText, type TopupStage } from "@/lib/topup";
import type { OnboardingStep, PaymentIntent, RiderWalletSummary } from "@/lib/types";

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
  const [sheet, setSheet] = useState<null | "deposit" | "withdraw" | "account">(null);
  const [busy, setBusy] = useState(false);
  // deposit
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("mtn");
  const [phone, setPhone] = useState("");
  const [pay, setPay] = useState<{ intent: PaymentIntent; stage: TopupStage; error?: string; tries: number } | null>(null);
  const [otp, setOtp] = useState("");
  const [topupError, setTopupError] = useState("");
  // withdraw
  const [wAmount, setWAmount] = useState("");
  const idem = useRef(uuid());
  // payout account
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
      setSheet("account");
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
  /** Move the top-up sheet to whatever the server says is next. Credits happen on the server only. */
  function applyIntent(i: PaymentIntent, tries = 0) {
    const stage = topupStage(i);
    if (stage === "success") {
      setPay(null);
      setSheet(null);
      setOtp("");
      toast("success", "Top-up received. Your wallet is updated.");
      reload();
      return;
    }
    if (stage === "failed") {
      setPay({ intent: i, stage, error: topupFailureText(i), tries });
      return;
    }
    setPay({ intent: i, stage, tries });
  }
  async function deposit() {
    if (!(Number(amount) > 0) || !normalisePhone(phone)) return toast("error", "Enter the amount and your MoMo number.");
    setBusy(true);
    setTopupError("");
    try {
      const i = await api.rider.deposit({ amount, network, phone: normalisePhone(phone)! });
      applyIntent(i);
    } catch (e) {
      // Keep the reason in the sheet too, so it doesn't vanish with the toast.
      setTopupError(errorMessage(e));
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function checkPayment(ref: string, tries: number) {
    try {
      applyIntent(await api.payments.status(ref), tries);
    } catch {
      // Network blip: keep waiting, the next check will try again.
      setPay((p) => (p && p.intent.reference === ref ? { ...p, tries } : p));
    }
  }
  async function sendOtp() {
    if (!pay || !otp.trim()) return toast("error", "Enter the code you were sent.");
    setBusy(true);
    try {
      applyIntent(await api.payments.submit(pay.intent.reference, pay.stage === "pin" ? { pin: otp.trim() } : { otp: otp.trim() }));
      setOtp("");
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  // While the rider approves on their phone, ask the server every few seconds.
  const waitingRef = pay?.stage === "waiting" ? pay.intent.reference : null;
  const waitingTries = pay?.tries ?? 0;
  useEffect(() => {
    if (!waitingRef || waitingTries >= TOPUP_MAX_POLLS) return;
    const t = setTimeout(() => void checkPayment(waitingRef, waitingTries + 1), TOPUP_POLL_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingRef, waitingTries]);
  function closeDeposit() {
    setSheet(null);
    if (pay && pay.stage !== "success") reload();
    setPay(null);
    setOtp("");
    setTopupError("");
  }

  async function withdraw() {
    if (!(Number(wAmount) > 0)) return toast("error", "Enter the amount to cash out.");
    const ok = await go(() => api.rider.withdraw({ amount: wAmount, idempotency_key: idem.current }), Number(wAmount) <= Number(s?.instant_payout_threshold ?? 0) ? "Payout sent to your MoMo" : "Payout requested — we'll review it shortly");
    if (ok) {
      idem.current = uuid();
      setWAmount("");
    }
  }
  function openAccount() {
    if (s?.payout_account_name) setAccName(s.payout_account_name);
    if (s?.payout_provider) setAccNet(shownNetwork(s.payout_provider, config?.momo_networks ?? []));
    setAccNum("");
    setSheet("account");
  }
  /** Save, reload the account from the server, and only say "saved" if the server kept it. */
  async function saveAccount() {
    const num = normalisePhone(accNum);
    if (!accName.trim() || !num) return toast("error", "Fill in the name on the account and the MoMo number.");
    const sent = { account_name: accName.trim(), account_number: "0" + num.slice(4), provider: momoProvider(accNet) };
    setBusy(true);
    try {
      await api.rider.setPayoutAccount(sent);
      const fresh = await api.rider.wallet();
      w.setData(fresh);
      onboard.reload();
      if (!payoutSaved(sent, fresh)) {
        toast("error", "Your payout account wasn't saved. Please try again.");
        return;
      }
      setSheet(null);
      setAccNum("");
      toast("success", `Payout account saved: ${maskedAccount(fresh)}`);
      if (fresh.payout_recipient_status === "failed") toast("info", "We couldn't link it with the payment provider yet. Tap Retry on your payout account.");
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function retryLink() {
    setBusy(true);
    try {
      await api.rider.retryPayoutAccount();
      const fresh = await api.rider.wallet();
      w.setData(fresh);
      toast(fresh.payout_recipient_status === "active" ? "success" : "error", fresh.payout_recipient_status === "active" ? "Payout account linked" : "Still couldn't link it. Please try again later.");
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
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
              <Button variant="secondary" onClick={() => (!s.payout_account ? openAccount() : setSheet("withdraw"))} data-testid="cash-out">
                <ArrowUpFromLine className="h-5 w-5" /> Cash out
              </Button>
            </div>
          </div>
          {depositNote(s, onboard.data?.steps.find((st) => st.key === "deposit"))}
          {s.is_frozen && <Notice tone="red" className="mt-3">Your wallet is on hold. Please contact support.</Notice>}

          <Card className="mt-4 divide-y divide-line p-0">
            <div className="flex min-h-16 w-full items-center gap-3 px-4 py-3">
              <Smartphone className="h-5 w-5 text-brand-700" />
              <span className="flex-1">
                <span className="block font-semibold">Payout account</span>
                <span className="block text-sm text-ink" data-testid="saved-payout">{maskedAccount(s) ? `${maskedAccount(s)}${s.payout_account_name ? ` · ${s.payout_account_name}` : ""}` : "Not set up yet"}</span>
                {linkNote(s) && <span className={`block text-xs ${linkNote(s)!.tone === "ok" ? "text-brand-700" : "text-gold-700"}`}>{linkNote(s)!.text}</span>}
              </span>
              {s.payout_recipient_status === "failed" && (
                <Button size="sm" variant="secondary" loading={busy} onClick={() => void retryLink()}>
                  Retry
                </Button>
              )}
              <button type="button" onClick={openAccount} className="text-sm font-semibold text-brand-700" data-testid="edit-payout">
                {s.payout_account ? "Edit" : "Set up"}
              </button>
            </div>
          </Card>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Zap className="h-3.5 w-3.5 text-gold-600" /> Payouts up to {money(s.instant_payout_threshold)} are sent instantly.
            {s.security_cooldown_hours ? ` After you change your payout account, payouts pause for ${s.security_cooldown_hours} h.` : ""}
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

      <Sheet
        open={sheet === "deposit"}
        onClose={closeDeposit}
        title="Top up to receive trips"
        footer={
          !pay || pay.stage === "failed" ? (
            <Button block size="lg" variant="gold" loading={busy} onClick={() => { setPay(null); void deposit(); }}>
              {pay?.stage === "failed" ? "Try again" : `Top up ${money(amount)}`}
            </Button>
          ) : pay.stage === "otp" || pay.stage === "pin" ? (
            <Button block size="lg" variant="gold" loading={busy} onClick={() => void sendOtp()}>
              Confirm
            </Button>
          ) : (
            <Button block size="lg" variant="secondary" onClick={() => void checkPayment(pay.intent.reference, pay.tries)} data-testid="check-payment">
              I&apos;ve approved it. Check now
            </Button>
          )
        }
      >
        <div className="space-y-3 pb-2">
          {pay?.stage === "waiting" && (
            <Notice tone="gold" data-testid="topup-waiting">
              {topupWaitingText(pay.intent.amount || amount, pay.intent)}
              {pay.tries >= TOPUP_MAX_POLLS ? " We're still waiting. Tap Check now once you've approved it." : " We'll update your wallet as soon as it's paid."}
            </Notice>
          )}
          {(pay?.stage === "otp" || pay?.stage === "pin") && (
            <>
              <Notice tone="gold">{pay.intent.next_action?.display_text || pay.intent.display_text || (pay.stage === "pin" ? "Enter your MoMo PIN to approve the payment." : "Enter the code we sent you to approve the payment.")}</Notice>
              <Field label={pay.stage === "pin" ? "MoMo PIN" : "Code"} htmlFor="dotp">
                <Input id="dotp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
              </Field>
            </>
          )}
          {pay?.stage === "failed" && (
            <Notice tone="red" data-testid="topup-failed">
              {pay.error}
            </Notice>
          )}
          {!pay && topupError && (
            <Notice tone="red" data-testid="topup-error">
              {topupError}
            </Notice>
          )}
          {(!pay || pay.stage === "failed") && (
            <>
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
            </>
          )}
        </div>
      </Sheet>

      <Sheet open={sheet === "withdraw"} onClose={() => setSheet(null)} title="Cash out" footer={<Button block size="lg" loading={busy} onClick={() => void withdraw()} data-testid="confirm-withdraw">{instant ? "Send now" : "Request payout"}</Button>}>
        <div className="space-y-3 pb-2">
          <Notice>
            Available: <b>{money(s?.withdrawable)}</b> · to {maskedAccount(s ?? {})}
          </Notice>
          <Field label="Amount (GH₵)" htmlFor="wa" hint={s ? `Min ${money(s.min_withdrawal)} · max ${money(s.max_withdrawal)} per payout` : undefined}>
            <Input id="wa" inputMode="decimal" value={wAmount} onChange={(e) => setWAmount(e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <button type="button" className="text-sm font-semibold text-brand-700" onClick={() => setWAmount(s?.withdrawable ?? "")}>
            Use full amount
          </button>
          {Number(wAmount) > 0 && <p className="flex items-center gap-1 text-sm text-muted">{instant ? <><Zap className="h-4 w-4 text-gold-600" /> Arrives in minutes</> : <><Lock className="h-4 w-4" /> Larger payouts are checked by our team first</>}</p>}
        </div>
      </Sheet>

      <Sheet open={sheet === "account"} onClose={() => setSheet(null)} title="Payout account" footer={<Button block size="lg" loading={busy} onClick={() => void saveAccount()}>Save account</Button>}>
        <div className="space-y-3 pb-2">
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
            <Input id="anum" type="tel" inputMode="tel" value={accNum} onChange={(e) => setAccNum(e.target.value)} placeholder={maskedAccount(s ?? {}) ? `Saved: ${maskedAccount(s ?? {})}. Enter the number again to change it.` : "024 000 0000"} />
          </Field>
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
