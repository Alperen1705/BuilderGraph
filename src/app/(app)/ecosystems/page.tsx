import { EcosystemIntelligence } from "@/components/ecosystems/ecosystem-intelligence";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import {
  getDevelopers,
  getEcosystems,
  getFundingOpportunities,
  getHackathons,
  getProjects,
} from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("ecosystems.title") };
}

export default async function EcosystemsPage() {
  const [{ t }, ecosystems, { developers, demoEnabled }, { projects }, { hackathons }, { opportunities }] =
    await Promise.all([
      getServerI18n(),
      getEcosystems(),
      getDevelopers(),
      getProjects(),
      getHackathons(),
      getFundingOpportunities(),
    ]);

  return (
    <>
      <PageHeader title={t("ecosystems.title")} description={t("ecosystems.description")} />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <EcosystemIntelligence
        ecosystems={ecosystems}
        developers={developers}
        projects={projects}
        hackathons={hackathons}
        opportunities={opportunities}
      />
    </>
  );
}
