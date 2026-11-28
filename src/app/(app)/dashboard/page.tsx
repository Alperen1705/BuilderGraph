import { OverviewWorkspace, type ActivityRange } from "@/components/dashboard/overview-workspace";
import { getDashboardData } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("dashboard.title") };
}

function parseRange(raw?: string): ActivityRange {
  if (raw === "7d" || raw === "30d" || raw === "90d" || raw === "all") return raw;
  return "30d";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ eco?: string; range?: string }>;
}) {
  const [params, d] = await Promise.all([searchParams, getDashboardData()]);
  const validEco =
    params.eco && d.ecosystems.some((e) => e.slug === params.eco) ? params.eco : "all";
  const initialRange = parseRange(params.range);

  return (
    <OverviewWorkspace
      source={d.source}
      supabaseConfigured={isSupabaseConfigured()}
      demoEnabled={d.demoEnabled}
      lastSyncedAt={d.lastSyncedAt}
      serverNow={d.generatedAt}
      initialEcosystem={validEco}
      initialRange={initialRange}
      developers={d.developers}
      projects={d.projects}
      ecosystems={d.ecosystems}
      opportunities={d.opportunities}
      fundingRecords={d.fundingRecords}
      activeApplicationsCount={d.activeApplicationsCount}
    />
  );
}
