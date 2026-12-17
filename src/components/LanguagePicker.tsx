"use client";

import { Check, Globe } from "lucide-react";
import { useState } from "react";
import { coverage, LANGUAGES, translationStatus, useT } from "@/lib/i18n";
import { Sheet } from "./ui";

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useT();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === lang)!;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={compact ? "flex h-10 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold text-brand-800 ring-1 ring-line" : "flex h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 text-left font-semibold ring-1 ring-line"}
        aria-label={`${t("common.language")}: ${current.label}`}
      >
        <Globe className="h-4 w-4" />
        {compact ? current.code.toUpperCase() : <span className="flex-1">{current.label}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("common.language")}>
        <ul className="space-y-2 pb-2">
          {LANGUAGES.map((l) => {
            const pct = coverage(l.code);
            return (
              <li key={l.code}>
                <button
                  type="button"
                  onClick={() => {
                    setLang(l.code);
                    setOpen(false);
                  }}
                  className={`flex h-16 w-full items-center gap-3 rounded-2xl px-4 text-left ring-1 ${lang === l.code ? "bg-brand-50 ring-brand-300" : "bg-white ring-line"}`}
                >
                  <span className="flex-1">
                    <span className="block font-semibold text-ink">{l.native}</span>
                    {l.code !== "en" && (
                      <span className="block text-xs text-muted">
                        {translationStatus(l.code) === "draft"
                          ? pct < 100
                            ? t("Draft translation · {pct}% — the rest shows in English", { pct })
                            : t("Draft translation · awaiting native-speaker review")
                          : pct < 100
                            ? t("{pct}% translated — the rest shows in English", { pct })
                            : t("Fully translated")}
                      </span>
                    )}
                  </span>
                  {lang === l.code && <Check className="h-5 w-5 text-brand-700" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
