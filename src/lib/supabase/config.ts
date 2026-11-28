export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  try {
    new URL(url);
  } catch {
    return null;
  }
  return { url, anonKey };
}

export const isSupabaseConfigured = () => getSupabaseConfig() !== null;

/**
 * GitHub OAuth requires both Supabase configuration AND explicit confirmation that
 * the GitHub provider is enabled in Supabase Auth. Never pretend unconfigured OAuth works.
 */
export function isGithubOAuthEnabled(): boolean {
  return isSupabaseConfigured() && process.env.NEXT_PUBLIC_GITHUB_OAUTH_ENABLED === "true";
}
