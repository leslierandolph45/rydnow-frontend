"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth, useConfig, useQuery } from "@/components/providers";
import { api, DEMO_MODE } from "@/lib/api";
import { isActive } from "@/lib/format";
import { tr } from "@/lib/translate";

export type Trip = { id: string; service: string; title: string; when: string; fare: string; status: string; href: string };
export type Place = { id: string; name: string; address: string; kind: "home" | "work" | "star"; href: string };
export type ServiceItem = { key: string; bookable: boolean; note?: string };
export type NearbyRider = { key: string; lat: number; lng: number; heading?: number | null; vehicle_type?: string };

export function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { timeZone: "Africa/Accra", hour: "2-digit", hour12: false }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Live device location for the home map, with a clear "denied" flag. */
export function useLiveLocation() {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [state, setState] = useState<"pending" | "ok" | "denied" | "unavailable">("pending");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState("unavailable");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setState("ok");
      },
      (err) => setState(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [attempt]);
  return { pos, state, retry: () => { setState("pending"); setAttempt((a) => a + 1); } };
}

const POLL_MS = 12000;

/** Nearby available riders, polled every ~12 s while the page is visible. */
export function useNearbyRiders(pos: { lat: number; lng: number } | null) {
  const [riders, setRiders] = useState<NearbyRider[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const last = useRef<{ lat: number; lng: number } | null>(null);
  // Round to ~100 m so small GPS jitter does not restart polling.
  const lat = pos ? Math.round(pos.lat * 1000) / 1000 : null;
  const lng = pos ? Math.round(pos.lng * 1000) / 1000 : null;
  useEffect(() => {
    if (lat == null || lng == null) return;
    last.current = { lat, lng };
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === "visible") {
        try {
          const res = await api.nearbyRiders(lat, lng);
          if (!stopped) {
            setRiders(res.riders ?? []);
            setCount(res.count ?? (res.riders ?? []).length);
          }
        } catch {
          /* keep the last known riders */
        }
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        if (timer) clearTimeout(timer);
        void tick();
      }
    };
    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [lat, lng]);
  return { riders, count };
}

export function useHomeData() {
  const { me } = useAuth();
  const { config } = useConfig();
  const bookings = useQuery(() => api.bookings.list(), [], { pollMs: 15000 });
  const saved = useQuery(() => api.places.list(), []);
  const refs = useQuery(() => api.referrals.mine(), []);
  const promos = useQuery(() => api.promos.list(), []);
  const wallet = useQuery(() => api.wallet.get(), []);
  const gifts = useQuery(() => api.gifts.summary(), []);
  const notif = useQuery(() => api.notifications.list(true), [], { pollMs: 30000 });

  const first = (me?.customer_profile?.full_name || "").split(" ")[0];
  const active = useMemo(() => bookings.data?.find((b) => isActive(b.status)), [bookings.data]);

  const recent: Trip[] = useMemo(
    () =>
      (bookings.data ?? [])
        .filter((b) => !isActive(b.status))
        .slice(0, 3)
        .map((b) => ({
          id: String(b.id),
          service: b.service_type,
          title: b.destination?.address || b.pickup.address,
          when: new Date(b.created_at).toLocaleString("en-GB", { timeZone: "Africa/Accra", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
          fare: String(b.total_fare),
          status: b.status,
          href: `/trips/${b.id}`,
        })),
    [bookings.data],
  );

  const places: Place[] = useMemo(
    () =>
      (saved.data ?? []).slice(0, 6).map((p) => ({
        id: String(p.id),
        name: p.name,
        address: p.address,
        kind: /^home$/i.test(p.name) ? "home" : /^work|office$/i.test(p.name) ? "work" : "star",
        href: `/book?service=okada&to=${p.id}`,
      })),
    [saved.data],
  );

  const services: ServiceItem[] = (config?.services ?? []).map((s) => ({
    key: s.key,
    bookable: s.bookable,
    note: s.bookable ? undefined : s.availability === "coming_soon" ? "Coming soon" : "Paused",
  }));

  const topPromo = promos.data?.saved ?? promos.data?.results[0];
  return {
    first,
    active,
    recent,
    places,
    services,
    configLoaded: !!config,
    bookingsLoading: bookings.loading,
    walletLoading: wallet.loading,
    walletError: !!wallet.error,
    wallet: wallet.data ? wallet.data.balance : null,
    // Demo mode has no gift-card data; show zero there rather than a fake balance.
    giftsLoading: gifts.loading,
    gift: gifts.data ? gifts.data.gift_balance : gifts.error ? (DEMO_MODE ? "0.00" : null) : null,
    giftError: !!gifts.error && !DEMO_MODE,
    referralBonus: refs.data?.referrer_bonus ?? null,
    referralCode: refs.data?.my_code ?? null,
    promoCount: promos.data?.results.length ?? 0,
    promoTitle: topPromo ? (promos.data?.saved ? tr("{code} saved", { code: topPromo.code }) : topPromo.discount_label) : "Promotions",
    promoSub: topPromo ? (promos.data?.saved ? "On your next trip" : topPromo.name || tr("Code {code}", { code: topPromo.code })) : "Have a promo code? Add it here",
    unread: notif.data?.unread_count ?? 0,
  };
}
