import { LazyNetworkGraphPageClient } from "@/components/graph/lazy-graph";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { getDevelopers, getProjects } from "@/lib/data";
import { buildGraphModel } from "@/lib/graph";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("graph.title") };
}

export default async function GraphPage() {
  const [{ t }, { developers, demoEnabled }, { projects }] = await Promise.all([
    getServerI18n(),
    getDevelopers(),
    getProjects(),
  ]);
  const model = buildGraphModel(developers, projects);

  return (
    <>
      <PageHeader title={t("graph.title")} description={t("graph.description")} />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <LazyNetworkGraphPageClient model={model} />
    </>
  );
}
