import "server-only";

import { cookies } from "next/headers";
import { normalizeTheme, THEME_COOKIE, type Theme } from "./theme";

export async function getServerTheme(): Promise<Theme> {
  const cookieStore = await cookies();
  const saved = cookieStore.get(THEME_COOKIE)?.value;
  return normalizeTheme(saved);
}
