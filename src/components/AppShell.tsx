"use client";

import clsx from "clsx";
import { Bell, Bike, Home, LifeBuoy, ReceiptText, User, Wallet, BarChart3 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useT, type MsgKey } from "@/lib/i18n";
import type { Role } from "@/lib/types";
import { Logo } from "./Logo";
import { clearRoleHandoff, roleHandoffPath, useAuth, useQuery } from "./providers";
import { Skeleton } from "./ui";

type Item = { href: string; label: MsgKey; icon: typeof Home; match?: (p: string) => boolean };
const CUSTOMER: Item[] = [
  { href: "/home", label: "nav.home", icon: Home, match: (p) => p === "/home" || p.startsWith("/book") },
  { href: "/trips", label: "nav.trips", icon: ReceiptText },
  { href: "/wallet", label: "nav.wallet", icon: Wallet },
  { href: "/inbox", label: "nav.inbox", icon: Bell },
  { href: "/account", label: "nav.account", icon: User, match: (p) => p.startsWith("/account") || p.startsWith("/support") || p.startsWith("/settings") },
];
const RIDER: Item[] = [
  { href: "/rider", label: "nav.home", icon: Bike, match: (p) => p === "/rider" || p.startsWith("/rider/job") || p.startsWith("/rider/demand") },
  { href: "/rider/earnings", label: "nav.earnings", icon: BarChart3, match: (p) => p.startsWith("/rider/earnings") || p.startsWith("/rider/ratings") },
  { href: "/rider/wallet", label: "nav.wallet", icon: Wallet },
  { href: "/inbox", label: "nav.inbox", icon: Bell },
  { href: "/rider/account", label: "nav.account", icon: User, match: (p) => p.startsWith("/rider/account") || p.startsWith("/rider/onboarding") || p.startsWith("/rider/profile") || p.startsWith("/rider/announcements") || p.startsWith("/support") || p.startsWith("/settings") },
];

function ModeSwitch({ className }: { className?: string }) {
  const { t } = useT();
  const { me, role, switchRole } = useAuth();
  if (!me?.customer_profile || !me.rider_profile) return null;
  const approved = me.rider_profile.is_verified || me.rider_profile.verification_status === "approved" || me.rider_profile.verification_status === "verified";
  const pick = (next: "customer" | "rider") => {
    if (role === next) return;
    switchRole(next, next === "rider" && !approved ? "/rider/onboarding" : undefined);
  };
  return (
    <div role="group" aria-label={t("Account mode")} className={clsx("grid grid-cols-2 rounded-full bg-slate-100 p-0.5 text-xs font-semibold", className)}>
      <button type="button" aria-pressed={role === "customer"} onClick={() => pick("customer")} className={clsx("h-8 rounded-full px-3", role === "customer" ? "bg-white text-brand-800 shadow-sm" : "text-muted")}>{t("Customer")}</button>
      <button type="button" aria-pressed={role === "rider"} onClick={() => pick("rider")} className={clsx("h-8 rounded-full px-3", role === "rider" ? "bg-white text-brand-800 shadow-sm" : "text-muted")}>{t("Rider")}</button>
    </div>
  );
}

function useUnread(enabled: boolean) {
  const q = useQuery(() => api.notifications.list(true), [], { pollMs: 30000, enabled });
  return q.data?.unread_count ?? 0;
}

export function AppShell({ need, children }: { need: Role | "any"; children: ReactNode }) {
  const { role, loading, me } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useT();
  const ok = !loading && !!me && (need === "any" ? role === "customer" || role === "rider" : role === need);
  useEffect(() => {
    if (loading) return;
    if (!me) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (role === "staff") {
      router.replace("/login?staff=1");
      return;
    }
    const handoff = roleHandoffPath();
    if (handoff && pathname === handoff) {
      clearRoleHandoff();
      return;
    }
    if (need !== "any" && role !== need) {
      const home = role === "rider" ? "/rider" : "/home";
      const dest = handoff && ((role === "rider" && handoff.startsWith("/rider")) || (role === "customer" && !handoff.startsWith("/rider"))) ? handoff : home;
      if (pathname !== dest) router.replace(dest);
    }
  }, [loading, me, role, need, router, pathname]);
  const unread = useUnread(ok);
  const items = role === "rider" ? RIDER : CUSTOMER;

  if (!ok)
    return (
      <div className="mx-auto max-w-lg space-y-4 p-4" aria-busy="true">
        <Skeleton className="h-12 w-40" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );

  const active = (it: Item) => (it.match ? it.match(pathname) : pathname === it.href || pathname.startsWith(it.href + "/"));
  return (
    <div className="lg:flex lg:min-h-dvh">
      {/* desktop rail */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-white px-4 py-6 lg:flex">
        <Link href={role === "rider" ? "/rider" : "/home"} className="px-2">
          <Logo />
        </Link>
        <p className="mt-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted">{role === "rider" ? t("Rider") : t("Customer")}</p>
        <ModeSwitch className="mx-2 mt-3" />
        <nav aria-label={t("Main")} className="mt-8 flex flex-col gap-1">
          {items.map((it) => (
            <Link key={it.href} href={it.href} aria-current={active(it) ? "page" : undefined} className={clsx("flex h-12 items-center gap-3 rounded-2xl px-3 font-semibold transition", active(it) ? "bg-brand-700 text-white" : "text-ink hover:bg-brand-50")}>
              <it.icon className="h-5 w-5" />
              <span className="flex-1">{t(it.label)}</span>
              {it.href === "/inbox" && unread > 0 && <span className="rounded-full bg-gold-400 px-2 text-xs font-bold text-brand-900">{unread}</span>}
            </Link>
          ))}
          <Link href="/support" className="mt-4 flex h-12 items-center gap-3 rounded-2xl px-3 font-semibold text-muted hover:bg-brand-50">
            <LifeBuoy className="h-5 w-5" />{" "}{t("Help")}</Link>
        </nav>
      </aside>
      <main id="main" className={clsx("mx-auto w-full max-w-lg px-4 pb-28 lg:max-w-3xl lg:px-8 lg:pb-10 lg:pt-6", pathname === "/home" ? "relative isolate overflow-x-clip pt-0" : "pt-1")}>
        <ModeSwitch className="mb-3 lg:hidden" />
        {children}
      </main>
      {/* mobile bottom nav */}
      <nav aria-label={t("Main")} className="pb-safe fixed inset-x-0 bottom-0 z-[1000] border-t border-line bg-white/95 backdrop-blur lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {items.map((it) => {
            const on = active(it);
            return (
              <li key={it.href} className="flex-1">
                <Link href={it.href} aria-current={on ? "page" : undefined} className={clsx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", on ? "text-brand-700" : "text-muted")}>
                  <span className={clsx("flex h-8 w-14 items-center justify-center rounded-full transition", on && "bg-brand-50")}>
                    <it.icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.4 : 2} />
                  </span>
                  {t(it.label)}
                  {it.href === "/inbox" && unread > 0 && (
                    <span className="absolute right-[calc(50%-22px)] top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-400 px-1 text-[10px] font-bold text-brand-900" aria-label={t("{n} unread", { n: unread })}>
                      {unread}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
