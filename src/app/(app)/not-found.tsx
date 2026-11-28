import Link from "next/link";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { getServerI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getServerI18n();
  return (
    <EmptyState
      title={t("common.notFoundTitle")}
      description={t("common.notFoundDescription")}
      action={
        <Button asChild variant="secondary">
          <Link href="/developers">{t("nav.developers")}</Link>
        </Button>
      }
    />
  );
}
