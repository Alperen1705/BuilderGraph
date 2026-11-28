export type Theme = "dark" | "light";

export const DEFAULT_THEME: Theme = "dark";
export const THEME_COOKIE = "bg_theme";
export const THEME_STORAGE_KEY = "buildergraph_theme";

export function normalizeTheme(value?: string | null): Theme {
  return value === "light" ? "light" : "dark";
}

/**
 * Inline synchronous script executed in <head> before paint so the saved
 * localStorage theme applies with zero flash of unstyled/wrong-theme content.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_STORAGE_KEY}",c="${THEME_COOKIE}";var s=localStorage.getItem(k);var m=document.cookie.match(new RegExp("(?:^|; )"+c+"=(dark|light)"));var t=(s==="light"||s==="dark")?s:(m?m[1]:"dark");var d=document.documentElement;d.classList.remove("dark","light");d.classList.add(t);d.style.colorScheme=t;}catch(e){}})();`;
