"use client";

import type { ReactNode } from "react";
import { SOCIAL_HANDLE, SOCIAL_LINKS, type SocialKey } from "@/lib/social";

import { useT } from "@/lib/i18n";
const ICONS: Record<SocialKey, ReactNode> = {
  instagram: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.2" cy="6.8" r="1.15" fill="currentColor" />
    </svg>
  ),
  tiktok: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path
        fill="currentColor"
        d="M14.2 3.2v10.05a3.55 3.55 0 1 1-2.55-3.4V7.6a6.15 6.15 0 1 0 5.15 6.06V8.55c1.2.86 2.66 1.37 4.25 1.44V7.15c-1.72-.12-3.22-1.04-4.1-2.4-.5-.78-.8-1.68-.9-2.55h-1.85Z"
      />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path
        fill="currentColor"
        d="M14.1 20.5v-6.4h2.15l.32-2.5h-2.47V9.98c0-.72.2-1.22 1.24-1.22h1.32V6.52c-.23-.03-1.02-.1-1.94-.1-1.92 0-3.24 1.17-3.24 3.33v1.86H9.3v2.5h2.18v6.4h2.62Z"
      />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path fill="currentColor" d="M16.72 4.1h2.54l-5.55 6.35 6.53 9.45h-5.12l-4-5.25-4.59 5.25H4l5.94-6.8L3.64 4.1h5.25l3.63 4.8 4.2-4.8Zm-.89 14.2h1.4L8.26 5.5H6.75l9.08 12.8Z" />
    </svg>
  ),
};

export function SocialLinks({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useT();
  return (
    <div className={`flex flex-col items-center gap-2.5 ${className}`} data-testid="social-links">
      <p className={`font-semibold text-muted ${compact ? "text-xs" : "text-sm"}`}>{t("Follow us @{SOCIAL_HANDLE}", { SOCIAL_HANDLE: SOCIAL_HANDLE })}</p>
      <ul className="flex items-center gap-2">
        {SOCIAL_LINKS.map((s) => (
          <li key={s.key}>
            <a
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(s.label)}
              title={t(s.label)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-800 ring-1 ring-line transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              {ICONS[s.key]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
