import "server-only";

import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  readLocalDb,
  slugify,
  toAuthUser,
  verifyLocalSession,
} from "@/lib/store/local-store";
import type { AccountRole, AuthUser } from "@/lib/types";

export const LOCAL_SESSION_COOKIE = "bg_session";
export const DEMO_SHOWCASE_COOKIE = "bg_demo";

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return null;
    const { data } = await sb.auth.getUser();
    const user = data.user;
    if (!user) return null;

    const [{ data: userRow }, { data: profileRow }] = await Promise.all([
      sb.from("users").select("display_name, avatar_url, role").eq("id", user.id).maybeSingle(),
      sb
        .from("developer_profiles")
        .select("username, display_name, avatar_url, github_username")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    const fallbackName =
      (profileRow?.display_name as string | null) ??
      (userRow?.display_name as string | null) ??
      (user.user_metadata?.full_name as string | undefined) ??
      (user.user_metadata?.user_name as string | undefined) ??
      user.email?.split("@")[0] ??
      "Builder";

    const fallbackUsername =
      (profileRow?.username as string | null) ??
      slugify((user.user_metadata?.user_name as string | undefined) ?? fallbackName);

    const role = ((userRow?.role as AccountRole | undefined) ??
      (user.user_metadata?.role as AccountRole | undefined) ??
      "developer") as AccountRole;

    return {
      id: user.id,
      email: user.email ?? "",
      displayName: fallbackName,
      username: fallbackUsername,
      avatarUrl:
        (profileRow?.avatar_url as string | null) ??
        (userRow?.avatar_url as string | null) ??
        (user.user_metadata?.avatar_url as string | null) ??
        null,
      role,
      githubUsername:
        (profileRow?.github_username as string | null) ??
        (user.user_metadata?.user_name as string | null) ??
        null,
      authMode: "supabase",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  const userId = verifyLocalSession(token);
  if (!userId) return null;
  const db = readLocalDb();
  const record = db.users.find((u) => u.id === userId);
  if (!record) return null;
  return toAuthUser(record);
}

/**
 * Whether clearly labeled demo/bot profiles and sample projects are shown alongside real records.
 * Enabled by default (`bg_demo !== "0"`) so the platform is populated out-of-the-box without
 * mandatory login or manual setup; users can toggle it off (`bg_demo=0`) at any time.
 */
export async function isDemoShowcaseEnabled(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.get(DEMO_SHOWCASE_COOKIE)?.value !== "0";
}
