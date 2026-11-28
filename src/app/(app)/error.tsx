"use client";

import { useEffect } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorState
      title={t("common.errorTitle")}
      description={t("common.errorDescription")}
      action={
        <Button variant="secondary" onClick={reset}>
          {t("common.tryAgain")}
        </Button>
      }
    />
  );
}
