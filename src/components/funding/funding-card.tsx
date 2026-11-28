"use client";

import Link from "next/link";
import { ArrowUpRight, Calendar, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { DemoBadge } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatLocaleAmount, formatLocaleDate, type Locale } from "@/lib/i18n";
import type {
  ApplicationStatus,
  FundingCurrency,
  FundingOpportunity,
  OpportunityStatus,
} from "@/lib/types";

export function formatFundingRange(
  min: number | null,
  max: number | null,
  currency: FundingCurrency,
  locale: Locale,
  t: (k: string, v?: Record<string, string | number>) => string,
): string {
  if (min !== null && max !== null) {
    if (min === max) return `${formatLocaleAmount(max, locale)} ${currency}`;
    return t("funding.amountRange", {
      min: formatLocaleAmount(min, locale),
      max: formatLocaleAmount(max, locale),
      currency,
    });
  }
  if (max !== null) {
    return t("funding.upToAmount", { max: formatLocaleAmount(max, locale), currency });
  }
  if (min !== null) {
    return t("funding.fromAmount", { min: formatLocaleAmount(min, locale), currency });
  }
  return t("funding.undisclosedAmount");
}

export function OpportunityStatusBadge({ status }: { status: OpportunityStatus }) {
  const { t } = useI18n();
  const variant =
    status === "open"
      ? "success"
      : status === "upcoming"
        ? "brand"
        : status === "paused"
          ? "warning"
          : "outline";
  return <Badge variant={variant}>{t(`funding.oppStatus.${status}`)}</Badge>;
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useI18n();
  const variant =
    status === "funded" || status === "approved"
      ? "success"
      : status === "under_review" || status === "submitted"
        ? "brand"
        : status === "rejected"
          ? "danger"
          : "outline";
  return <Badge variant={variant}>{t(`funding.appStatus.${status}`)}</Badge>;
}

export function VerificationBadge({ verified }: { verified: boolean }) {
  const { t } = useI18n();
  if (verified) {
    return (
      <Badge variant="success">
        <ShieldCheck className="size-3" /> {t("funding.verifiedProvider")}
      </Badge>
    );
  }
  return (
    <Badge variant="warning">
      <ShieldAlert className="size-3" /> {t("funding.unverifiedListing")}
    </Badge>
  );
}

export function FundingOpportunityCard({ opportunity: o }: { opportunity: FundingOpportunity }) {
  const { t, locale } = useI18n();
  const amountText = formatFundingRange(o.minAmount, o.maxAmount, o.currency, locale, t);
  const deadlineText = o.deadline
    ? t("funding.deadlineDate", { date: formatLocaleDate(o.deadline, locale) })
    : t("funding.rollingDeadline");

  return (
    <Card className="group flex flex-col gap-3.5 p-5 hover:border-brand/45 hover:bg-card-elevated">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="brand">{t(`funding.types.${o.fundingType}`)}</Badge>
        <div className="flex flex-wrap items-center gap-1.5">
          {o.source === "demo" && <DemoBadge kind="funding" />}
          <OpportunityStatusBadge status={o.status} />
        </div>
      </div>

      <div>
        <Link
          href={`/funding/${o.slug}`}
          className="block text-[15px] font-semibold leading-snug text-foreground transition-colors group-hover:text-brand"
        >
          {o.title}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/85">{o.providerName}</span>
          <VerificationBadge verified={o.isVerified && o.providerVerified} />
        </div>
      </div>

      {/* Prominent Tabular Allocation Strip */}
      <div className="flex items-center justify-between rounded-lg border border-border/80 bg-background/60 px-3 py-2">
        <span className="font-mono text-sm font-semibold tabular-nums text-success">
          {amountText}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {t(`projects.stage.${o.requiredStage}`)}
        </span>
      </div>

      <p className="line-clamp-2 min-h-10 text-[13px] leading-5 text-muted-foreground">
        {o.summary}
      </p>

      {o.eligibility && (
        <p className="flex items-start gap-1.5 line-clamp-1 text-xs text-muted-foreground">
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-brand" />
          <span className="truncate">{o.eligibility}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {o.ecosystems.slice(0, 3).map((e) => (
          <EcosystemBadge key={e} slug={e} />
        ))}
        {o.categories.slice(0, 2).map((c) => (
          <Badge key={c} variant="outline">
            {c}
          </Badge>
        ))}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs">
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
          <Calendar className="size-3" /> {deadlineText}
        </span>
        <Link
          href={`/funding/${o.slug}`}
          className="inline-flex items-center gap-0.5 font-medium text-foreground opacity-85 transition-opacity group-hover:text-brand group-hover:opacity-100"
        >
          {t("common.details")} <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </Card>
  );
}
