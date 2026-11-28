import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ExternalLink,
  Layers,
  ShieldAlert,
} from "lucide-react";
import {
  formatFundingRange,
  OpportunityStatusBadge,
  VerificationBadge,
} from "@/components/funding/funding-card";
import { ReportButton } from "@/components/funding/report-modal";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { DemoBadge } from "@/components/shared/states";
import { WatchButton } from "@/components/shared/watch-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { getFundingOpportunity } from "@/lib/data";
import { formatLocaleDate } from "@/lib/i18n";
import { getServerI18n } from "@/lib/i18n/server";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const opp = await getFundingOpportunity(slug);
  return { title: opp?.title ?? "Funding" };
}

export default async function FundingDetailPage({ params }: Params) {
  const { slug } = await params;
  const [{ t, locale }, user, opp] = await Promise.all([
    getServerI18n(),
    getCurrentUser(),
    getFundingOpportunity(slug),
  ]);
  if (!opp) notFound();

  const fullyVerified = opp.isVerified && opp.providerVerified;
  const amountText = formatFundingRange(opp.minAmount, opp.maxAmount, opp.currency, locale, t);
  const deadlineText = opp.deadline
    ? formatLocaleDate(opp.deadline, locale)
    : t("funding.rollingDeadline");

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/funding"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {t("funding.allOpportunities")}
        </Link>

        <div className="flex items-center gap-2">
          <WatchButton
            entityType="funding"
            entitySlug={opp.slug}
            label={opp.title}
            subtitle={`${opp.providerName} · ${amountText}`}
            href={`/funding/${opp.slug}`}
          />
          <ReportButton targetType="funding_opportunity" targetId={opp.id} signedIn={!!user} />
        </div>
      </div>

      {!fullyVerified && (
        <div className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning/10 px-4 py-3 text-[13px] text-warning">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <p>{t("funding.unverifiedWarning")}</p>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Editorial Program Brief */}
        <div className="space-y-5">
          <Card className="p-6 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{t(`funding.types.${opp.fundingType}`)}</Badge>
              <OpportunityStatusBadge status={opp.status} />
              <VerificationBadge verified={fullyVerified} />
              {opp.source === "demo" && <DemoBadge kind="funding" />}
            </div>

            <h1 className="mt-4 text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              {opp.title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{opp.summary}</p>

            <div className="mt-6 space-y-5 border-t border-border pt-6">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("common.details")}
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground/90">
                  {opp.description}
                </p>
              </div>

              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("funding.eligibilityTitle")}
                </h2>
                <p className="mt-2 rounded-lg border border-border bg-background/60 p-4 text-[13px] leading-5 text-foreground">
                  {opp.eligibility || t("common.any")}
                </p>
              </div>
            </div>
          </Card>

          <Card className="border-dashed bg-surface/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Layers className="size-4 text-brand" /> {t("funding.onchainFutureTitle")}
              </CardTitle>
              <CardDescription>{t("funding.onchainFutureDesc")}</CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Sticky Key Terms & Apply Card */}
        <div className="space-y-4 lg:sticky lg:top-8">
          <Card className="p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {t("funding.keyTermsTitle")}
            </p>

            <div className="mt-4 space-y-3.5 text-xs">
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <p className="text-[11px] text-muted-foreground">
                  {t("funding.fundingPoolLabel")}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-success">
                  {amountText}
                </p>
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                <span className="text-muted-foreground">{t("funding.filters.deadline")}</span>
                <span className="inline-flex items-center gap-1 font-mono text-foreground">
                  <Calendar className="size-3 text-brand" /> {deadlineText}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                <span className="text-muted-foreground">{t("funding.stageReqLabel")}</span>
                <Badge variant="outline">{t(`projects.stage.${opp.requiredStage}`)}</Badge>
              </div>

              <div className="space-y-1.5">
                <span className="text-muted-foreground">{t("funding.supportedChainsTitle")}</span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {opp.ecosystems.map((e) => (
                    <EcosystemBadge key={e} slug={e} />
                  ))}
                  {opp.categories.map((c) => (
                    <Badge key={c} variant="violet">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-border pt-4">
              {opp.status === "open" && (
                <Button asChild className="w-full">
                  <Link href={`/funding/${opp.slug}/apply`}>
                    {t("funding.applyNow")} <ArrowRight />
                  </Link>
                </Button>
              )}
              {opp.officialUrl && (
                <Button asChild variant="secondary" className="w-full">
                  <a href={opp.officialUrl} target="_blank" rel="noopener noreferrer">
                    {t("funding.officialLink")} <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("funding.aboutProviderTitle")}</CardTitle>
              <CardDescription>{t(`funding.providerTypes.${opp.providerType}`)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[13px]">
              <p className="font-medium text-foreground">{opp.providerName}</p>
              <VerificationBadge verified={opp.providerVerified} />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
