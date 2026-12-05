"use client";

import { ArrowRight, Gift, Home as HomeIcon, MapPin, Search, Star, Tag } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Map } from "@/components/Map";
import { useAuth, useConfig, useLocation, useQuery } from "@/components/providers";
import { Badge, Card, ServiceIcon, Skeleton, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, isActive, money, service } from "@/lib/format";
import { useT } from "@/lib/i18n";

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { timeZone: "Africa/Accra", hour: "2-digit", hour12: false }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function CustomerHome() {
  const { me } = useAuth();
  const { config } = useConfig();
  const { t } = useT();
  const { pos } = useLocation();
  const bookings = useQuery(() => api.bookings.list(), [], { pollMs: 15000 });
  const saved = useQuery(() => api.places.list(), []);
  const refs = useQuery(() => api.referrals.mine(), []);
  const promos = useQuery(() => api.promos.list(), []);
  const topPromo = promos.data?.saved ?? promos.data?.results[0];
  const promoCount = promos.data?.results.length ?? 0;
  const first = (me?.customer_profile?.full_name || "").split(" ")[0];
  const active = useMemo(() => bookings.data?.find((b) => isActive(b.status)), [bookings.data]);
  const recent = useMemo(() => bookings.data?.filter((b) => !isActive(b.status)).slice(0, 3) ?? [], [bookings.data]);
  const services = config?.services ?? [];

  return (
    <div className="space-y-5 pt-3">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-muted">{greeting()}</p>
          <h1 className="text-2xl font-extrabold text-brand-900">{first ? `${first} 👋` : t("home.greeting")}</h1>
        </div>
        <Link href="/account" aria-label="Account" className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 font-bold text-white">
          {(first || "R")[0]}
        </Link>
      </header>

      {active && (
        <Link href={`/trips/${active.id}`} className="slide-up block rounded-3xl bg-brand-800 p-4 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <ServiceIcon value={active.service_type} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gold-300">{t("home.activeTrip")}</p>
              <p className="truncate font-bold">{active.status_message || service(active.service_type).label}</p>
              {active.tracking?.rider?.eta_minutes != null && <p className="text-sm text-white/80">Rider {active.tracking.rider.eta_minutes} min away</p>}
            </div>
            <ArrowRight className="h-5 w-5 text-gold-300" />
          </div>
        </Link>
      )}

      {/* Where to */}
      <Link href="/book?service=okada" className="flex h-16 items-center gap-3 rounded-3xl bg-white px-5 shadow-[0_12px_30px_-18px_rgba(11,30,91,.5)] ring-1 ring-line">
        <Search className="h-6 w-6 text-brand-700" />
        <span className="flex-1 text-lg font-bold text-ink">{t("home.whereTo")}</span>
        <span className="rounded-full bg-gold-400 px-3 py-1.5 text-xs font-bold text-brand-900">Now</span>
      </Link>

      {/* Services */}
      <section aria-label="Services">
        <div className="grid grid-cols-3 gap-3">
          {!config && [0, 1, 2].map((i) => <Skeleton key={i} className="h-[132px] rounded-3xl" />)}
          {services.map((s) => {
            const meta = service(s.key);
            const content = (
              <>
                <ServiceIcon value={s.key} size={52} />
                <span className="mt-2 text-[15px] font-bold text-ink">{meta.short}</span>
                <span className="text-[11px] leading-tight text-muted">{s.bookable ? meta.tagline : s.availability === "coming_soon" ? "Coming soon" : "Paused right now"}</span>
              </>
            );
            return s.bookable ? (
              <Link key={s.key} href={`/book?service=${s.key}`} className="card flex flex-col items-center px-2 py-4 text-center transition active:scale-[.98]">
                {content}
              </Link>
            ) : (
              <div key={s.key} aria-disabled className="card flex flex-col items-center px-2 py-4 text-center opacity-55">
                {content}
              </div>
            );
          })}
        </div>
      </section>

      {/* Offers: referral + promotions, right under the services so they're easy to find */}
      <section aria-label="Offers" className="grid grid-cols-2 gap-3" data-testid="home-offers">
        {refs.loading ? (
          <Skeleton className="h-[124px] rounded-3xl" />
        ) : (
          <Link href="/account/referrals" className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-gold-300 to-gold-400 p-4 text-brand-900 shadow-[0_12px_30px_-18px_rgba(245,176,0,.9)]" data-testid="invite-card">
            <Gift className="h-7 w-7" />
            <div className="mt-2">
              <p className="font-extrabold leading-tight">Invite friends{refs.data && Number(refs.data.referrer_bonus) > 0 ? `, get ${money(refs.data.referrer_bonus)}` : ""}</p>
              <p className="mt-0.5 text-xs font-medium">{refs.data?.my_code ? `Your code ${refs.data.my_code}` : "Share Rydnow"}</p>
            </div>
          </Link>
        )}
        {promos.loading ? (
          <Skeleton className="h-[124px] rounded-3xl" />
        ) : (
          <Link href="/account/promotions" className="flex flex-col justify-between rounded-3xl bg-brand-800 p-4 text-white shadow-[0_12px_30px_-18px_rgba(11,30,91,.8)]" data-testid="promos-card">
            <span className="flex items-center justify-between">
              <Tag className="h-7 w-7 text-gold-300" />
              {promoCount > 0 && <span className="rounded-full bg-gold-400 px-2 py-0.5 text-xs font-extrabold text-brand-900">{promoCount}</span>}
            </span>
            <div className="mt-2">
              <p className="font-extrabold leading-tight">{topPromo ? (promos.data?.saved ? `${topPromo.code} saved` : topPromo.discount_label) : "Promotions"}</p>
              <p className="mt-0.5 line-clamp-1 text-xs text-white/80">{topPromo ? (promos.data?.saved ? "On your next trip" : topPromo.name || `Code ${topPromo.code}`) : "Have a promo code? Add it here"}</p>
            </div>
          </Link>
        )}
      </section>

      {/* Saved places */}
      {(saved.data?.length ?? 0) > 0 && (
        <section aria-label={t("home.saved")}>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {saved.data!.slice(0, 6).map((p) => (
              <Link key={p.id} href={`/book?service=okada&to=${p.id}`} className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-white pl-3 pr-4 text-sm font-semibold ring-1 ring-line">
                {p.is_default ? <HomeIcon className="h-4 w-4 text-brand-700" /> : <Star className="h-4 w-4 text-gold-500" />}
                {p.name}
              </Link>
            ))}
            <Link href="/account/places" className="flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-brand-700 ring-1 ring-dashed ring-brand-200">
              <MapPin className="h-4 w-4" /> Add place
            </Link>
          </div>
        </section>
      )}

      <Card className="overflow-hidden p-0">
        <Map height={170} me={pos} interactive={false} />
        <div className="flex items-center justify-between px-4 py-3 text-sm">
          <span className="text-muted">{pos ? "Riders are active near you" : "Turn on location for faster pickup"}</span>
          {config?.services.some((s) => s.fare?.is_placeholder) && <Badge tone="gold">Sample prices</Badge>}
        </div>
      </Card>

      {/* Recent */}
      <section aria-label={t("home.recent")}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">{t("home.recent")}</h2>
          <Link href="/trips" className="text-sm font-semibold text-brand-700">
            See all
          </Link>
        </div>
        {bookings.loading ? (
          <div className="space-y-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : recent.length ? (
          <ul className="space-y-2">
            {recent.map((b) => (
              <li key={b.id}>
                <Link href={`/trips/${b.id}`} className="card flex items-center gap-3 p-3">
                  <ServiceIcon value={b.service_type} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{b.destination?.address || b.pickup.address}</p>
                    <p className="text-xs text-muted">{dateTime(b.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{money(b.total_fare)}</p>
                    <StatusBadge status={b.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-white p-4 text-sm text-muted ring-1 ring-line">Your trips will show here. Tap “Where to?” to book your first ride.</p>
        )}
      </section>

    </div>
  );
}
