"use client";

import { Bell, FileCheck2, FileText, Flame, Home, LifeBuoy, LogOut, Megaphone, RotateCcw, ShieldCheck, Star, User, UserX, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth, useConfirm, useQuery, useToast } from "@/components/providers";
import { Badge, Card, Row, TopBar } from "@/components/ui";
import { api, ApiError, DEMO_MODE, errorMessage } from "@/lib/api";
import { initials, prettyPhone } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SupportEmailCard } from "@/components/SupportContact";
import { RiderRatingCard } from "@/components/RiderRatingCard";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";

export default function RiderAccount() {
  const { me, logout, signIn, switchRole } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();
  const { t } = useT();
  const [becoming, setBecoming] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function becomeCustomer() {
    const r = await confirm({
      title: t("Become a customer?"),
      body: t("This adds a customer profile so you can book rides, parcels and waste pickup. Your rider account stays on this number."),
      confirmLabel: t("Become a customer"),
    });
    if (!r.ok) return;
    setBecoming(true);
    try {
      const res = await api.auth.becomeCustomer();
      signIn(res.access, res.refresh, "customer");
      toast("success", t("You can book rides on this account now."));
      router.push("/home");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) toast("error", t("Becoming a customer isn't available yet. Please try again shortly."));
      else toast("error", errorMessage(e));
    } finally {
      setBecoming(false);
    }
  }
  const s = useQuery(() => api.rider.status(), []);
  const name = me?.rider_profile?.full_name || "";
  return (
    <div>
      <TopBar title={t("Account")} back={false} />
      <Card className="flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-700 text-xl font-bold text-white ring-4 ring-gold-200">{initials(name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{t(name)}</p>
          <p className="text-sm text-muted">
            {me?.rider_profile?.rider_code} · {prettyPhone(me?.phone)}
          </p>
          {s.data && (
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge tone={s.data.verification_status === "verified" ? "green" : "gold"}>{t(s.data.verification_status.replace(/_/g, " "))}</Badge>
              <Badge tone="blue">{t(s.data.tier.label)}</Badge>
            </div>
          )}
        </div>
      </Card>
      {s.data && (
        <div className="mt-4">
          <RiderRatingCard rating={s.data.stats.rating_average} meta={s.data.stats} />
        </div>
      )}
      <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-gold-200">
        {me?.customer_profile ? (
          <Row onClick={() => switchRole("customer")} icon={<Home className="h-5 w-5" />} title={t("account.switchCustomer")} subtitle={t("account.switchCustomerHint")} />
        ) : (
          <Row
            onClick={() => {
              if (!becoming) void becomeCustomer();
            }}
            icon={<Home className="h-5 w-5" />}
            title={t("account.becomeCustomer")}
            subtitle={becoming ? t("Setting up your customer profile…") : t("account.becomeCustomerHint")}
          />
        )}
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/rider/profile" icon={<User className="h-5 w-5" />} title={t("Profile")} subtitle={t("Personal, motorbike, licence, emergency contact")} />
        <Row href="/rider/onboarding" icon={<FileCheck2 className="h-5 w-5" />} title={t("Documents and services")} subtitle={s.data ? t("{percent}% ready", { percent: s.data.onboarding.percent }) : undefined} />
        <Row href="/rider/wallet" icon={<Wallet className="h-5 w-5" />} title={t("Wallet and payouts")} />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/rider/ratings" icon={<Star className="h-5 w-5" />} title={t("Ratings")} />
        <Row href="/rider/demand" icon={<Flame className="h-5 w-5" />} title={t("Busy areas")} />
        <Row href="/rider/announcements" icon={<Megaphone className="h-5 w-5" />} title={t("News from Rydnow")} />
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        <Row href="/support" icon={<LifeBuoy className="h-5 w-5" />} title={t("Help")} subtitle={t("Payment, trip or account problems")} />
        <Row href="/settings" icon={<Bell className="h-5 w-5" />} title={t("Notifications and language")} />
        {DEMO_MODE && (
          <Row
            onClick={async () => {
              const r = await confirm({ title: t("Reset demo data?"), confirmLabel: t("Reset") });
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
            const r = await confirm({ title: t("Sign out?"), body: t("Go offline first if you're still online."), confirmLabel: t("common.signOut") });
            if (r.ok) {
              try {
                await api.rider.goOffline();
              } catch (e) {
                if (e instanceof ApiError && e.code === "collector_disposal_pending") {
                  toast("error", errorMessage(e));
                  return;
                }
              }
              logout();
            }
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
      <SupportEmailCard subject="Rider support" className="mt-4" />
    </div>
  );
}
