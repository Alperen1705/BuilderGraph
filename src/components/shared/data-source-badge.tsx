"use client";

import {
  CheckCircle2,
  Coins,
  Cpu,
  FlaskConical,
  HelpCircle,
  UserCheck,
} from "lucide-react";
import { GithubMark } from "@/components/developers/developer-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { formatLocaleDate } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type DataSourceLabelType =
  | "github"
  | "user_provided"
  | "demo"
  | "onchain"
  | "verified"
  | "estimated"
  | "not_available";

const VARIANT_MAP: Record<
  DataSourceLabelType,
  "brand" | "outline" | "warning" | "success" | "violet"
> = {
  github: "brand",
  user_provided: "outline",
  demo: "warning",
  onchain: "violet",
  verified: "success",
  estimated: "outline",
  not_available: "outline",
};

export function DataSourceBadge({
  source,
  syncedAt,
  className,
}: {
  source: DataSourceLabelType;
  syncedAt?: string | null;
  className?: string;
}) {
  const { t, locale } = useI18n();

  const label = t(`dataSource.${source}`);
  const title = syncedAt
    ? `${label} · ${t("settings.lastSynced", { date: formatLocaleDate(syncedAt, locale) })}`
    : label;

  return (
    <Badge
      variant={VARIANT_MAP[source]}
      title={title}
      className={cn(
        source === "user_provided" && "border-dashed",
        source === "not_available" && "opacity-70",
        className,
      )}
    >
      {source === "github" && <GithubMark className="size-3" />}
      {source === "user_provided" && <UserCheck className="size-3" />}
      {source === "demo" && <FlaskConical className="size-3" />}
      {source === "onchain" && <Coins className="size-3" />}
      {source === "verified" && <CheckCircle2 className="size-3" />}
      {source === "estimated" && <Cpu className="size-3" />}
      {source === "not_available" && <HelpCircle className="size-3" />}
      <span>{label}</span>
    </Badge>
  );
}
