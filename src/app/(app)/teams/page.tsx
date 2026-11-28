import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { TeamFinder } from "@/components/teams/team-finder";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjects } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("teams.title") };
}

export default async function TeamsPage() {
  const [{ t }, user, { projects, demoEnabled }] = await Promise.all([
    getServerI18n(),
    getCurrentUser(),
    getProjects(),
  ]);

  return (
    <>
      <PageHeader title={t("teams.title")} description={t("teams.description")} />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <TeamFinder projects={projects} signedIn={!!user} />
    </>
  );
}
