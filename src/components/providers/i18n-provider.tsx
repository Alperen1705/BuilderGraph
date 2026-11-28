"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Globe } from "lucide-react";
import {
  DICTIONARIES,
  LOCALE_COOKIE,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  translate,
  type Locale,
  type Messages,
} from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface I18nContextValue {
  locale: Locale;
  messages: Messages;
  setLocale: (next: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Sync with localStorage on mount; on first visit detect navigator.language.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      let resolved: Locale;
      if (stored === "tr" || stored === "en") {
        resolved = stored;
      } else {
        resolved = normalizeLocale(window.navigator.language);
        window.localStorage.setItem(LOCALE_STORAGE_KEY, resolved);
      }
      writeLocaleCookie(resolved);
      document.documentElement.lang = resolved;
      if (resolved !== initialLocale) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLocaleState(resolved);
        router.refresh();
      }
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }, [initialLocale, router]);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      writeLocaleCookie(next);
      document.documentElement.lang = next;
      router.refresh();
    },
    [router],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      messages: DICTIONARIES[locale],
      setLocale,
      t: (key, vars) => translate(locale, key, vars),
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      locale: "en",
      messages: DICTIONARIES.en,
      setLocale: () => {},
      t: (key, vars) => translate("en", key, vars),
    };
  }
  return ctx;
}

export function LanguageSwitcher({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("common.switchLanguage")}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 text-xs",
        className,
      )}
    >
      {!compact && <Globe className="mx-1.5 size-3.5 text-muted-foreground" aria-hidden />}
      {(["en", "tr"] as const).map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLocale(code)}
            aria-pressed={active}
            title={code === "en" ? t("common.english") : t("common.turkish")}
            className={cn(
              "rounded px-2 py-1 font-medium uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
              active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
