import { redirect } from "next/navigation";
import { ProviderDashboardClient } from "@/components/funding/provider-dashboard-client";
import { PageHeader } from "@/components/shared/page-header";
import { SystemBanner } from "@/components/shared/states";
import { getCurrentUser } from "@/lib/auth/session";
import { getDevelopers, getProjects, getProviderWorkspace } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("funding.provider.title") };
}

export default async function ProviderDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/funding/dashboard");

  const [{ t }, workspace, { projects }, { developers }] = await Promise.all([
    getServerI18n(),
    getProviderWorkspace(user),
    getProjects(),
    getDevelopers(),
  ]);

  return (
    <>
      <PageHeader
        title={t("funding.provider.title")}
        description={t("funding.provider.description")}
      />
      <SystemBanner supabaseConfigured={isSupabaseConfigured()} />
      <ProviderDashboardClient
        authorized={workspace.authorized}
        isAdmin={user.role === "admin"}
        providers={workspace.providers}
        opportunities={workspace.opportunities}
        applications={workspace.applications}
        fundedRecords={workspace.fundedRecords}
        moderationReports={workspace.moderationReports}
        allProjects={projects}
        allDevelopers={developers}
      />
    </>
  );
}
