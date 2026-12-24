"use client";

import { ChevronLeft, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { useAuth, useToast } from "@/components/providers";
import { Button, Field, Input, Notice, Segmented } from "@/components/ui";
import { api, ApiError, DEMO_MODE, errorMessage } from "@/lib/api";
import { prettyPhone, normalisePhone } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";

type Mode = "login" | "register";
type Step = "phone" | "code";
type SignupRole = "customer" | "rider" | "both";

function OtpBoxes({ value, onChange, onDone, invalid }: { value: string; onChange: (v: string) => void; onDone: (v: string) => void; invalid?: boolean }) {
  const { t } = useT();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        id="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label={t("6-digit code")}
        maxLength={6}
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(v);
          if (v.length === 6) onDone(v);
        }}
        aria-invalid={invalid || undefined}
        className="absolute inset-0 h-full w-full opacity-0"
      />
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`flex h-14 items-center justify-center rounded-2xl bg-white text-2xl font-bold ring-2 ${invalid ? "ring-red-600" : i === value.length ? "ring-brand-600" : value[i] ? "ring-brand-200" : "ring-line"}`}>
            {value[i] ?? ""}
          </div>
        ))}
      </div>
    </div>
  );
}

function LoginInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { signIn, switchRole, me, role: myRole, loading } = useAuth();
  const { t } = useT();
  const as = sp.get("as");
  const [mode, setMode] = useState<Mode>(as === "customer" || as === "rider" || as === "both" ? "register" : "login");
  const [role, setRole] = useState<SignupRole>(as === "rider" ? "rider" : "customer");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [promo, setPromo] = useState(sp.get("code")?.toUpperCase().slice(0, 50) ?? "");
  const [promoErr, setPromoErr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);
  const [existingAccount, setExistingAccount] = useState(false);
  // Which login the user picked on the sign-in screen. Only used for login; sign-up keeps its own "role".
  const [loginAs, setLoginAs] = useState<"customer" | "rider">(as === "rider" ? "rider" : "customer");
  const [resendIn, setResendIn] = useState(0);
  const e164 = normalisePhone(phone);
  const next = sp.get("next");
  const nameInvalid = step === "phone" && !!err && /full name/i.test(err);
  const phoneInvalid = step === "phone" && !!err && !nameInvalid;
  const codeInvalid = step === "code" && !!err;

  function reportError(message: string, fieldId: string) {
    setErr(message);
    requestAnimationFrame(() => document.getElementById(fieldId)?.focus());
  }

  useEffect(() => {
    if (loading || !me) return;
    const hasC = !!me.customer_profile;
    const hasR = !!me.rider_profile;
    const want = as === "rider" || as === "customer" ? as : null;
    if (hasC && hasR && want) {
      const dest = want === "rider" ? (next?.startsWith("/rider") ? next : "/rider") : next && !next.startsWith("/rider") ? next : "/home";
      if (myRole !== want) switchRole(want, dest);
      else router.replace(dest);
      return;
    }
    if (hasC && hasR && next) {
      const destRole = next.startsWith("/rider") ? "rider" : "customer";
      if (myRole !== destRole) switchRole(destRole, next);
      else router.replace(next);
      return;
    }
    if (myRole === "rider") router.replace(next?.startsWith("/rider") ? next : "/rider");
    else if (myRole === "customer") router.replace(next && !next.startsWith("/rider") ? next : "/home");
  }, [loading, me, myRole, router, next, as, switchRole]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  async function sendCode(m: Mode = mode) {
    setErr(null);
    if (!e164) return reportError("Enter a Ghana number like 024 123 4567.", "phone");
    if (m === "register" && name.trim().length < 2) return reportError("Please enter your full name.", "name");
    setPromoErr(null);
    setBusy(true);
    try {
      if (m === "register" && promo.trim()) {
        try {
          await api.auth.checkSignupCode(promo.trim(), role);
        } catch (e) {
          if (e instanceof ApiError && e.status === 400) {
            setPromoErr(errorMessage(e));
            return;
          }
          // Network or server trouble: let the server check the code again at sign-up.
        }
      }
      if (DEMO_MODE) {
        const { setDemoRole } = await import("@/lib/demo");
        setDemoRole(role);
      }
      await api.auth.requestOtp(e164, m);
      setMode(m);
      setStep("code");
      setCode("");
      setResendIn(30);
      setNoAccount(false);
    } catch (e) {
      reportError(errorMessage(e), step === "code" ? "otp" : "phone");
    } finally {
      setBusy(false);
    }
  }

  async function verify(c = code) {
    if (!e164 || c.length !== 6) return;
    setErr(null);
    setBusy(true);
    try {
      const res = mode === "login" ? await api.auth.login(e164, c, loginAs) : await api.auth.register({ phone: e164, code: c, full_name: name.trim(), role, ...(promo.trim() ? { promo_code: promo.trim() } : {}) });
      if (res.role === "staff" || res.user.is_staff) {
        reportError("This is a staff account. Please use the Rydnow admin dashboard.", "otp");
        return;
      }
      let openRider = res.role === "rider" || ((role === "rider" || role === "both") && !!res.user.rider_profile);
      let stored: "customer" | "rider" = res.role === "rider" || res.role === "customer" ? res.role : openRider ? "rider" : "customer";
      let riderLoginUnavailable = false;
      if (mode === "login") {
        // The backend decides from the account's real profiles which app opens.
        const hasRider = res.has_rider_account ?? !!res.user.rider_profile;
        const hasCustomer = res.has_customer_account ?? !!res.user.customer_profile;
        if (loginAs === "rider" && hasRider) stored = "rider";
        else if (loginAs === "rider" && !hasRider) {
          stored = "customer";
          riderLoginUnavailable = true;
        } else if (loginAs === "customer" && hasCustomer) stored = "customer";
        else if (hasRider) stored = "rider";
        openRider = stored === "rider";
      }
      signIn(res.access, res.refresh, stored);
      if (riderLoginUnavailable) {
        toast("info", t(res.login_notice?.detail ?? "This number doesn't have a rider account yet. You're signed in as a customer. Open Account and tap Become a rider to start riding."));
      }
      toast("success", mode === "register" ? t("Welcome to Rydnow!") : t("Signed in"));
      if (mode === "register" && res.promo_code_result?.applied) toast("success", t("login.promoApplied"));
      const dest =
        riderLoginUnavailable
          ? "/account"
          : mode === "register" && openRider && res.user.rider_profile
          ? "/rider/onboarding"
          : stored === "rider"
            ? next?.startsWith("/rider")
              ? next
              : "/rider"
            : next && !next.startsWith("/rider")
              ? next
              : "/home";
      router.replace(dest);
    } catch (e) {
      const message = errorMessage(e);
      if (e instanceof ApiError && mode === "login" && /no account/i.test(message)) {
        setNoAccount(true);
        setExistingAccount(false);
        setStep("phone");
        setMode("register");
        setErr(null);
      } else if (e instanceof ApiError && mode === "register" && /already exists|log in instead/i.test(message)) {
        setExistingAccount(true);
        setNoAccount(false);
        setMode("login");
        setStep("phone");
        if (role === "both") setRole("customer");
        setErr(null);
      } else if (e instanceof ApiError && mode === "register" && e.body && typeof e.body === "object" && "promo_code" in e.body) {
        // The code was refused before the SMS code was used, so the same SMS code still works.
        setStep("phone");
        setErr(null);
        setPromoErr(message.replace(/^promo code:\s*/i, ""));
      } else reportError(message, "otp");
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-4">
      <div className="flex items-center gap-2">
        {step === "code" ? (
          <button onClick={() => setStep("phone")} aria-label={t("Back")} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white">
            <ChevronLeft className="h-6 w-6" />
          </button>
        ) : (
          <Link href="/" aria-label={t("Back to welcome")} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white">
            <ChevronLeft className="h-6 w-6" />
          </Link>
        )}
        <Logo size={30} />
      </div>

      {sp.get("expired") && <Notice className="mt-4">{t("You were signed out. Please sign in again.")}</Notice>}
      {sp.get("staff") && <Notice tone="gold" className="mt-4">{t("Staff accounts use the Rydnow admin dashboard, not this app.")}</Notice>}

      {step === "phone" ? (
        <form
          className="mt-6 flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
        >
          <h1 className="text-[28px] font-extrabold leading-tight text-brand-900">{mode === "register" ? (role === "rider" ? t("Ride with Rydnow") : t("Create your account")) : t("Welcome back")}</h1>
          <p className="mt-1 text-muted">{mode === "register" ? t("It takes less than a minute.") : t("Sign in with your phone number.")}</p>
          {noAccount && (
            <Notice tone="gold" className="mt-4">{t("We couldn't find an account for {prettyPhone}. Add your name to create one.", { prettyPhone: prettyPhone(e164) })}</Notice>
          )}
          {existingAccount && (
            <Notice tone="gold" className="mt-4">{t("This number already has an account. Sign in, then open Account and tap Become a rider.")}</Notice>
          )}
          <div className="mt-6 space-y-4">
            {mode === "register" ? (
              <Segmented
                label={t("I am a")}
                value={role}
                onChange={setRole}
                options={[
                  { value: "customer", label: t("Customer") },
                  { value: "rider", label: t("Rider") },
                ]}
              />
            ) : (
              <Segmented
                label={t("Sign in as")}
                value={loginAs}
                onChange={setLoginAs}
                options={[
                  { value: "customer", label: t("Customer") },
                  { value: "rider", label: t("Rider") },
                ]}
              />
            )}
            {mode === "register" && role === "customer" && (
              <p className="-mt-1 text-sm text-muted">{t("Want to earn as a rider too? Create your customer account, then open Account and tap Become a rider.")}</p>
            )}
            <Field label={t("login.phone")} htmlFor="phone">
              <div className={`flex h-14 items-center rounded-2xl bg-white ring-1 focus-within:ring-2 ${phoneInvalid ? "ring-red-600 focus-within:ring-red-600" : "ring-line focus-within:ring-brand-600"}`}>
                <span className="flex h-full items-center gap-1.5 border-r border-line px-3 font-semibold text-ink">
                  <span aria-hidden>🇬🇭</span> +233
                </span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="024 123 4567"
                  aria-invalid={phoneInvalid || undefined}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-full flex-1 bg-transparent px-3 text-lg font-semibold tracking-wide outline-none placeholder:font-normal placeholder:text-muted/60"
                />
              </div>
            </Field>
            {mode === "register" && (
              <Field label={t("login.name")} htmlFor="name">
                <Input id="name" autoComplete="name" aria-invalid={nameInvalid || undefined} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Ama Mensah")} />
              </Field>
            )}
            {mode === "register" && (
              <Field label={t("login.promoCode")} htmlFor="promo" hint={t("login.promoHint")} error={promoErr}>
                <Input
                  id="promo"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={50}
                  value={promo}
                  onChange={(e) => {
                    setPromo(e.target.value.toUpperCase().replace(/\s+/g, ""));
                    setPromoErr(null);
                  }}
                  placeholder="e.g. KWAME10"
                  className="font-semibold tracking-wide"
                />
              </Field>
            )}
            {err && <Notice tone="red">{t(err)}</Notice>}
          </div>
          <div className="mt-auto space-y-3 pt-8">
            <Button type="submit" variant="gold" size="lg" block loading={busy} disabled={!phone}>
              {t("login.sendCode")}
            </Button>
            <button
              type="button"
              onClick={() => {
                const nextMode = mode === "login" ? "register" : "login";
                if (nextMode === "login" && role === "both") setRole("customer");
                setMode(nextMode);
                setErr(null);
                setNoAccount(false);
                setExistingAccount(false);
              }}
              className="h-12 w-full text-[15px] font-semibold text-brand-700"
            >
              {mode === "login" ? t("New to Rydnow? Create an account") : t("I already have an account")}
            </button>
            <p className="text-center text-xs text-muted">{t("By continuing you agree to Rydnow's terms and privacy notice. We'll send one SMS; normal rates may apply.")}</p>
            <SupportContact prompt="Trouble signing in or signing up? Email us at" subject="Help with sign-in or registration" className="pt-1" />
          </div>
        </form>
      ) : (
        <form
          className="mt-6 flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <MessageSquareText className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-[28px] font-extrabold leading-tight text-brand-900">{t("login.code")}</h1>
          <p className="mt-1 text-muted">
            {t("login.codeSent")} <b className="text-ink">{prettyPhone(e164)}</b>
          </p>
          {DEMO_MODE && <Notice tone="gold" className="mt-4">{t("Demo: the code is 123456.")}</Notice>}
          <div className="mt-6">
            <OtpBoxes value={code} onChange={setCode} invalid={codeInvalid} onDone={(v) => void verify(v)} />
          </div>
          {err && <Notice tone="red" className="mt-4">{t(err)}</Notice>}
          <div className="mt-4 text-center text-sm">
            {resendIn > 0 ? (
              <span className="text-muted">{t("Resend code in {resendIn}s", { resendIn: resendIn })}</span>
            ) : (
              <button type="button" onClick={() => void sendCode()} className="h-11 font-semibold text-brand-700">{t("Resend code")}</button>
            )}
          </div>
          <SupportContact prompt="Didn't get a code or having trouble? Email us at" subject={`Help with my verification code (${prettyPhone(e164)})`} className="mt-2" />
          <div className="mt-auto pt-8">
            <Button type="submit" size="lg" block loading={busy} disabled={code.length !== 6}>
              {mode === "register" ? t("login.createAccount") : t("login.verify")}
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
