import en from "@/locales/en.json";
import tr from "@/locales/tr.json";

export type Locale = "en" | "tr";
export type Messages = typeof en;

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "bg_locale";
export const LOCALE_STORAGE_KEY = "buildergraph_locale";

export const DICTIONARIES: Record<Locale, Messages> = { en, tr };

export function normalizeLocale(input: string | null | undefined): Locale {
  if (!input) return DEFAULT_LOCALE;
  return input.toLowerCase().startsWith("tr") ? "tr" : "en";
}

function getNested(obj: unknown, path: string): string | undefined {
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (!cur || typeof cur !== "object" || !(part in cur)) return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function translate(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const raw = getNested(DICTIONARIES[locale], key) ?? getNested(DICTIONARIES.en, key) ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export function formatLocaleNumber(n: number, locale: Locale = "en"): string {
  const tag = locale === "tr" ? "tr-TR" : "en-US";
  return new Intl.NumberFormat(tag, {
    notation: n >= 10_000 ? "compact" : "standard",
  }).format(n);
}

export function formatLocaleAmount(n: number, locale: Locale = "en"): string {
  const tag = locale === "tr" ? "tr-TR" : "en-US";
  return new Intl.NumberFormat(tag, { maximumFractionDigits: 0 }).format(n);
}

export function formatLocaleDate(iso: string | null | undefined, locale: Locale = "en"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const tag = locale === "tr" ? "tr-TR" : "en-US";
  return d.toLocaleDateString(tag, { year: "numeric", month: "short", day: "numeric" });
}

export function formatTimeAgo(
  iso: string | null | undefined,
  locale: Locale = "en",
  now: number = Date.now(),
): string {
  if (!iso) return translate(locale, "common.noRecentActivity");
  const diff = now - new Date(iso).getTime();
  if (Number.isNaN(diff)) return translate(locale, "common.unknown");
  const day = 86_400_000;
  if (diff < 3_600_000) return translate(locale, "common.justNow");
  if (diff < day) return translate(locale, "common.hoursAgo", { n: Math.max(1, Math.floor(diff / 3_600_000)) });
  if (diff < day * 30) return translate(locale, "common.daysAgo", { n: Math.floor(diff / day) });
  if (diff < day * 365) return translate(locale, "common.monthsAgo", { n: Math.floor(diff / (day * 30)) });
  return translate(locale, "common.yearsAgo", { n: Math.floor(diff / (day * 365)) });
}
