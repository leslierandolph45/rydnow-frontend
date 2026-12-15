"use client";

import clsx from "clsx";
import { ArrowRight, Bell, ChevronRight, Clock, Gift, LocateFixed, MapPinOff, Plus, Search, Tag, Wallet } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { greeting, useHomeData, useLiveLocation, useNearbyRiders } from "@/components/home/useHomeData";
import { Map } from "@/components/Map";
import { ServiceGlyph, ServiceIcon, Skeleton, StatusBadge } from "@/components/ui";
import { money, service } from "@/lib/format";

function PlaceGlyph({ kind, className }: { kind: "home" | "work" | "star"; className?: string }) {
  if (kind === "home")
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  if (kind === "work")
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />
    </svg>
  );
}

function SectionTitle({ children, href, action = "See all" }: { children: React.ReactNode; href?: string; action?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between">
      <h2 className="text-[17px] font-extrabold tracking-tight text-brand-900">{children}</h2>
      {href && (
        <Link href={href} className="text-[13px] font-bold text-brand-700">
          {action}
        </Link>
      )}
    </div>
  );
}

/** Customer home, map-first: live map with your location and nearby riders, floating search card, bottom sheet. */
export default function CustomerHome() {
  const d = useHomeData();
  const loc = useLiveLocation();
  const near = useNearbyRiders(loc.pos);
  const [open, setOpen] = useState(false);
  const dragY = useRef(0);
  const dragged = useRef(false);

  const nearby = near.riders.map((r) => ({ key: r.key, lat: r.lat, lng: r.lng, heading: r.heading ?? undefined }));
  const ridersLabel =
    !loc.pos ? null : near.count == null ? "Looking for riders near you…" : near.count === 0 ? "No riders available near you right now" : `${near.count} rider${near.count === 1 ? "" : "s"} active near you`;

  return (
    <div className="relative bg-surface lg:min-h-[calc(100dvh-3rem)]">
      {/* Map hero */}
      <div className="fixed inset-x-0 bottom-0 top-0 -z-0 lg:absolute lg:left-0 lg:right-0" aria-hidden={false}>
        <div className="home-map absolute inset-x-0 top-0 h-[64dvh] lg:h-full">
          <Map height="100%" me={loc.pos} nearby={nearby} interactive fit={!loc.pos} locateButton={false} />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/75 to-transparent" />
        </div>
      </div>

      {/* Floating top card */}
      <div className="relative z-20 mx-auto w-full max-w-lg px-4 pt-3">
        <div className="flex items-center gap-2">
          <Link href="/account" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-white/95 py-1.5 pl-1.5 pr-4 shadow-[0_8px_22px_rgba(11,30,91,.18)]" aria-label="Account">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-base font-extrabold text-white">{(d.first || "R")[0].toUpperCase()}</span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold text-muted">{greeting()}</span>
              <span className="block truncate text-[15px] font-extrabold text-brand-900">{d.first || "Welcome"}</span>
            </span>
          </Link>
          <Link
            href="/inbox"
            aria-label={d.unread ? `Inbox, ${d.unread} unread` : "Inbox"}
            className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-brand-900 shadow-[0_6px_18px_rgba(11,30,91,.18)]"
          >
            <Bell className="h-5 w-5" />
            {d.unread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-gold-500 ring-2 ring-white" />}
          </Link>
        </div>

        <div className="mt-3 rounded-3xl bg-white p-3 shadow-[0_16px_36px_-12px_rgba(11,30,91,.35)]">
          <Link href="/book?service=okada" className="flex h-14 items-center gap-3 rounded-2xl bg-brand-900 px-4 text-white">
            <Search className="h-5 w-5 text-gold-400" strokeWidth={2.6} />
            <span className="flex-1 text-[17px] font-bold">Where to?</span>
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-gold-300">
              <Clock className="h-3.5 w-3.5" /> Now
            </span>
          </Link>
          <div className="mt-2.5 grid grid-cols-3 gap-2" aria-label="Services">
            {!d.configLoaded && [0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-xl" />)}
            {d.services.map((s) => {
              const meta = service(s.key);
              const inner = (
                <>
                  <ServiceGlyph value={s.key} className="h-[18px] w-[18px]" />
                  <span>{meta.short}</span>
                </>
              );
              const cls = "flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-50 text-[13.5px] font-bold text-brand-900";
              return s.bookable ? (
                <Link key={s.key} href={`/book?service=${s.key}`} className={`${cls} transition active:scale-[.98]`}>
                  {inner}
                </Link>
              ) : (
                <span key={s.key} aria-disabled title={s.note} className={`${cls} opacity-50`}>
                  {inner}
                </span>
              );
            })}
          </div>
        </div>

        {(loc.state === "denied" || loc.state === "unavailable") && !loc.pos && (
          <div role="status" className="mt-3 flex items-start gap-3 rounded-2xl bg-white/95 p-3 shadow-[0_8px_22px_rgba(11,30,91,.18)]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-700">
              <MapPinOff className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-brand-900">{loc.state === "denied" ? "Location is turned off" : "Can't find your location"}</p>
              <p className="text-xs text-muted">
                {loc.state === "denied" ? "Allow location for Rydnow in your browser or phone settings to see yourself and nearby riders on the map." : "Check that location is on, then try again."}
              </p>
            </div>
            <button type="button" onClick={loc.retry} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand-700 px-3 text-xs font-bold text-white">
              <LocateFixed className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        )}
      </div>

      {/* Spacer so the sheet starts over the lower part of the map */}
      <div aria-hidden className="h-[calc(64dvh-330px)] min-h-[40px]" />

      {/* Bottom sheet */}
      <section
        aria-label="Shortcuts and offers"
        className={clsx(
          "z-30 mx-auto flex w-full max-w-lg flex-col rounded-t-[30px] bg-white shadow-[0_-12px_34px_rgba(11,30,91,.18)]",
          open ? "fixed inset-x-0 bottom-0 top-[120px] lg:absolute" : "relative",
        )}
      >
        {/* Locate button sits just above the sheet's top edge, so the sheet never covers it. Hidden
            while the sheet is expanded, when the map is covered. */}
        {!open && (
          <button
            type="button"
            aria-label="Centre on my location"
            onClick={() => window.dispatchEvent(new Event("rn-map-locate"))}
            className="absolute -top-[54px] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-700 shadow-[0_4px_14px_rgba(11,30,91,.22)] ring-1 ring-black/5 transition active:scale-95"
          >
            <LocateFixed className="h-5 w-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (dragged.current) return;
            setOpen((v) => !v);
          }}
          onPointerDown={(e) => {
            dragged.current = false;
            dragY.current = e.clientY;
          }}
          onPointerUp={(e) => {
            const dy = e.clientY - dragY.current;
            if (dy < -30) {
              setOpen(true);
              dragged.current = true;
            } else if (dy > 30) {
              setOpen(false);
              dragged.current = true;
            }
          }}
          aria-expanded={open}
          aria-label={open ? "Show more of the map" : "Expand shortcuts"}
          className="flex h-7 shrink-0 touch-none items-center justify-center"
        >
          <span className="h-1.5 w-11 rounded-full bg-slate-300" />
        </button>
        <div className={clsx("space-y-5 px-5 pb-6 pt-1", open && "min-h-0 flex-1 overflow-y-auto overscroll-contain")}>
          {ridersLabel && (
            <p className="-mt-1 flex items-center gap-2 text-[12.5px] font-semibold text-muted" data-testid="home-riders-label">
              <span className={clsx("h-2 w-2 rounded-full", near.count ? "bg-emerald-500" : "bg-slate-300")} />
              {ridersLabel}
            </p>
          )}

          {d.active && (
            <Link href={`/trips/${d.active.id}`} className="flex items-center gap-3 rounded-2xl bg-brand-900 px-4 py-3 text-white" data-testid="home-active-trip">
              <ServiceIcon value={d.active.service_type} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-gold-300">Active trip</span>
                <span className="block truncate text-sm font-bold">{d.active.status_message || service(d.active.service_type).label}</span>
                {d.active.tracking?.rider?.eta_minutes != null && <span className="block text-xs text-white/80">Rider {d.active.tracking.rider.eta_minutes} min away</span>}
              </span>
              <ArrowRight className="h-4 w-4 text-gold-400" />
            </Link>
          )}

          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Saved places">
            {d.places.map((p) => (
              <Link key={p.id} href={p.href} className="flex shrink-0 items-center gap-2.5 rounded-2xl bg-surface py-2 pl-2.5 pr-4 ring-1 ring-line">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-brand-700 ring-1 ring-line">
                  <PlaceGlyph kind={p.kind} className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[13.5px] font-bold text-brand-900">{p.name}</span>
                  <span className="block max-w-[120px] truncate text-[11px] text-muted">{p.address}</span>
                </span>
              </Link>
            ))}
            <Link href="/account/places" className="flex h-[54px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-[13px] font-bold text-brand-700 ring-1 ring-dashed ring-brand-200">
              <Plus className="h-4 w-4" /> {d.places.length ? "Add" : "Add place"}
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link href="/wallet" className="flex items-center gap-3 rounded-2xl bg-brand-900 px-3.5 py-3 text-white">
              <Wallet className="h-5 w-5 shrink-0 text-gold-400" />
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-white/70">Wallet</span>
                {d.walletLoading ? <Skeleton className="mt-1 h-4 w-16" /> : <span className="block text-[15px] font-extrabold">{d.wallet != null ? money(d.wallet) : "—"}</span>}
              </span>
            </Link>
            <Link href="/account/gift-cards" className="flex items-center gap-3 rounded-2xl bg-gold-400 px-3.5 py-3 text-brand-900">
              <Gift className="h-5 w-5 shrink-0" />
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-brand-900/70">Gift balance</span>
                {d.giftsLoading ? <Skeleton className="mt-1 h-4 w-16" /> : <span className="block text-[15px] font-extrabold">{d.gift != null ? money(d.gift) : "—"}</span>}
              </span>
            </Link>
          </div>

          <section aria-label="Offers" data-testid="home-offers">
            <SectionTitle href="/account/promotions" action="All offers">
              Offers
            </SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/account/promotions" className="rounded-2xl bg-brand-50 p-3.5" data-testid="promos-card">
                <span className="flex items-center justify-between">
                  <Tag className="h-5 w-5 text-brand-700" />
                  {d.promoCount > 0 && <span className="rounded-full bg-brand-700 px-2 text-[11px] font-extrabold text-white">{d.promoCount}</span>}
                </span>
                <span className="mt-2 block truncate text-[14px] font-extrabold text-brand-900">{d.promoTitle}</span>
                <span className="block truncate text-[11.5px] text-muted">{d.promoSub}</span>
              </Link>
              <Link href="/account/referrals" className="rounded-2xl bg-gold-50 p-3.5 ring-1 ring-gold-100" data-testid="invite-card">
                <Gift className="h-5 w-5 text-gold-600" />
                <span className="mt-2 block truncate text-[14px] font-extrabold text-brand-900">Invite friends</span>
                <span className="block truncate text-[11.5px] text-muted">{d.referralBonus && Number(d.referralBonus) > 0 ? `Get ${money(d.referralBonus)}` : d.referralCode ? `Code ${d.referralCode}` : "Share Rydnow"}</span>
              </Link>
            </div>
          </section>

          <section aria-label="Recent trips">
            <SectionTitle href="/trips">Recent</SectionTitle>
            {d.bookingsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : d.recent.length ? (
              <ul className="divide-y divide-line">
                {d.recent.map((t) => (
                  <li key={t.id}>
                    <Link href={t.href} className="flex items-center gap-3 py-2.5">
                      <ServiceIcon value={t.service} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-bold text-brand-900">{t.title}</span>
                        <span className="block text-xs text-muted">
                          {service(t.service).short} · {t.when}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <span className="text-[14px] font-extrabold text-brand-900">{money(t.fare)}</span>
                        <StatusBadge status={t.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-surface p-4 text-sm text-muted">Your trips will show here. Tap “Where to?” to book your first ride.</p>
            )}
          </section>

          {!open && (
            <button type="button" onClick={() => setOpen(true)} className="mx-auto flex items-center gap-1 text-xs font-bold text-brand-700">
              See more <ChevronRight className="h-3.5 w-3.5 rotate-90" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
