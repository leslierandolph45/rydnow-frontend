"use client";

import { Bell, Bike, Briefcase, FileText, Gift, LifeBuoy, LogOut, MapPin, Repeat, RotateCcw, ShieldCheck, Tag, Trash2, User, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth, useConfirm, useQuery, useToast } from "@/components/providers";
import { SocialLinks } from "@/components/SocialLinks";
import { Badge, Card, Row, TopBar } from "@/components/ui";
import { api, ApiError, DEMO_MODE, errorMessage } from "@/lib/api";
import { initials, money, prettyPhone } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SupportEmailCard } from "@/components/SupportContact";
import { RatingBadge } from "@/components/RatingBadge";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";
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
  const [deleteOpen, setDeleteOpen] = useState(false);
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
      title: t("Become a rider?"),
      body: t("This adds a rider profile to your account. You can still book rides as a customer, and you can switch back any time."),
      confirmLabel: t("Become a rider"),
    });
    if (!r.ok) return;
    setBecoming(true);
    try {
      const res = await api.auth.becomeRider();
      signIn(res.access, res.refresh, "rider");
      toast("success", t("You're set up to ride. Finish your application to start earning."));
      router.push("/rider/onboarding");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) toast("error", t("Becoming a rider isn't available yet. Please try again shortly."));
      else toast("error", errorMessage(e));
    } finally {
      setBecoming(false);
    }
  }

  return (
    <div>
      <TopBar title={t("Account")} back={false} />
      <Card className="flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-700 text-xl font-bold text-white ring-4 ring-gold-200">{initials(name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{t(name) || t("Your profile")}</p>
          <p className="text-sm text-muted">{prettyPhone(me?.phone)}</p>
          {p.data && (
            <p className="mt-1 text-xs text-muted">{t("{total_bookings} trips", { total_bookings: p.data.total_bookings })} · <RatingBadge rating={p.data.rating_average} count={p.data.rating_count} customer showTier="none" iconClassName="h-3 w-3" />
            </p>
          )}
        </div>
      </Card>
      {p.data && Number(p.data.outstanding_fees) > 0 && <Badge tone="red" className="mt-3">{t("Outstanding fees {money}", { money: money(p.data.outstanding_fees) })}</Badge>}

      <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-gold-200">
        <Row
          onClick={() => {
            if (becoming) return;
            if (!rider) void becomeRider();
            else switchRole("rider", approved ? "/rider" : "/rider/onboarding");
          }}
          icon={<Bike className="h-5 w-5" />}
          title={t(riderTitle)}
          subtitle={becoming ? t("Setting up your rider profile…") : t(riderHint)}
        />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-gold-200" aria-label={t("Rewards")}>
        <Row href="/account/referrals" icon={<Gift className="h-5 w-5 text-gold-600" />} title={t("Refer and earn")} subtitle={refs.data && Number(refs.data.referrer_bonus) > 0 ? t("Get {money} for every friend who rides", { money: money(refs.data.referrer_bonus) }) : t("Invite friends to Rydnow")} />
        <Row href="/account/gift-cards" icon={<Gift className="h-5 w-5 text-gold-600" />} title={t("Gift cards")} subtitle={t("Buy, share and redeem gift cards")} />
        <Row href="/account/promotions" icon={<Tag className="h-5 w-5 text-gold-600" />} title={t("Promotions")} subtitle={promos.data?.saved_code ? t("{saved_code} saved for your next booking", { saved_code: promos.data.saved_code }) : promoCount ? t("{promoCount} offer{v} available · add a code", { promoCount: promoCount, v: promoCount > 1 ? "s" : "" }) : t("Add a promo code")} />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/account/profile" icon={<User className="h-5 w-5" />} title={t("Profile")} subtitle={t("Name, email and language")} />
        <Row href="/account/places" icon={<MapPin className="h-5 w-5" />} title={t("Saved places")} subtitle={t("Home, work and favourite spots")} />
        <Row href="/account/safety" icon={<ShieldCheck className="h-5 w-5" />} title={t("Safety")} subtitle={t("Emergency contacts and trip sharing")} />
        <Row href="/account/recurring" icon={<Repeat className="h-5 w-5" />} title={t("Repeat bookings")} subtitle={t("Daily rides and weekly waste pickups")} />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/account/business" icon={<Briefcase className="h-5 w-5" />} title={t("Business account")} subtitle={t("Team bookings and monthly invoices")} />
        <Row href="/account/waste" icon={<Trash2 className="h-5 w-5" />} title={t("Waste sites")} subtitle={t("Compounds and flats for collection")} />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/support" icon={<LifeBuoy className="h-5 w-5" />} title={t("Help and disputes")} subtitle={t("Report a problem with a trip")} />
        <Row href="/settings" icon={<Bell className="h-5 w-5" />} title={t("Notifications and language")} />
        {DEMO_MODE && (
          <Row
            onClick={async () => {
              const r = await confirm({ title: t("Reset demo data?"), body: t("All sample trips and balances go back to the start."), confirmLabel: t("Reset") });
              if (!r.ok) return;
              const { resetDemo } = await import("@/lib/demo");
              resetDemo();
              window.location.reload();
            }}
            icon={<RotateCcw className="h-5 w-5" />}
            title={t("Reset demo data")}
          />
        )}
        <Row
          onClick={async () => {
            const r = await confirm({ title: t("Sign out?"), confirmLabel: t("common.signOut") });
            if (r.ok) logout();
          }}
          icon={<LogOut className="h-5 w-5 text-red-600" />}
          title={<span className="text-red-600">{t("common.signOut")}</span>}
        />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/privacy-policy" icon={<ShieldCheck className="h-5 w-5" />} title={t("Privacy Policy")} />
        <Row href="/terms" icon={<FileText className="h-5 w-5" />} title={t("Terms of Service")} />
        <Row
          onClick={() => setDeleteOpen(true)}
          icon={<UserX className="h-5 w-5 text-red-600" />}
          title={<span className="text-red-600">{t("Delete account")}</span>}
          subtitle={t("Permanently close your Rydnow account")}
        />
      </div>
      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} />
      <SupportEmailCard subject="Customer support" className="mt-4" />
      <SocialLinks className="mt-8" compact />
      <p className="mt-3 text-center text-xs text-muted">{t("Rydnow · Made for Ghana")}</p>
    </div>
  );
}
