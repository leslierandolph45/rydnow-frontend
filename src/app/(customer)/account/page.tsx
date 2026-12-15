"use client";

import { Bell, Bike, Briefcase, Gift, LifeBuoy, LogOut, MapPin, Repeat, RotateCcw, ShieldCheck, Tag, Trash2, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth, useConfirm, useQuery, useToast } from "@/components/providers";
import { SocialLinks } from "@/components/SocialLinks";
import { Badge, Card, Row, TopBar } from "@/components/ui";
import { api, ApiError, DEMO_MODE, errorMessage } from "@/lib/api";
import { initials, money, prettyPhone } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { CustomerProfile } from "@/lib/types";

function riderApproved(status: string, verified: boolean) {
  return verified || status === "approved" || status === "verified";
}

export default function Account() {
  const { me, logout, signIn, switchRole } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();
  const { t } = useT();
  const [becoming, setBecoming] = useState(false);
  const p = useQuery(() => api.profile.get() as Promise<CustomerProfile>, []);
  const refs = useQuery(() => api.referrals.mine(), []);
  const promos = useQuery(() => api.promos.list(), []);
  const promoCount = promos.data?.results.length ?? 0;
  const name = p.data?.full_name || me?.customer_profile?.full_name || "";
  const rider = me?.rider_profile;
  const approved = rider ? riderApproved(rider.verification_status, rider.is_verified) : false;
  const riderTitle = !rider ? t("account.becomeRider") : rider.verification_status === "under_review" ? t("account.riderAccount") : approved ? t("account.switchRider") : t("account.continueRider");
  const riderHint = !rider ? t("account.becomeRiderHint") : rider.verification_status === "under_review" ? t("account.riderReview") : approved ? t("account.becomeRiderHint") : t("account.continueRiderHint");

  async function becomeRider() {
    const r = await confirm({
      title: "Become a rider?",
      body: "This adds a rider profile to your account. You can still book rides as a customer, and you can switch back any time.",
      confirmLabel: "Become a rider",
    });
    if (!r.ok) return;
    setBecoming(true);
    try {
      const res = await api.auth.becomeRider();
      signIn(res.access, res.refresh, "rider");
      toast("success", "You're set up to ride. Finish your application to start earning.");
      router.push("/rider/onboarding");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) toast("error", "Becoming a rider isn't available yet. Please try again shortly.");
      else toast("error", errorMessage(e));
    } finally {
      setBecoming(false);
    }
  }

  return (
    <div>
      <TopBar title="Account" back={false} />
      <Card className="flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-700 text-xl font-bold text-white ring-4 ring-gold-200">{initials(name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{name || "Your profile"}</p>
          <p className="text-sm text-muted">{prettyPhone(me?.phone)}</p>
          {p.data && (
            <p className="mt-1 text-xs text-muted">
              {p.data.total_bookings} trips{p.data.rating_average ? ` · ★ ${Number(p.data.rating_average).toFixed(1)}` : ""}
            </p>
          )}
        </div>
      </Card>
      {p.data && Number(p.data.outstanding_fees) > 0 && <Badge tone="red" className="mt-3">Outstanding fees {money(p.data.outstanding_fees)}</Badge>}

      <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-gold-200">
        <Row
          onClick={() => {
            if (becoming) return;
            if (!rider) void becomeRider();
            else switchRole("rider", approved ? "/rider" : "/rider/onboarding");
          }}
          icon={<Bike className="h-5 w-5" />}
          title={riderTitle}
          subtitle={becoming ? "Setting up your rider profile…" : riderHint}
        />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-gold-200" aria-label="Rewards">
        <Row href="/account/referrals" icon={<Gift className="h-5 w-5 text-gold-600" />} title="Refer and earn" subtitle={refs.data && Number(refs.data.referrer_bonus) > 0 ? `Get ${money(refs.data.referrer_bonus)} for every friend who rides` : "Invite friends to Rydnow"} />
        <Row href="/account/gift-cards" icon={<Gift className="h-5 w-5 text-gold-600" />} title="Gift cards" subtitle="Buy, share and redeem gift cards" />
        <Row href="/account/promotions" icon={<Tag className="h-5 w-5 text-gold-600" />} title="Promotions" subtitle={promos.data?.saved_code ? `${promos.data.saved_code} saved for your next booking` : promoCount ? `${promoCount} offer${promoCount > 1 ? "s" : ""} available · add a code` : "Add a promo code"} />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/account/profile" icon={<User className="h-5 w-5" />} title="Profile" subtitle="Name, email and language" />
        <Row href="/account/places" icon={<MapPin className="h-5 w-5" />} title="Saved places" subtitle="Home, work and favourite spots" />
        <Row href="/account/safety" icon={<ShieldCheck className="h-5 w-5" />} title="Safety" subtitle="Emergency contacts and trip sharing" />
        <Row href="/account/recurring" icon={<Repeat className="h-5 w-5" />} title="Repeat bookings" subtitle="Daily rides and weekly waste pickups" />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/account/business" icon={<Briefcase className="h-5 w-5" />} title="Business account" subtitle="Team bookings and monthly invoices" />
        <Row href="/account/waste" icon={<Trash2 className="h-5 w-5" />} title="Waste sites" subtitle="Compounds and flats for collection" />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/support" icon={<LifeBuoy className="h-5 w-5" />} title="Help and disputes" subtitle="Report a problem with a trip" />
        <Row href="/settings" icon={<Bell className="h-5 w-5" />} title="Notifications and language" />
        {DEMO_MODE && (
          <Row
            onClick={async () => {
              const r = await confirm({ title: "Reset demo data?", body: "All sample trips and balances go back to the start.", confirmLabel: "Reset" });
              if (!r.ok) return;
              const { resetDemo } = await import("@/lib/demo");
              resetDemo();
              window.location.reload();
            }}
            icon={<RotateCcw className="h-5 w-5" />}
            title="Reset demo data"
          />
        )}
        <Row
          onClick={async () => {
            const r = await confirm({ title: "Sign out?", confirmLabel: t("common.signOut") });
            if (r.ok) logout();
          }}
          icon={<LogOut className="h-5 w-5 text-red-600" />}
          title={<span className="text-red-600">{t("common.signOut")}</span>}
        />
      </div>
      <SocialLinks className="mt-8" compact />
      <p className="mt-3 text-center text-xs text-muted">Rydnow · Made for Ghana</p>
    </div>
  );
}
