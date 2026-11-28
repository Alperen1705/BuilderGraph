import Link from "next/link";
import { FileText, Landmark, Plus } from "lucide-react";
import { FundingExplorer } from "@/components/funding/funding-explorer";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getFundingOpportunities, getOwnFundingProviders } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("funding.explorerTitle") };
}

export default async function FundingExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ecosystem?: string; type?: string }>;
}) {
  const [sp, { t }, user, { opportunities, demoEnabled }] = await Promise.all([
    searchParams,
    getServerI18n(),
    getCurrentUser(),
    getFundingOpportunities(),
  ]);

  const providers = user ? await getOwnFundingProviders(user.id) : [];
  const isProvider =
    !!user && (user.role === "funding_provider" || user.role === "admin" || providers.length > 0);

  return (
    <>
      <PageHeader
        title={t("funding.explorerTitle")}
        description={t("funding.explorerDesc")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/funding/applications">
                <FileText /> {t("funding.myAppsButton")}
              </Link>
            </Button>
            {isProvider ? (
              <Button asChild size="sm">
                <Link href="/funding/dashboard">
                  <Landmark /> {t("funding.providerDashButton")}
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href={user ? "/funding/dashboard" : "/login?next=/funding/dashboard"}>
                  <Plus /> {t("funding.createOpportunity")}
                </Link>
              </Button>
            )}
          </div>
        }
      />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <FundingExplorer
        opportunities={opportunities}
        initialQuery={sp.q ?? ""}
        initialEcosystem={sp.ecosystem ?? ""}
        initialType={sp.type ?? ""}
      />
    </>
  );
}
