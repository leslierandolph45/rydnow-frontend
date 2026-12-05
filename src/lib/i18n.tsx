"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import en from "@/locales/en.json";
import tw from "@/locales/tw.json";
import gaa from "@/locales/gaa.json";
import ee from "@/locales/ee.json";
import ha from "@/locales/ha.json";

export type Lang = "en" | "tw" | "gaa" | "ee" | "ha";
export type MsgKey = keyof typeof en;
export const LANGUAGES: { code: Lang; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "tw", label: "Twi", native: "Twi" },
  { code: "gaa", label: "Ga", native: "Ga" },
  { code: "ee", label: "Ewe", native: "Eʋegbe" },
  { code: "ha", label: "Hausa", native: "Hausa" },
];
const TABLES: Record<Lang, Record<string, unknown>> = { en, tw, gaa, ee, ha };
const KEY = "rydnow.app.lang";

/** Share of strings a native speaker has filled in (0–100). English is always 100. */
export function coverage(lang: Lang) {
  if (lang === "en") return 100;
  const keys = Object.keys(en);
  const t = TABLES[lang];
  const done = keys.filter((k) => typeof t[k] === "string" && (t[k] as string).trim() && !(t[k] as string).startsWith("TODO")).length;
  return Math.round((done * 100) / keys.length);
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: MsgKey) => string };
const I18nCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k) => en[k] });
export const useT = () => useContext(I18nCtx);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = window.localStorage.getItem(KEY) as Lang | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved && saved in TABLES) setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en-GB" : lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    window.localStorage.setItem(KEY, l);
    setLangState(l);
  }, []);
  const t = useCallback(
    (k: MsgKey) => {
      const v = TABLES[lang]?.[k];
      // Untranslated (empty or TODO) strings fall back to English — never machine-translated.
      return typeof v === "string" && v.trim() && !v.startsWith("TODO") ? v : en[k];
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}
