"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import en from "@/locales/en.json";
import tw from "@/locales/tw.json";
import gaa from "@/locales/gaa.json";
import ee from "@/locales/ee.json";
import ha from "@/locales/ha.json";
import { interpolate, setTranslator, type Vars } from "./translate";

export type Lang = "en" | "tw" | "gaa" | "ee" | "ha";
/** A message key: either a short id from en.json (e.g. "nav.home") or the English text itself. */
export type MsgKey = string;
export const LANGUAGES: { code: Lang; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "tw", label: "Twi", native: "Twi" },
  { code: "gaa", label: "Ga", native: "Ga" },
  { code: "ee", label: "Ewe", native: "Eʋegbe" },
  { code: "ha", label: "Hausa", native: "Hausa" },
];
type Table = Record<string, unknown>;
const EN = en as Table;
const TABLES: Record<Lang, Table> = { en: EN, tw, gaa, ee, ha };
const KEY = "rydnow.app.lang";

const usable = (v: unknown): v is string => typeof v === "string" && !!v.trim() && !v.startsWith("TODO");

/** English for a key: the en.json value, or the key itself when the key is the English text. */
function english(k: string) {
  const v = EN[k];
  return typeof v === "string" ? v : k;
}

export function translate(lang: Lang, k: string, vars?: Vars) {
  const v = TABLES[lang]?.[k];
  // Untranslated (missing, empty or TODO) strings fall back to English.
  return interpolate(usable(v) ? v : english(k), vars);
}

const MSG_KEYS = Object.keys(EN).filter((k) => k !== "_meta");

/** Share of app strings that have a translation (0–100). English is always 100. */
export function coverage(lang: Lang) {
  if (lang === "en") return 100;
  const t = TABLES[lang];
  const done = MSG_KEYS.filter((k) => usable(t[k])).length;
  return Math.round((done * 100) / MSG_KEYS.length);
}

/** Translation status from the locale file's _meta block ("draft" = awaiting native-speaker review). */
export function translationStatus(lang: Lang): string {
  const meta = TABLES[lang]?._meta as { status?: string } | undefined;
  return meta?.status ?? "";
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: MsgKey, vars?: Vars) => string };
const I18nCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k, vars) => translate("en", k, vars) });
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
  const t = useCallback((k: MsgKey, vars?: Vars) => translate(lang, k, vars), [lang]);
  // Keep tr() (used by plain lib helpers) on the same language as the React tree.
  setTranslator(t);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}
