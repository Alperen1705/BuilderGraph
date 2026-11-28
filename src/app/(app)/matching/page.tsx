import { MatchingTool } from "@/components/matching/matching-tool";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { getDevelopers, getProjects } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("matching.title") };
}

export default async function MatchingPage() {
  const [{ t }, { developers, demoEnabled }, { projects }] = await Promise.all([
    getServerI18n(),
    getDevelopers(),
    getProjects(),
  ]);

  return (
    <>
      <PageHeader title={t("matching.title")} description={t("matching.description")} />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <MatchingTool developers={developers} projects={projects} />
    </>
  );
}
