import { SupportedProjectsList } from "@/components/funding/supported-projects-list";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { getSupportedFundingRecords } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("funding.supported.title") };
}

export default async function SupportedProjectsPage() {
  const [{ t }, { records, demoEnabled }] = await Promise.all([
    getServerI18n(),
    getSupportedFundingRecords(),
  ]);

  return (
    <>
      <PageHeader
        title={t("funding.supported.title")}
        description={t("funding.supported.description")}
      />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <SupportedProjectsList records={records} />
    </>
  );
}
