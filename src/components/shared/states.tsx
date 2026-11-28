"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Database, FlaskConical, SearchX, TriangleAlert } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function DemoBadge({
  className,
  kind = "profile",
}: {
  className?: string;
  kind?: "profile" | "bot" | "project" | "funding";
}) {
  const { t } = useI18n();
  const labelKey =
    kind === "bot"
      ? "common.automatedDemoAccount"
      : kind === "project"
        ? "common.sampleProject"
        : kind === "funding"
          ? "common.sampleProgram"
          : "common.demoProfile";
  return (
    <Badge variant="warning" className={className} title={t("common.demoBanner")}>
      <FlaskConical className="size-3" /> {t(labelKey)}
    </Badge>
  );
}

export function SystemBanner({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const { t } = useI18n();
  if (supabaseConfigured) return null;
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-card/80 px-4 py-3 text-xs text-muted-foreground">
      <Database className="mt-0.5 size-4 shrink-0 text-brand" />
      <p>{t("common.localStoreBanner")}</p>
    </div>
  );
}

export function DataNotice({
  supabaseConfigured,
  demoEnabled,
}: {
  supabaseConfigured: boolean;
  demoEnabled: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggleDemo(next: boolean) {
    setBusy(true);
    await fetch("/api/preferences/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {!supabaseConfigured && <SystemBanner supabaseConfigured={false} />}
      <div
        className={cn(
          "flex flex-col gap-2 rounded-lg border px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between",
          demoEnabled
            ? "border-warning/30 bg-warning/5 text-warning"
            : "border-border bg-card/50 text-muted-foreground",
        )}
      >
        <div className="flex items-center gap-2">
          <FlaskConical className="size-3.5 shrink-0" />
          <span>{t("common.demoBanner")}</span>
        </div>
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 font-medium text-foreground">
          <input
            type="checkbox"
            checked={demoEnabled}
            disabled={busy}
            onChange={(e) => toggleDemo(e.target.checked)}
            className="size-4 accent-brand"
          />
          {t("common.showDemoToggle")}
        </label>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-14 text-center",
        className,
      )}
    >
      <SearchX className="mb-3 size-6 text-muted-foreground" />
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-md text-[13px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-danger/25 bg-danger/5 px-6 py-14 text-center">
      <TriangleAlert className="mb-3 size-6 text-danger" />
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-md text-[13px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
