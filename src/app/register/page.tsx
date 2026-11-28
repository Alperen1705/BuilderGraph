import { AuthShell, RegisterPanel } from "@/components/layout/login-panel";
import { getServerI18n } from "@/lib/i18n/server";
import { isGithubOAuthEnabled } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("nav.register") };
}

export default function RegisterPage() {
  return (
    <AuthShell titleKey="auth.registerTitle" subtitleKey="auth.registerSubtitle">
      <RegisterPanel githubOAuthEnabled={isGithubOAuthEnabled()} />
    </AuthShell>
  );
}
