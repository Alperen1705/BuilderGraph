import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/settings/settings-client";
import { PageHeader } from "@/components/shared/page-header";
import { SystemBanner } from "@/components/shared/states";
import { getCurrentUser } from "@/lib/auth/session";
import { getOwnDeveloperProfile, getOwnFundingProviders } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("settings.title") };
}

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings");

  const { t } = await getServerI18n();
  const [profile, providers] = await Promise.all([
    getOwnDeveloperProfile(user.id),
    getOwnFundingProviders(user.id),
  ]);

  return (
    <>
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <SystemBanner supabaseConfigured={isSupabaseConfigured()} />
      <SettingsClient user={user} profile={profile} provider={providers[0] ?? null} />
    </>
  );
}
