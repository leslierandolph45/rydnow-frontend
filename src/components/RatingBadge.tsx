"use client";

import { Star } from "lucide-react";
import { useState } from "react";

import { useT } from "@/lib/i18n";

export type RatingTierCode = "new" | "building" | "top_rated" | "reliable" | "standard" | "needs_attention";
export type RatingTier = { tier: RatingTierCode | string; label: string };
export type RatingProgress = {
  ratings_needed_for_tier: number;
  top_rated_target: number;
  min_ratings_for_tier: number;
  message: string;
};

/** Extra rating fields the backend adds next to an earned rating (all optional for older responses). */
export type RatingMeta = {
  rating_count?: number | null;
  is_new_rating?: boolean;
  rating_status?: string;
  rating_tier?: RatingTier | null;
  rating_progress?: RatingProgress | null;
  rating_tip?: string | null;
  rating_breakdown?: Record<string, number> | null;
};

export const TOP_RATED_TARGET = 4.8;
export const MIN_RATINGS_FOR_TIER = 5;

/** Parse a rating that may be a number, a numeric string, or null. Returns null when unrated. */
export function earnedRating(value: number | string | null | undefined, count?: number | null): number | null {
  if (count != null && count <= 0) return null;
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/** Tier computed on the client when the backend did not send one (older cached responses). */
export function tierFor(rating: number | null, count: number | null | undefined, customer = false): RatingTier {
  const c = count ?? (rating == null ? 0 : MIN_RATINGS_FOR_TIER);
  if (rating == null || c <= 0) return { tier: "new", label: customer ? "New Customer" : "New Rider" };
  if (c < MIN_RATINGS_FOR_TIER) return { tier: "building", label: "Building Rating" };
  if (rating >= 4.8) return { tier: "top_rated", label: "Top Rated" };
  if (rating >= 4.5) return { tier: "reliable", label: "Highly Rated" };
  if (rating >= 4.0) return { tier: "standard", label: "Good Standing" };
  return { tier: "needs_attention", label: "Needs Improvement" };
}

const TIER_STYLE: Record<string, string> = {
  new: "bg-brand-50 text-brand-800 ring-brand-200",
  building: "bg-sky-50 text-sky-800 ring-sky-200",
  top_rated: "bg-gold-100 text-gold-800 ring-gold-400",
  reliable: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  standard: "bg-surface text-ink ring-line",
  needs_attention: "bg-amber-50 text-amber-800 ring-amber-300",
};

export function TierPill({ tier, className = "" }: { tier: RatingTier; className?: string }) {
  const { t } = useT();
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${TIER_STYLE[tier.tier] ?? TIER_STYLE.standard} ${className}`}>
      {tier.tier === "top_rated" && <Star className="h-3 w-3 fill-gold-500 text-gold-500" aria-hidden />}
      {t(tier.label)}
    </span>
  );
}

/**
 * Consistent rating display. Unrated riders/customers show a clean "New" badge, never 5.0.
 * Rated ones show "★ 4.8 (12)"; Top Rated riders get a subtle gold prestige pill.
 */
export function RatingBadge({
  rating,
  count,
  tier,
  showTier = "top_rated",
  customer = false,
  className = "",
  iconClassName = "h-3.5 w-3.5",
}: {
  rating: number | string | null | undefined;
  count?: number | null;
  tier?: RatingTier | null;
  /** "top_rated": pill only for Top Rated; "all": always show tier; "none": never. */
  showTier?: "top_rated" | "all" | "none";
  customer?: boolean;
  className?: string;
  iconClassName?: string;
}) {
  const { t } = useT();
  const value = earnedRating(rating, count);
  const resolved = tier ?? tierFor(value, count, customer);
  if (value == null) {
    return (
      <span className={`inline-flex items-center gap-1 ${className}`} data-testid="rating-new">
        <span className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-brand-800 ring-1 ring-brand-200">{t("New")}</span>
      </span>
    );
  }
  const pill = showTier === "all" || (showTier === "top_rated" && resolved.tier === "top_rated");
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} data-testid="rating-earned">
      <Star className={`${iconClassName} fill-gold-400 text-gold-400`} aria-hidden />
      <span className="font-semibold">{value.toFixed(1)}</span>
      {count != null && count > 0 && <span className="text-muted">({count})</span>}
      {pill && <TierPill tier={resolved} className="ml-0.5" />}
    </span>
  );
}

/** Star breakdown bars (5 → 1). */
export function RatingBreakdown({ breakdown }: { breakdown: Record<string, number> | null | undefined }) {
  const dist = breakdown ?? {};
  const max = Math.max(1, ...Object.values(dist));
  return (
    <div className="space-y-1">
      {[5, 4, 3, 2, 1].map((n) => (
        <div key={n} className="flex items-center gap-2 text-xs">
          <span className="w-3 font-semibold">{n}</span>
          <Star className="h-3 w-3 fill-gold-400 text-gold-400" aria-hidden />
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-gold-400" style={{ width: `${((dist[String(n)] ?? 0) / max) * 100}%` }} />
          </div>
          <span className="w-8 text-right text-muted">{dist[String(n)] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}

/** Quick-tap feedback tags, appended into the existing comment field (no backend change). */
export const RIDER_FEEDBACK_TAGS: Record<"good" | "bad", string[]> = {
  good: ["Safe riding", "Polite & friendly", "Fast pickup", "Clean helmet", "Great navigation"],
  bad: ["Unsafe riding", "No helmet", "Rude", "Late pickup", "Wrong route"],
};
export const CUSTOMER_FEEDBACK_TAGS: Record<"good" | "bad", string[]> = {
  good: ["Polite", "Ready on time", "Clear pickup spot", "Respectful"],
  bad: ["Kept rider waiting", "Unclear pickup spot", "Disrespectful"],
};

export function composeFeedback(tags: string[], note: string, max = 300): string {
  const tagText = tags.join(", ");
  const clean = note.trim();
  const joined = tagText && clean ? `${tagText} — ${clean}` : tagText || clean;
  return joined.slice(0, max);
}

export function FeedbackTags({
  kind,
  rating,
  selected,
  onChange,
}: {
  kind: "rider" | "customer";
  rating: number;
  selected: string[];
  onChange: (tags: string[]) => void;
}) {
  const { t } = useT();
  if (rating <= 0) return null;
  const source = kind === "rider" ? RIDER_FEEDBACK_TAGS : CUSTOMER_FEEDBACK_TAGS;
  const tags = rating >= 4 ? source.good : source.bad;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{rating >= 4 ? t("What went well?") : t("What could be better?")}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Feedback tags")}>
        {tags.map((tag) => {
          const on = selected.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((x) => x !== tag) : [...selected, tag])}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${on ? "bg-brand-700 text-white ring-brand-700" : "bg-white text-ink ring-line"}`}
            >
              {on ? "✓ " : ""}
              {t(tag)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Small hook-like helper state for tag selection. */
export function useFeedbackTags() {
  return useState<string[]>([]);
}
