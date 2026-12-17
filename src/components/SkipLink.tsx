"use client";

import { useT } from "@/lib/i18n";

export function SkipLink() {
  const { t } = useT();
  return (
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[3000] focus:rounded-xl focus:bg-brand-700 focus:px-3 focus:py-2 focus:text-white">
      {t("Skip to content")}
    </a>
  );
}
