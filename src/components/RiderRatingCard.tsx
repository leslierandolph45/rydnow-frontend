"use client";

import { Award, ChevronRight, Lightbulb } from "lucide-react";
import Link from "next/link";
import { Card, Stars } from "@/components/ui";
import { earnedRating, RatingBreakdown, tierFor, TierPill, TOP_RATED_TARGET, MIN_RATINGS_FOR_TIER, type RatingMeta } from "@/components/RatingBadge";
import { useT } from "@/lib/i18n";

/** Professional rider rating & performance card: earned rating, tier, progress to Top Rated, breakdown and a tip. */
export function RiderRatingCard({
  rating,
  meta,
  breakdown,
  linkToRatings = true,
}: {
  rating: number | string | null | undefined;
  meta?: RatingMeta | null;
  breakdown?: Record<string, number> | null;
  linkToRatings?: boolean;
}) {
  const { t } = useT();
  const count = meta?.rating_count ?? 0;
  const value = earnedRating(rating, meta?.rating_count);
  const tier = meta?.rating_tier ?? tierFor(value, meta?.rating_count);
  const dist = breakdown ?? meta?.rating_breakdown ?? null;
  const target = meta?.rating_progress?.top_rated_target ?? TOP_RATED_TARGET;
  const needed = meta?.rating_progress?.min_ratings_for_tier ?? MIN_RATINGS_FOR_TIER;
  const ratedProgress = Math.min(1, count / needed);
  const scoreProgress = value == null ? 0 : Math.min(1, value / target);
  const isTop = tier.tier === "top_rated";

  let progressText: string;
  if (value == null) progressText = t("New — Complete your first rated trip to earn your rating");
  else if (isTop) progressText = t("You've reached Top Rated ({target}★+ over {needed}+ rated trips). Keep it up!", { target: target.toFixed(1), needed });
  else if (count < needed) {
    const left = needed - count;
    progressText = left === 1 ? t("1 more rated trip to unlock your full rating tier") : t("{left} more rated trips to unlock your full rating tier", { left });
  } else if (value < target) progressText = t("Reach {target}★ to become Top Rated", { target: target.toFixed(1) });
  else progressText = t("{left} more rated trips to unlock your full rating tier", { left: Math.max(0, needed - count) });

  const tip =
    tier.tier === "needs_attention"
      ? t("Ride safely, always wear and offer a helmet, and greet customers politely to lift your rating.")
      : t("Safe riding, wearing a helmet, and polite service earn 5-star ratings and unlock Top Rated status.");

  return (
    <Card className="space-y-4" data-testid="rider-rating-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t("Your rating")}</p>
          {value == null ? (
            <p className="mt-1 text-2xl font-extrabold text-brand-900">{t("New")}</p>
          ) : (
            <div className="mt-1 flex items-end gap-2">
              <p className="text-4xl font-extrabold leading-none text-brand-900">{value.toFixed(1)}</p>
              <Stars value={Math.round(value)} size={16} />
            </div>
          )}
          <p className="mt-1 text-xs text-muted">
            {count === 1 ? t("1 rated trip") : t("{count} rated trips", { count })}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <TierPill tier={tier} />
          {isTop && <Award className="h-7 w-7 text-gold-500" aria-hidden />}
        </div>
      </div>

      {value == null && <p className="text-sm text-muted">{progressText}</p>}

      <div className="space-y-2">
        <div>
          <div className="flex justify-between text-xs">
            <span className="font-semibold">{t("Rated trips")}</span>
            <span className="text-muted">{Math.min(count, needed)}/{needed}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-brand-700" style={{ width: `${ratedProgress * 100}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs">
            <span className="font-semibold">{t("Score towards Top Rated")}</span>
            <span className="text-muted">{value == null ? "—" : value.toFixed(1)} / {target.toFixed(1)}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface">
            <div className={`h-full rounded-full ${isTop ? "bg-gold-500" : "bg-gold-400"}`} style={{ width: `${scoreProgress * 100}%` }} />
          </div>
        </div>
        {value != null && <p className="text-xs text-muted">{progressText}</p>}
      </div>

      {dist && count > 0 && <RatingBreakdown breakdown={dist} />}

      <p className="flex items-start gap-2 rounded-xl bg-gold-50 p-3 text-sm text-brand-900">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden />
        <span>{tip}</span>
      </p>

      {linkToRatings && (
        <Link href="/rider/ratings" className="flex items-center justify-center gap-1 text-sm font-semibold text-brand-700">
          {t("See your ratings")} <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </Card>
  );
}
