import { AuthShell, LoginPanel } from "@/components/layout/login-panel";
import { getServerI18n } from "@/lib/i18n/server";
import { isGithubOAuthEnabled } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("nav.signIn") };
}

export default function LoginPage() {
  return (
    <AuthShell titleKey="auth.signInTitle" subtitleKey="auth.signInSubtitle">
      <LoginPanel githubOAuthEnabled={isGithubOAuthEnabled()} />
    </AuthShell>
  );
}
