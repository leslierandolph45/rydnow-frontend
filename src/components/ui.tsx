"use client";

import clsx from "clsx";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw, WifiOff, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { service, statusLabel, statusTone, type Tone } from "@/lib/format";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
type BtnVariant = "primary" | "gold" | "secondary" | "ghost" | "danger" | "success";
const btn: Record<BtnVariant, string> = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-[0_10px_24px_-12px_rgba(23,57,168,.9)]",
  gold: "bg-gold-400 text-brand-900 hover:bg-gold-300 active:bg-gold-500 shadow-[0_10px_24px_-12px_rgba(245,176,0,.9)]",
  secondary: "bg-white text-brand-800 ring-1 ring-inset ring-line hover:bg-brand-50",
  ghost: "text-brand-700 hover:bg-brand-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
  success: "bg-emerald-600 text-white hover:bg-emerald-700",
};
const sizes = { sm: "h-10 px-4 text-sm rounded-xl", md: "h-12 px-5 text-[15px] rounded-2xl", lg: "h-14 px-6 text-base rounded-2xl" };

export function Button({ variant = "primary", size = "md", block, loading, className, children, disabled, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof sizes; block?: boolean; loading?: boolean }) {
  return (
    <button
      className={clsx("inline-flex select-none items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", btn[variant], sizes[size], block && "w-full", className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({ href, variant = "primary", size = "md", block, className, children }: { href: string; variant?: BtnVariant; size?: keyof typeof sizes; block?: boolean; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={clsx("inline-flex items-center justify-center gap-2 font-semibold transition", btn[variant], sizes[size], block && "w-full", className)}>
      {children}
    </Link>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx("card", !/(^|\s)p-/.test(className ?? "") && "p-4", className)} {...rest}>
      {children}
    </div>
  );
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("space-y-2.5", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between px-1">
          {title && <h2 className="text-[15px] font-bold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const tones: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  blue: "bg-brand-50 text-brand-800 ring-brand-200",
  gold: "bg-gold-50 text-gold-700 ring-gold-200",
  red: "bg-red-50 text-red-800 ring-red-200",
  grey: "bg-slate-100 text-slate-700 ring-slate-200",
};
export function Badge({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}
export function StatusBadge({ status, started }: { status: string; started?: boolean }) {
  const { t } = useT();
  return <Badge tone={statusTone(status)}>{t(statusLabel(status, { started }))}</Badge>;
}
export function ServiceIcon({ value, size = 44 }: { value: string; size?: number }) {
  const s = service(value);
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-2xl" style={{ width: size, height: size, background: s.soft, color: s.color }} aria-hidden>
      <ServiceGlyph value={value} className="h-[55%] w-[55%]" />
    </span>
  );
}
export function ServiceGlyph({ value, className }: { value: string; className?: string }) {
  if (value === "parcel")
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
        <path d="m3 8 9 5 9-5M12 13v8M7.5 5.5l9 5" />
      </svg>
    );
  if (value === "waste-bin")
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5.5" cy="17" r="3.5" />
      <circle cx="18.5" cy="17" r="3.5" />
      <path d="M15 5h3l2.5 6M5.5 17 9 10.5h6l3.5 6.5M12 10.5 10.5 6H8" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton rounded-2xl", className)} aria-hidden />;
}
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  const { t } = useT();
  return (
    <div className="space-y-3" aria-busy="true" aria-label={t("Loading")}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card flex items-center gap-3 p-4">
          <Skeleton className="h-11 w-11" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  const { t } = useT();
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">{icon ?? <Inbox className="h-6 w-6" />}</span>
      <p className="text-base font-bold text-ink">{t(title)}</p>
      {body && <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useT();
  const offline = /internet|offline|network/i.test(message);
  return (
    <div role="alert" className="card flex flex-col items-center px-6 py-8 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">{offline ? <WifiOff className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}</span>
      <p className="font-bold text-ink">{offline ? t("You're offline") : t("We couldn't load this")}</p>
      <p className="mt-1 max-w-xs text-sm text-muted">{t(message)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" />{" "}{t("Try again")}</Button>
      )}
    </div>
  );
}

export function Notice({ tone = "blue", icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div role={tone === "red" ? "alert" : undefined} className={clsx("flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm ring-1 ring-inset", tone === "red" && "calm-in", tones[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string }) {
  const { t } = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const errId = useId();
  useEffect(() => {
    if (!error) return;
    const el = rootRef.current?.querySelector<HTMLElement>("input, textarea, select");
    if (!el) return;
    el.setAttribute("aria-invalid", "true");
    el.setAttribute("aria-describedby", errId);
    el.focus();
    return () => {
      el.removeAttribute("aria-invalid");
      if (el.getAttribute("aria-describedby") === errId) el.removeAttribute("aria-describedby");
    };
  }, [error, errId]);
  return (
    <div ref={rootRef} className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink">
        {t(label)}
      </label>
      {children}
      {error ? (
        <p id={errId} role="alert" className="calm-in text-xs font-medium text-red-700">
          {t(error)}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
const inputCls = "block w-full rounded-2xl border-0 bg-white px-4 text-[16px] text-ink ring-1 ring-inset ring-line placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600 focus:outline-none disabled:bg-slate-50";
export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={clsx(inputCls, "h-12", className)} {...rest} />;
}
export function Textarea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx(inputCls, "min-h-24 py-3", className)} {...rest} />;
}
export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={clsx(inputCls, "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235b6684%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:20px] bg-[right_12px_center] bg-no-repeat pr-10", className)} {...rest}>
      {children}
    </select>
  );
}

export function Segmented<V extends string>({ value, onChange, options, label }: { value: V; onChange: (v: V) => void; options: { value: V; label: ReactNode }[]; label: string }) {
  const { t } = useT();
  return (
    <div role="tablist" aria-label={t(label)} className="flex rounded-2xl bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx("h-10 flex-1 rounded-xl text-sm font-semibold transition", value === o.value ? "bg-white text-brand-800 shadow-sm" : "text-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Row({ href, onClick, icon, title, subtitle, trailing, className }: { href?: string; onClick?: () => void; icon?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; className?: string }) {
  const inner = (
    <>
      {icon && <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">{icon}</span>}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate font-semibold text-ink">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-sm text-muted">{subtitle}</span>}
      </span>
      {trailing ?? ((href || onClick) && <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />)}
    </>
  );
  const cls = clsx("flex min-h-16 w-full items-center gap-3 px-4 py-3", (href || onClick) && "transition hover:bg-slate-50 active:bg-slate-100", className);
  if (href)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  return <div className={cls}>{inner}</div>;
}

export function Sheet({ open, onClose, title, children, footer, label }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; label?: string }) {
  const { t } = useT();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1500] flex items-end justify-center sm:items-center" role="presentation">
      <div className="absolute inset-0 bg-brand-900/40 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined} aria-label={title ? undefined : t(label ?? "")} className="sheet slide-up relative flex max-h-[92dvh] w-full max-w-lg flex-col outline-none sm:rounded-[28px]">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200" aria-hidden />
        <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-3">
          {title ? (
            <h2 id={id} className="text-lg font-bold text-ink">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button aria-label={t("Close")} onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="pb-safe border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function TopBar({ title, back = true, action, sub }: { title: ReactNode; back?: boolean | string; action?: ReactNode; sub?: ReactNode }) {
  const { t } = useT();
  const router = useRouter();
  return (
    <header style={{ paddingTop: "env(safe-area-inset-top)" }} className="sticky top-0 z-[900] -mx-4 mb-3 flex min-h-14 items-center gap-2 bg-surface/95 px-2 backdrop-blur lg:-mx-8 lg:px-6">
      {back ? (
        typeof back === "string" ? (
          <Link href={back} aria-label={t("Back")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-white">
            <ChevronLeft className="h-6 w-6" />
          </Link>
        ) : (
          <button aria-label={t("Back")} onClick={() => router.back()} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-white">
            <ChevronLeft className="h-6 w-6" />
          </button>
        )
      ) : (
        <span className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-bold text-ink">{title}</h1>
        {sub && <p className="-mt-0.5 truncate text-xs text-muted">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

export function Stars({ value, onChange, size = 36 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const { t } = useT();
  return (
    <div className="flex items-center justify-center gap-1.5" role={onChange ? "radiogroup" : undefined} aria-label={t("Rating")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role={onChange ? "radio" : undefined}
          aria-checked={onChange ? value === n : undefined}
          aria-label={n > 1 ? tr("{n} stars", { n }) : tr("{n} star", { n })}
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          className="transition active:scale-90 disabled:cursor-default"
        >
          <svg viewBox="0 0 24 24" width={size} height={size} fill={n <= value ? "#F5B000" : "none"} stroke={n <= value ? "#F5B000" : "#c3cad9"} strokeWidth="1.6" strokeLinejoin="round">
            <path d="m12 2.8 2.8 5.7 6.3.9-4.5 4.4 1 6.2-5.6-2.9-5.6 2.9 1-6.2L2.9 9.4l6.3-.9z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

export function Countdown({ seconds, total, size = 64 }: { seconds: number; total: number; size?: number }) {
  const { t } = useT();
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, seconds / total));
  const color = seconds <= 10 ? "#dc2626" : "#F5B000";
  return (
    <div className="relative" style={{ width: size, height: size }} role="timer" aria-label={t("{seconds} seconds left", { seconds: seconds })}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e3e8f3" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset 1s linear" }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold tabular-nums text-ink">{seconds}</span>
    </div>
  );
}
