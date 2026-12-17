"use client";

import clsx from "clsx";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, DEMO_MODE, errorMessage, onUnauthorized, tokens } from "@/lib/api";
import { I18nProvider, useT } from "@/lib/i18n";
import type { AppConfig, Me, Role } from "@/lib/types";
import { Button, Sheet, Textarea } from "./ui";

// ------------------------------------------------------------------ toasts
type Toast = { id: number; kind: "success" | "error" | "info"; text: string };
const ToastCtx = createContext<(kind: Toast["kind"], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
function ToastHost({ children }: { children: ReactNode }) {
  const { t: tt } = useT();
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === "error" ? 6500 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[3000] mx-auto flex w-[min(440px,calc(100vw-1.5rem))] flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} role={t.kind === "error" ? "alert" : "status"} data-toast={t.kind} className={clsx(t.kind === "error" ? "calm-in" : "slide-up", "pointer-events-auto flex items-start gap-2.5 rounded-2xl bg-brand-900 px-4 py-3 text-sm text-white shadow-xl")}>
            {t.kind === "success" ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" /> : t.kind === "error" ? <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" /> : <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" />}
            <span className="flex-1">{tt(t.text)}</span>
            <button aria-label={tt("Dismiss")} onClick={() => setItems((x) => x.filter((y) => y.id !== t.id))} className="text-white/70 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ------------------------------------------------------------------ confirm sheet
type ConfirmOpts = { title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean; reason?: { label: string; placeholder?: string; required?: boolean } };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<{ ok: boolean; reason: string }>>(async () => ({ ok: false, reason: "" }));
export const useConfirm = () => useContext(ConfirmCtx);
function ConfirmHost({ children }: { children: ReactNode }) {
  const { t } = useT();
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const [reason, setReason] = useState("");
  const resolver = useRef<(v: { ok: boolean; reason: string }) => void>(() => {});
  const ask = useCallback((o: ConfirmOpts) => {
    setOpts(o);
    setReason("");
    return new Promise<{ ok: boolean; reason: string }>((res) => (resolver.current = res));
  }, []);
  const close = useCallback(
    (ok: boolean) => {
      resolver.current({ ok, reason: reason.trim() });
      setOpts(null);
    },
    [reason],
  );
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Sheet
        open={!!opts}
        onClose={() => close(false)}
        title={t(opts?.title ?? "")}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={() => close(false)}>{t("Go back")}</Button>
            <Button variant={opts?.danger ? "danger" : "primary"} block disabled={!!opts?.reason?.required && !reason.trim()} onClick={() => close(true)}>
              {t(opts?.confirmLabel ?? "") ?? t("Confirm")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2 text-[15px] text-ink">
          {opts?.body}
          {opts?.reason && (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t(opts.reason.label)}</span>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t(opts.reason.placeholder ?? "")} />
            </label>
          )}
        </div>
      </Sheet>
    </ConfirmCtx.Provider>
  );
}

// ------------------------------------------------------------------ auth
type AuthState = {
  me: Me | null;
  role: Role | null;
  loading: boolean;
  refreshMe: () => Promise<void>;
  signIn: (access: string, refresh: string, role: Role) => void;
  switchRole: (role: "customer" | "rider", to?: string) => void;
  logout: () => void;
};
const AuthCtx = createContext<AuthState>({ me: null, role: null, loading: true, refreshMe: async () => {}, signIn: () => {}, switchRole: () => {}, logout: () => {} });
export const useAuth = () => useContext(AuthCtx);

/** Where switchRole is sending the user, so a shell for the old mode does not replace that path. */
let roleHandoff: string | null = null;
export function roleHandoffPath() {
  return roleHandoff;
}
export function clearRoleHandoff() {
  roleHandoff = null;
}

/** Staff stays staff. Otherwise keep the stored mode when that profile exists, then customer, then rider. */
function resolveActiveRole(m: Me): Role {
  if (m.is_staff || m.roles?.includes("staff")) return "staff";
  const stored = tokens.role;
  if (stored === "customer" && m.customer_profile) return "customer";
  if (stored === "rider" && m.rider_profile) return "rider";
  if (m.customer_profile) return "customer";
  if (m.rider_profile) return "rider";
  return "user";
}

function AuthHost({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshMe = useCallback(async () => {
    if (!tokens.access) {
      setMe(null);
      setRole(null);
      setLoading(false);
      return;
    }
    try {
      const m = await api.auth.me();
      const next = resolveActiveRole(m);
      setMe(m);
      setRole(next);
      if ((next === "customer" || next === "rider" || next === "staff") && tokens.access && tokens.role !== next) {
        tokens.set(tokens.access, tokens.refresh ?? undefined, next);
      }
    } catch {
      setMe(null);
      setRole(null);
    } finally {
      setLoading(false);
    }
  }, []);
  const signIn = useCallback(
    (access: string, refresh: string, r: Role) => {
      tokens.set(access, refresh, r);
      setRole(r);
      void refreshMe();
    },
    [refreshMe],
  );
  const switchRole = useCallback(
    (next: "customer" | "rider", to?: string) => {
      const access = tokens.access;
      if (!access) return;
      const dest = to ?? (next === "rider" ? "/rider" : "/home");
      roleHandoff = dest;
      tokens.set(access, tokens.refresh ?? undefined, next);
      setRole(next);
      if (DEMO_MODE) void import("@/lib/demo").then(({ setDemoRole }) => setDemoRole(next));
      router.push(dest);
    },
    [router],
  );
  const logout = useCallback(() => {
    tokens.clear();
    setMe(null);
    setRole(null);
    router.replace("/login");
  }, [router]);
  useEffect(() => {
    onUnauthorized.handler = () => {
      setMe(null);
      setRole(null);
      const p = window.location.pathname;
      if (!p.startsWith("/login") && p !== "/" && !p.startsWith("/track")) router.replace(`/login?expired=1&next=${encodeURIComponent(p)}`);
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshMe();
  }, [refreshMe, router]);
  const value = useMemo(() => ({ me, role, loading, refreshMe, signIn, switchRole, logout }), [me, role, loading, refreshMe, signIn, switchRole, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

// ------------------------------------------------------------------ app config (prices, rules)
const ConfigCtx = createContext<{ config: AppConfig | null; error: string | null; reload: () => void }>({ config: null, error: null, reload: () => {} });
export const useConfig = () => useContext(ConfigCtx);
function ConfigHost({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .config()
      .then((c) => live && (setConfig(c), setError(null)))
      .catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const value = useMemo(() => ({ config, error, reload }), [config, error, reload]);
  return <ConfigCtx.Provider value={value}>{children}</ConfigCtx.Provider>;
}

function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}

/** Haptics stay off. Any later vibrate() call is a no-op. */
function DisableHaptics() {
  useEffect(() => {
    const nav = navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean };
    if (typeof nav.vibrate !== "function") return;
    try {
      nav.vibrate = () => false;
    } catch {
      /* a few browsers expose vibrate as read-only */
    }
  }, []);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <ToastHost>
        <ConfirmHost>
          <ConfigHost>
            <AuthHost>
              <ServiceWorker />
              <DisableHaptics />
              {DEMO_MODE && <DemoBanner />}
              {children}
            </AuthHost>
          </ConfigHost>
        </ConfirmHost>
      </ToastHost>
    </I18nProvider>
  );
}

function DemoBanner() {
  const { t } = useT();
  return (
    <div role="note" className="relative z-[2500] bg-gold-400 px-3 py-1.5 text-center text-xs font-bold text-brand-900">{t("Demo data — sample screens, not real bookings or money. Code 123456 signs in.")}</div>
  );
}

// ------------------------------------------------------------------ data hooks
export function useQuery<R>(fn: () => Promise<R>, deps: unknown[], opts: { pollMs?: number; enabled?: boolean } = {}) {
  const [data, setDataState] = useState<R | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  const gen = useRef(0);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  const setData = useCallback((value: R | null) => {
    gen.current += 1;
    setDataState(value);
  }, []);
  const enabled = opts.enabled ?? true;
  useEffect(() => {
    if (!enabled) return;
    const mine = ++gen.current;
    let live = true;
    Promise.resolve()
      .then(() => {
        if (live && tick === 0) setLoading(true);
        return fnRef.current();
      })
      .then((d) => {
        if (live && mine === gen.current) {
          setDataState(d);
          setError(null);
        }
      })
      .catch((e) => live && mine === gen.current && setError(errorMessage(e)))
      .finally(() => live && mine === gen.current && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);
  useEffect(() => {
    if (!opts.pollMs || !enabled) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setTick((t) => t + 1);
    }, opts.pollMs);
    return () => clearInterval(id);
  }, [opts.pollMs, enabled]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: loading && !data, reload, setData };
}

/** Run a mutation with a toast on success/failure. Returns the result or null. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <R,>(key: string, fn: () => Promise<R>, success?: string): Promise<R | null> => {
      setBusy(key);
      try {
        const r = await fn();
        if (success) toast("success", success);
        return r;
      } catch (e) {
        toast("error", errorMessage(e));
        return null;
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );
  return { busy, run };
}

/** Browser location with a Ghana (Accra) fallback; never invents a precise address. */
export function useLocation(watch = false) {
  const [pos, setPos] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    const ok = (p: GeolocationPosition) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy });
    const bad = () => setDenied(true);
    if (watch) {
      const id = navigator.geolocation.watchPosition(ok, bad, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
      return () => navigator.geolocation.clearWatch(id);
    }
    navigator.geolocation.getCurrentPosition(ok, bad, { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 });
  }, [watch]);
  return { pos, denied };
}
