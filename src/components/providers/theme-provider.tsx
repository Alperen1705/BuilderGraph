"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  DEFAULT_THEME,
  normalizeTheme,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (next: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
  toggleTheme: () => {},
});

function applyDomTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(theme);
  root.style.colorScheme = theme;
}

function writeThemeCookie(theme: Theme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
}

export function ThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme: Theme;
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      const resolved = stored ? normalizeTheme(stored) : initialTheme;
      window.localStorage.setItem(THEME_STORAGE_KEY, resolved);
      writeThemeCookie(resolved);
      applyDomTheme(resolved);
      if (resolved !== initialTheme) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setThemeState(resolved);
      }
    } catch {
      applyDomTheme(initialTheme);
    }
  }, [initialTheme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    applyDomTheme(next);
    writeThemeCookie(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((cur) => {
      const next: Theme = cur === "dark" ? "light" : "dark";
      applyDomTheme(next);
      writeThemeCookie(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access restrictions
      }
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function ThemeSwitcher({
  className,
  compact = false,
  iconOnly = false,
}: {
  className?: string;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const { theme, setTheme, toggleTheme } = useTheme();
  const { t } = useI18n();

  if (iconOnly) {
    const nextLabel = theme === "dark" ? t("common.lightMode") : t("common.darkMode");
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={`${t("common.switchTheme")}: ${nextLabel}`}
        aria-label={`${t("common.switchTheme")}: ${nextLabel}`}
        className={cn(
          "inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
          className,
        )}
      >
        {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t("common.switchTheme")}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 font-mono text-[11px]",
        className,
      )}
    >
      {(["dark", "light"] as const).map((mode) => {
        const active = theme === mode;
        const label = mode === "dark" ? t("common.darkShort") : t("common.lightShort");
        const fullLabel = mode === "dark" ? t("common.darkMode") : t("common.lightMode");
        return (
          <button
            key={mode}
            type="button"
            onClick={() => setTheme(mode)}
            aria-pressed={active}
            title={fullLabel}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1 font-medium uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
              active
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {mode === "dark" ? (
              <Moon className="size-3 shrink-0" />
            ) : (
              <Sun className="size-3 shrink-0" />
            )}
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
