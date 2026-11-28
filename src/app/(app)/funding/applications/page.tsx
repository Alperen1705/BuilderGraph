import Link from "next/link";
import { Coins } from "lucide-react";
import { MyApplicationsClient } from "@/components/funding/my-applications-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getMyFundingApplications } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("funding.application.myAppsTitle") };
}

export default async function MyApplicationsPage() {
  const [{ t }, user] = await Promise.all([getServerI18n(), getCurrentUser()]);
  const applications = user ? await getMyFundingApplications(user.id) : [];

  return (
    <>
      <PageHeader
        title={t("funding.application.myAppsTitle")}
        description={t("funding.application.myAppsDesc")}
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href="/funding">
              <Coins /> {t("nav.fundingExplorer")}
            </Link>
          </Button>
        }
      />
      <MyApplicationsClient applications={applications} signedIn={!!user} />
    </>
  );
}
