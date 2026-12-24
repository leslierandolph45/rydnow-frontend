"use client";

import { Award, Download, Flame, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Field, Input, Section, Segmented, Select, Sheet, Skeleton, TopBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dateOnly, downloadBlob, money } from "@/lib/format";
import { RatingBadge } from "@/components/RatingBadge";

import { useT } from "@/lib/i18n";
// Rates and acceptance come as fractions (0.80) or percentages (15.00); show them as percentages.
const asPct = (v: string | number) => {
  const n = Number(v);
  return `${Math.round((n <= 1 ? n * 100 : n) * 10) / 10}%`;
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function Earnings() {
  const { t: tt } = useT();
  const [period, setPeriod] = useState<"day" | "week" | "month">("week");
  const e = useQuery(() => api.rider.earnings(period), [period]);
  const goals = useQuery(() => api.rider.goals(), []);
  const tier = useQuery(() => api.rider.tier(), []);
  const toast = useToast();
  const { busy, run } = useAction();
  const now = new Date();
  const [ym, setYm] = useState(`${now.getFullYear()}-${now.getMonth() + 1}`);
  const [goalOpen, setGoalOpen] = useState(false);
  const [gTrips, setGTrips] = useState("40");
  const [gAmount, setGAmount] = useState("800");
  const [dl, setDl] = useState<string | null>(null);

  async function download(as: "csv" | "pdf") {
    const [y, m] = ym.split("-").map(Number);
    setDl(as);
    try {
      const blob = await api.rider.statementFile(y, m, as);
      await downloadBlob(blob, `rydnow-statement-${y}-${String(m).padStart(2, "0")}.${as}`);
    } catch (err) {
      toast("error", errorMessage(err));
    } finally {
      setDl(null);
    }
  }
  const d = e.data;
  const weekGoal = goals.data?.find((g) => g.period === "week") ?? goals.data?.[0];
  const pct = weekGoal ? Math.min(100, Math.round(((weekGoal.target_trips ? weekGoal.trips_done / weekGoal.target_trips : Number(weekGoal.earnings_done) / Number(weekGoal.target_earnings || 1)) || 0) * 100)) : 0;
  const t = tier.data;
  const nextRule = t ? [...t.rules].sort((a, b) => a.rank - b.rank).find((r) => t.rules.find((x) => x.code === t.current)!.rank < r.rank) : undefined;

  return (
    <div>
      <TopBar title={tt("Earnings")} back={false} />
      <Segmented label={tt("Period")} value={period} onChange={setPeriod} options={[{ value: "day", label: tt("Today") }, { value: "week", label: tt("This week") }, { value: "month", label: tt("This month") }]} />
      {e.loading ? (
        <Skeleton className="mt-4 h-44 rounded-3xl" />
      ) : e.error || !d ? (
        <ErrorState message={tt(e.error ?? "") || ""} onRetry={e.reload} />
      ) : (
        <div className="mt-4 rounded-3xl bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white shadow-lg">
          <p className="text-sm text-white/75">{tt("Net earnings")}</p>
          <p className="text-4xl font-extrabold" data-testid="net-earnings">{money(d.net_earnings)}</p>
          <p className="text-xs text-white/60">
            {dateOnly(d.start)} – {dateOnly(d.end)}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-white/70">{tt("Trips")}</p>
              <p className="text-lg font-bold">{d.trips}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-white/70">{tt("Bonuses")}</p>
              <p className="text-lg font-bold text-gold-300">{money(d.bonuses)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-white/70">{tt("Rydnow fee")}{d.commission_rate ? ` (${asPct(d.commission_rate)})` : ""}</p>
              <p className="text-lg font-bold">{money(d.commission)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-white/60">{tt("Fares collected {money}. Rydnow charges the same", { money: money(d.gross_earnings) })}{" "}{d.commission_rate ? asPct(d.commission_rate) : "fee"}{" "}{tt("on every trip, whether the customer pays cash, card, Mobile Money or wallet.")}</p>
        </div>
      )}

      <Section title={tt("Weekly goal")} className="mt-6" action={<Button size="sm" variant="ghost" onClick={() => setGoalOpen(true)}>{weekGoal ? tt("Change") : tt("Set goal")}</Button>}>
        {goals.loading ? (
          <Skeleton className="h-24" />
        ) : weekGoal ? (
          <Card>
            <div className="flex items-center gap-3">
              <Target className="h-8 w-8 text-gold-600" />
              <div className="flex-1">
                <p className="font-bold">{tt("{trips_done}/{target_trips} trips · {money}/{money2}", { trips_done: weekGoal.trips_done, target_trips: weekGoal.target_trips, money: money(weekGoal.earnings_done), money2: money(weekGoal.target_earnings) })}</p>
                <p className="text-xs text-muted">{tt("Ends {dateOnly}", { dateOnly: dateOnly(weekGoal.period_end) })}</p>
              </div>
              {weekGoal.reached_at && <Badge tone="green">{tt("Reached!")}</Badge>}
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-500" style={{ width: `${pct}%` }} />
            </div>
            {pct >= 50 && !weekGoal.reached_at && (
              <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-gold-700">
                <Flame className="h-4 w-4" />{" "}{tt("You're on a roll — keep going!")}</p>
            )}
          </Card>
        ) : (
          <Card className="text-sm text-muted">{tt("Set a weekly target and we'll track it for you.")}</Card>
        )}
      </Section>

      <Section title={tt("Your level")} className="mt-6">
        {tier.loading ? (
          <Skeleton className="h-24" />
        ) : t ? (
          <Card>
            <div className="flex items-center gap-3">
              <Award className="h-9 w-9 text-gold-500" />
              <div className="flex-1">
                <p className="text-lg font-extrabold capitalize">{tt(t.rules.find((r) => r.code === t.current)?.label ?? "") ?? t.current}</p>
                <p className="text-xs text-muted">{tt("{completed_trips} trips", { completed_trips: t.progress.completed_trips })} · <RatingBadge rating={t.progress.rating_average} count={t.progress.rating_count} showTier="none" iconClassName="h-3 w-3" className="align-middle" />{" "}{tt("· {round}% acceptance", { round: Math.round(t.progress.acceptance_rate) })}</p>
              </div>
            </div>
            {nextRule && (
              <p className="mt-3 rounded-xl bg-surface p-3 text-sm">{tt("Next:")}{" "}<b>{tt(nextRule.label)}</b>{" "}{tt("at {min_trips} trips, ★{min_rating}+ and {asPct} acceptance. Higher levels get job offers first.", { min_trips: nextRule.min_trips, min_rating: nextRule.min_rating, asPct: asPct(nextRule.min_acceptance) })}</p>
            )}
            {t.note && <p className="mt-2 text-xs text-muted">{tt(t.note)}</p>}
          </Card>
        ) : null}
      </Section>

      <Section title={tt("Statements")} className="mt-6">
        <Card className="space-y-3">
          <Field label={tt("Month")} htmlFor="ym">
            <Select id="ym" value={ym} onChange={(e) => setYm(e.target.value)}>
              {Array.from({ length: 12 }).map((_, i) => {
                const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
                const v = `${dt.getFullYear()}-${dt.getMonth() + 1}`;
                return (
                  <option key={v} value={v}>
                    {MONTHS[dt.getMonth()]} {dt.getFullYear()}
                  </option>
                );
              })}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => void download("csv")} loading={dl === "csv"}>
              <Download className="h-4 w-4" />{" "}{tt("CSV")}</Button>
            <Button variant="secondary" onClick={() => void download("pdf")} loading={dl === "pdf"}>
              <Download className="h-4 w-4" />{" "}{tt("PDF")}</Button>
          </div>
        </Card>
      </Section>
      <Link href="/rider/ratings" className="mt-4 block text-center text-sm font-semibold text-brand-700">{tt("See your ratings →")}</Link>

      <Sheet
        open={goalOpen}
        onClose={() => setGoalOpen(false)}
        title={tt("Weekly goal")}
        footer={
          <Button block size="lg" loading={busy === "goal"} onClick={() => void run("goal", () => api.rider.setGoal({ period: "week", target_trips: Number(gTrips) || 0, target_earnings: gAmount || "0" }), tt("Goal saved")).then((r) => r && (setGoalOpen(false), goals.reload()))}>{tt("Save goal")}</Button>
        }
      >
        <div className="grid grid-cols-2 gap-3 pb-2">
          <Field label={tt("Trips")} htmlFor="gt">
            <Input id="gt" inputMode="numeric" value={gTrips} onChange={(e) => setGTrips(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label={tt("Earnings (GH₵)")} htmlFor="ga">
            <Input id="ga" inputMode="decimal" value={gAmount} onChange={(e) => setGAmount(e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
