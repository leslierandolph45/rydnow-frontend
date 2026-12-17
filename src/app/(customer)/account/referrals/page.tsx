"use client";

import { Copy, Gift, MessageCircle, Share2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Input, Section, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { appUrl, dateOnly, money } from "@/lib/format";

import { useT } from "@/lib/i18n";
export default function Referrals() {
  const { t } = useT();
  const q = useQuery(() => api.referrals.mine(), []);
  const toast = useToast();
  const { busy, run } = useAction();
  const [code, setCode] = useState("");
  const d = q.data;
  const inviteText = d ? (Number(d.referee_bonus) > 0 ? t("Join me on Rydnow for okada rides, parcels and waste pickup. Use my code {my_code} when you sign up and get {bonus} off: {appUrl}", { my_code: d.my_code, bonus: money(d.referee_bonus), appUrl: appUrl("/login?as=customer") }) : t("Join me on Rydnow for okada rides, parcels and waste pickup. Use my code {my_code} when you sign up: {appUrl}", { my_code: d.my_code, appUrl: appUrl("/login?as=customer") })) : "";
  async function share() {
    if (!d) return;
    if (typeof navigator.share === "function") {
      await navigator.share({ title: "Rydnow", text: inviteText }).catch(() => {});
      return;
    }
    await copy(inviteText, "Invite copied — paste it to a friend");
  }
  async function copy(text: string, msg: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("success", msg);
    } catch {
      toast("info", text);
    }
  }
  return (
    <div>
      <TopBar title={t("Refer and earn")} back="/account" />
      <Link href="/account/promotions" className="mb-3 flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800 ring-1 ring-brand-100">{t("Have a promo code instead?")}{" "}<span className="underline">{t("Promotions")}</span>
      </Link>
      {q.loading ? (
        <Skeleton className="h-52 rounded-3xl" />
      ) : q.error || !d ? (
        <ErrorState message={t(q.error ?? "") || t("Couldn't load referrals.")} onRetry={q.reload} />
      ) : (
        <>
          <div className="rounded-3xl bg-gradient-to-br from-gold-300 to-gold-400 p-5 text-brand-900">
            <Gift className="h-10 w-10" />
            <h2 className="mt-2 text-2xl font-extrabold">
              {Number(d.referrer_bonus) > 0 ? t("Get {money} for every friend", { money: money(d.referrer_bonus) }) : t("Invite your friends")}
            </h2>
            <p className="mt-1 text-sm">{Number(d.referee_bonus) > 0 ? t("They get {money} off too, after their first completed trip.", { money: money(d.referee_bonus) }) : t("Share Rydnow with people you know.")}</p>
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/80 p-2 pl-4">
              <span className="flex-1 font-mono text-xl font-extrabold tracking-widest" data-testid="ref-code">{d.my_code}</span>
              <button aria-label={t("Copy code")} onClick={() => void copy(d.my_code, "Code copied")} className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-900 text-white" data-testid="copy-code">
                <Copy className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button onClick={() => void share()} data-testid="share-invite">
                <Share2 className="h-5 w-5" />{" "}{t("Share")}</Button>
              <a href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#25D366] font-semibold text-white" data-testid="share-whatsapp">
                <MessageCircle className="h-5 w-5" /> WhatsApp
              </a>
            </div>
            <ol className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-medium">
              <li className="rounded-2xl bg-white/60 p-2"><b className="block text-base">1</b>{t("Share your code")}</li>
              <li className="rounded-2xl bg-white/60 p-2"><b className="block text-base">2</b>{t("Friend signs up and rides")}</li>
              <li className="rounded-2xl bg-white/60 p-2"><b className="block text-base">3</b>{Number(d.referrer_bonus) > 0 ? t("You get {money}", { money: money(d.referrer_bonus) }) : t("You both win")}</li>
            </ol>
          </div>
          {d.received.length === 0 && (
            <Card className="mt-4">
              <p className="mb-2 font-semibold">{t("Got a friend's code?")}</p>
              <div className="flex gap-2">
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t("Enter code")} aria-label={t("Referral code")} />
                <Button onClick={() => void run("apply", () => api.referrals.apply(code.trim()), t("Code applied")).then((r) => r && q.reload())} loading={busy === "apply"} disabled={!code.trim()}>{t("Apply")}</Button>
              </div>
            </Card>
          )}
          <Section title={t("Your invites")} className="mt-5">
            {d.made.length === 0 ? (
              <p className="flex items-center gap-2 rounded-2xl bg-white p-4 text-sm text-muted ring-1 ring-line">
                <Users className="h-5 w-5" />{" "}{t("No invites yet.")}</p>
            ) : (
              <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
                {d.made.map((r) => (
                  <li key={r.id} className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm">{t("Friend joined {dateOnly}", { dateOnly: dateOnly(r.created_at) })}</span>
                    <Badge tone={r.status === "rewarded" ? "green" : "gold"}>{r.status === "rewarded" ? `+${money(r.referrer_bonus)}` : t(r.status)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
