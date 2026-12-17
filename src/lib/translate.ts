// Plain translation helpers with no React or JSON imports, so lib code and node tests can use them.
// The I18nProvider registers the active language's translator; until then tr() returns English.
export type Vars = Record<string, string | number | null | undefined>;

export function interpolate(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, n: string) => (n in vars ? String(vars[n] ?? "") : m));
}

let impl: (k: string, vars?: Vars) => string = (k, vars) => interpolate(k, vars);

export function setTranslator(fn: (k: string, vars?: Vars) => string) {
  impl = fn;
}

/** Translate a display string outside React components (the key is the English text). */
export function tr(k: string, vars?: Vars): string {
  return impl(k, vars);
}
