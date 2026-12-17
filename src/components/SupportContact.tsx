"use client";

import { Mail } from "lucide-react";
import { useT } from "@/lib/i18n";

/** Rydnow support email. Tapping it opens the user's email app. */
export const SUPPORT_EMAIL = "support@rydnow.app";

export function supportMailto(subject?: string) {
  return subject ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}` : `mailto:${SUPPORT_EMAIL}`;
}

/** Just the clickable address, for use inside a sentence. */
export function SupportEmailLink({ subject, className = "" }: { subject?: string; className?: string }) {
  return (
    <a href={supportMailto(subject)} className={`whitespace-nowrap font-semibold text-brand-700 underline underline-offset-2 ${className}`} data-testid="support-email-link">
      {SUPPORT_EMAIL}
    </a>
  );
}

/**
 * A short "Need help? Email us at support@…" line, shown next to the in-app support flow.
 * `prompt` is an English phrase that goes through the translation table.
 */
export function SupportContact({ prompt = "Need help? Email us at", subject, className = "", align = "center" }: { prompt?: string; subject?: string; className?: string; align?: "center" | "left" }) {
  const { t } = useT();
  return (
    <p className={`text-sm leading-relaxed text-muted ${align === "center" ? "text-center" : ""} ${className}`} data-testid="support-contact">
      <Mail className="mr-1.5 inline h-4 w-4 -translate-y-px text-brand-700" aria-hidden />
      {t(prompt)}{" "}
      <SupportEmailLink subject={subject} />
    </p>
  );
}

/** Card version for help/account pages. */
export function SupportEmailCard({ subject, className = "" }: { subject?: string; className?: string }) {
  const { t } = useT();
  return (
    <a href={supportMailto(subject)} className={`card flex items-center gap-3 p-3.5 transition hover:bg-brand-50 ${className}`} data-testid="support-email-card">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Mail className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{t("Email support")}</span>
        <span className="block text-sm text-muted">
          {t("Registration, trip, payment or account problems:")} <span className="whitespace-nowrap font-semibold text-brand-700 underline underline-offset-2">{SUPPORT_EMAIL}</span>
        </span>
      </span>
    </a>
  );
}
