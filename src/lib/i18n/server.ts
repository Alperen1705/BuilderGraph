import "server-only";

import { cookies, headers } from "next/headers";
import {
  DEFAULT_LOCALE,
  DICTIONARIES,
  LOCALE_COOKIE,
  normalizeLocale,
  translate,
  type Locale,
} from "./index";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const saved = cookieStore.get(LOCALE_COOKIE)?.value;
  if (saved === "tr" || saved === "en") return saved;

  const hdrs = await headers();
  const accept = hdrs.get("accept-language") ?? "";
  // Check primary preferred language tag on first visit
  const primary = accept.split(",")[0]?.trim() ?? "";
  if (primary) return normalizeLocale(primary);
  return DEFAULT_LOCALE;
}

export async function getServerI18n() {
  const locale = await getServerLocale();
  return {
    locale,
    messages: DICTIONARIES[locale],
    t: (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
  };
}
