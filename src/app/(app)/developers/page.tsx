import { DeveloperExplorer, GithubLookup } from "@/components/developers/developer-explorer";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { getDevelopers, getProjects } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("developers.title") };
}

export default async function DevelopersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ecosystem?: string; skill?: string; language?: string }>;
}) {
  const [sp, { t }, { developers, demoEnabled }, { projects }] = await Promise.all([
    searchParams,
    getServerI18n(),
    getDevelopers(),
    getProjects(),
  ]);

  return (
    <>
      <PageHeader
        title={t("developers.title")}
        description={t("developers.description")}
        actions={<GithubLookup />}
      />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <DeveloperExplorer
        developers={developers}
        projects={projects}
        initialQuery={sp.q ?? ""}
        initialEcosystem={sp.ecosystem ?? ""}
        initialSkill={sp.skill ?? ""}
        initialLanguage={sp.language ?? ""}
      />
    </>
  );
}
