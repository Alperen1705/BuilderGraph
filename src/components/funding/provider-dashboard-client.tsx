"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  GitBranch,
  Info,
  Plus,
  Scale,
  Sparkles,
  Users,
} from "lucide-react";
import {
  ApplicationStatusBadge,
  formatFundingRange,
  OpportunityStatusBadge,
} from "@/components/funding/funding-card";
import { FundingRecordCard } from "@/components/funding/supported-projects-list";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { discoverGrantReadyProjects } from "@/lib/funding/discovery";
import { formatLocaleAmount, formatLocaleDate } from "@/lib/i18n";
import { PROJECT_CATEGORIES } from "@/lib/matching";
import type {
  ApplicationStatus,
  Developer,
  DevelopmentStage,
  FundingApplication,
  FundingCurrency,
  FundingOpportunity,
  FundingProvider,
  FundingType,
  ModerationReport,
  OpportunityStatus,
  Project,
  ProjectFundingRecord,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type Tab = "opportunities" | "applications" | "compare" | "discovery" | "portfolio" | "moderation";

export function ProviderDashboardClient({
  authorized,
  isAdmin,
  providers,
  opportunities,
  applications,
  fundedRecords,
  moderationReports,
  allProjects,
  allDevelopers,
}: {
  authorized: boolean;
  isAdmin: boolean;
  providers: FundingProvider[];
  opportunities: FundingOpportunity[];
  applications: FundingApplication[];
  fundedRecords: ProjectFundingRecord[];
  moderationReports: ModerationReport[];
  allProjects: Project[];
  allDevelopers: Developer[];
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<Tab>("opportunities");
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Provider onboarding form (when user doesn't yet have a provider org)
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<FundingProvider["providerType"]>("foundation");
  const [orgWebsite, setOrgWebsite] = useState("");
  const [orgDesc, setOrgDesc] = useState("");
  const [creatingOrg, setCreatingOrg] = useState(false);

  // Create opportunity modal
  const [createOppOpen, setCreateOppOpen] = useState(false);
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");
  const [oppTitle, setOppTitle] = useState("");
  const [oppSummary, setOppSummary] = useState("");
  const [oppDescription, setOppDescription] = useState("");
  const [oppType, setOppType] = useState<FundingType>("grant");
  const [oppEcos, setOppEcos] = useState<string[]>(["solana"]);
  const [oppCats, setOppCats] = useState<string[]>(["DeFi"]);
  const [oppMin, setOppMin] = useState("10000");
  const [oppMax, setOppMax] = useState("50000");
  const [oppCurrency, setOppCurrency] = useState<FundingCurrency>("USDC");
  const [oppDeadline, setOppDeadline] = useState("");
  const [oppStage, setOppStage] = useState<DevelopmentStage | "any">("mvp");
  const [oppEligibility, setOppEligibility] = useState("");
  const [oppOfficialUrl, setOppOfficialUrl] = useState("");
  const [savingOpp, setSavingOpp] = useState(false);

  // Review modal state
  const [activeApp, setActiveApp] = useState<FundingApplication | null>(null);
  const [techScore, setTechScore] = useState(4);
  const [teamScore, setTeamScore] = useState(4);
  const [fitScore, setFitScore] = useState(4);
  const [reviewNotes, setReviewNotes] = useState("");
  const [recommendation, setRecommendation] = useState<"approve" | "revise" | "reject">("approve");
  const [nextStatus, setNextStatus] = useState<Exclude<ApplicationStatus, "draft" | "submitted">>(
    "under_review",
  );
  const [decisionNote, setDecisionNote] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  // Discovery criteria
  const [discEco, setDiscEco] = useState("solana");
  const [discCat, setDiscCat] = useState("DeFi");
  const [discStage, setDiscStage] = useState<DevelopmentStage | "any">("any");
  const [discTech, setDiscTech] = useState("");

  const discoveredProjects = useMemo(
    () =>
      discoverGrantReadyProjects(allProjects, allDevelopers, {
        ecosystem: discEco || undefined,
        category: discCat || undefined,
        stage: discStage,
        technology: discTech || undefined,
      }),
    [allProjects, allDevelopers, discEco, discCat, discStage, discTech],
  );

  async function onCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setCreatingOrg(true);
    const res = await fetch("/api/funding/providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: orgName,
        providerType: orgType,
        websiteUrl: orgWebsite,
        description: orgDesc,
        ecosystems: ["solana"],
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    setCreatingOrg(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    if (data.id) setProviderId(data.id);
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  if (!authorized || providers.length === 0) {
    return (
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t("funding.provider.notAuthorizedTitle")}</CardTitle>
          <CardDescription>{t("funding.provider.notAuthorizedDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreateOrg} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="onb-name">{t("settings.providerName")}</Label>
                <Input
                  id="onb-name"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Solana Ecosystem Grants"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="onb-type">{t("settings.providerType")}</Label>
                <Select
                  id="onb-type"
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value as FundingProvider["providerType"])}
                >
                  <option value="foundation">{t("funding.providerTypes.foundation")}</option>
                  <option value="dao">{t("funding.providerTypes.dao")}</option>
                  <option value="vc">{t("funding.providerTypes.vc")}</option>
                  <option value="corporate">{t("funding.providerTypes.corporate")}</option>
                  <option value="accelerator">{t("funding.providerTypes.accelerator")}</option>
                  <option value="community">{t("funding.providerTypes.community")}</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="onb-web">{t("settings.providerWebsite")}</Label>
              <Input
                id="onb-web"
                type="url"
                value={orgWebsite}
                onChange={(e) => setOrgWebsite(e.target.value)}
                placeholder="https://…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="onb-desc">{t("settings.providerDescription")}</Label>
              <Textarea
                id="onb-desc"
                rows={3}
                value={orgDesc}
                onChange={(e) => setOrgDesc(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={creatingOrg}>
              {creatingOrg ? t("common.saving") : t("funding.provider.activateProviderBtn")}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  function toggleCompare(id: string) {
    setCompareIds((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (cur.length >= 4) return [...cur.slice(1), id];
      return [...cur, id];
    });
  }

  function openReviewModal(app: FundingApplication) {
    setActiveApp(app);
    const rev = app.reviews[0];
    setTechScore(rev?.technicalScore ?? 4);
    setTeamScore(rev?.teamScore ?? 4);
    setFitScore(rev?.ecosystemFitScore ?? 4);
    setReviewNotes(rev?.notes ?? "");
    setRecommendation(rev?.recommendation ?? "approve");
    setNextStatus(
      app.status === "submitted" || app.status === "draft" ? "under_review" : app.status,
    );
    setDecisionNote(app.decisionNote ?? "");
  }

  async function onCreateOpportunity(e: React.FormEvent) {
    e.preventDefault();
    setSavingOpp(true);
    const res = await fetch("/api/funding/opportunities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: providerId || providers[0]!.id,
        title: oppTitle,
        summary: oppSummary,
        description: oppDescription,
        fundingType: oppType,
        ecosystems: oppEcos,
        categories: oppCats,
        minAmount: oppMin ? Number(oppMin) : null,
        maxAmount: oppMax ? Number(oppMax) : null,
        currency: oppCurrency,
        deadline: oppDeadline || null,
        requiredStage: oppStage,
        eligibility: oppEligibility,
        officialUrl: oppOfficialUrl,
        status: "open",
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSavingOpp(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setCreateOppOpen(false);
    setOppTitle("");
    setOppSummary("");
    setOppDescription("");
    setOppEligibility("");
    pushToast(t("funding.provider.oppCreatedMsg"), "success");
    router.refresh();
  }

  async function onChangeOppStatus(id: string, status: OpportunityStatus) {
    const res = await fetch("/api/funding/opportunities", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      pushToast(t("common.savedSuccess"), "success");
      router.refresh();
    }
  }

  async function onSaveReview() {
    if (!activeApp) return;
    setSavingReview(true);
    const res = await fetch("/api/funding/applications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_review",
        applicationId: activeApp.id,
        technicalScore: techScore,
        teamScore,
        ecosystemFitScore: fitScore,
        notes: reviewNotes,
        recommendation,
      }),
    });
    setSavingReview(false);
    if (!res.ok) {
      pushToast(t("common.errorDescription"), "error");
      return;
    }
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  async function onUpdateAppStatus() {
    if (!activeApp) return;
    setSavingReview(true);
    const res = await fetch("/api/funding/applications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_status",
        applicationId: activeApp.id,
        status: nextStatus,
        decisionNote,
      }),
    });
    setSavingReview(false);
    if (!res.ok) {
      pushToast(t("common.errorDescription"), "error");
      return;
    }
    setActiveApp(null);
    pushToast(t("funding.provider.statusUpdatedMsg"), "success");
    router.refresh();
  }

  async function onResolveReport(id: string, status: "investigating" | "resolved" | "dismissed") {
    const res = await fetch("/api/moderation/reports", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      pushToast(t("common.savedSuccess"), "success");
      router.refresh();
    }
  }

  const comparedApps = applications.filter((a) => compareIds.includes(a.id));
  const reviewingCount = applications.filter((a) => a.status === "under_review").length;

  return (
    <div className="space-y-5">
      {/* Grant Management KPI Telemetry Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {t("funding.provider.kpiPrograms")}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-brand">
            {opportunities.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {t("funding.provider.kpiIncoming")}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {applications.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {t("funding.provider.kpiReviewing")}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-violet">
            {reviewingCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {t("funding.provider.kpiFunded")}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-success">
            {fundedRecords.length}
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
        {(
          [
            ["opportunities", t("funding.provider.tabOpportunities")],
            ["applications", t("funding.provider.tabApplications", { n: applications.length })],
            ["compare", t("funding.provider.tabCompare", { n: compareIds.length })],
            ["discovery", t("funding.provider.tabDiscovery")],
            ["portfolio", t("funding.provider.tabPortfolio")],
            ...(isAdmin
              ? [
                  [
                    "moderation",
                    t("funding.provider.tabModeration", { n: moderationReports.length }),
                  ] as const,
                ]
              : []),
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={tab === key ? "default" : "ghost"}
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}

        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="ml-auto"
          onClick={() => setCreateOppOpen(true)}
        >
          <Plus /> {t("funding.createOpportunity")}
        </Button>
      </div>

      {/* TAB 1: Opportunities */}
      {tab === "opportunities" && (
        <div className="space-y-3">
          {opportunities.length === 0 ? (
            <EmptyState
              title={t("funding.emptyOpportunities")}
              action={
                <Button type="button" onClick={() => setCreateOppOpen(true)}>
                  <Plus /> {t("funding.createOpportunity")}
                </Button>
              }
            />
          ) : (
            opportunities.map((o) => (
              <Card
                key={o.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/funding/${o.slug}`} className="font-medium hover:underline">
                      {o.title}
                    </Link>
                    <Badge variant="brand">{t(`funding.types.${o.fundingType}`)}</Badge>
                    <OpportunityStatusBadge status={o.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatFundingRange(o.minAmount, o.maxAmount, o.currency, locale, t)} ·{" "}
                    {o.deadline ? formatLocaleDate(o.deadline, locale) : t("funding.rollingDeadline")}
                  </p>
                </div>
                <Select
                  value={o.status}
                  onChange={(e) => onChangeOppStatus(o.id, e.target.value as OpportunityStatus)}
                  className="h-8 text-xs sm:w-40"
                  aria-label={o.title}
                >
                  <option value="open">{t("funding.oppStatus.open")}</option>
                  <option value="upcoming">{t("funding.oppStatus.upcoming")}</option>
                  <option value="paused">{t("funding.oppStatus.paused")}</option>
                  <option value="closed">{t("funding.oppStatus.closed")}</option>
                </Select>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 2: Incoming Applications */}
      {tab === "applications" && (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <EmptyState title={t("funding.provider.noIncomingApps")} />
          ) : (
            applications.map((app) => {
              const selected = compareIds.includes(app.id);
              const avgScore =
                app.reviews.length > 0
                  ? (
                      app.reviews.reduce(
                        (s, r) => s + (r.technicalScore + r.teamScore + r.ecosystemFitScore) / 3,
                        0,
                      ) / app.reviews.length
                    ).toFixed(1)
                  : null;
              return (
                <Card key={app.id} className="space-y-3 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{app.projectName}</h3>
                        <ApplicationStatusBadge status={app.status} />
                        <EcosystemBadge slug={app.ecosystem} />
                        <Badge variant="outline">{app.category}</Badge>
                        <Badge variant="outline">
                          {t(`projects.stage.${app.developmentStage}`)}
                        </Badge>
                        {avgScore && <Badge variant="brand">★ {avgScore}/5</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {app.opportunityTitle} ·{" "}
                        <span className="font-medium text-foreground">
                          {formatLocaleAmount(app.requestedAmount, locale)} {app.currency}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "secondary"}
                        onClick={() => toggleCompare(app.id)}
                      >
                        {selected ? <Check /> : <Scale />}
                        {selected
                          ? t("funding.provider.selectedForCompare")
                          : t("funding.provider.selectToCompare")}
                      </Button>
                      <Button type="button" size="sm" onClick={() => openReviewModal(app)}>
                        {t("funding.provider.reviewTitle")}
                      </Button>
                    </div>
                  </div>

                  <p className="text-[13px] text-muted-foreground">{app.projectDescription}</p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      <Users className="mr-1 inline size-3.5" />
                      {app.teamMembers.length} {t("funding.application.teamTitle").toLowerCase()}
                    </span>
                    {app.githubRepoUrl && (
                      <a
                        href={app.githubRepoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-foreground hover:underline"
                      >
                        <GitBranch className="size-3.5" /> {t("common.repository")}{" "}
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                    {app.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={doc.storagePath ?? doc.externalUrl ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-brand hover:underline"
                      >
                        <FileText className="size-3.5" /> {doc.fileName}
                      </a>
                    ))}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Side-by-side Application Comparison */}
      {tab === "compare" && (
        <div className="space-y-4">
          {comparedApps.length < 2 ? (
            <EmptyState title={t("funding.provider.compareHint")} />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="p-3 font-medium">Criterion</th>
                    {comparedApps.map((a) => (
                      <th key={a.id} className="p-3 font-semibold text-foreground">
                        {a.projectName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  <tr>
                    <td className="p-3 text-muted-foreground">{t("projects.form.status")}</td>
                    {comparedApps.map((a) => (
                      <td key={a.id} className="p-3">
                        <ApplicationStatusBadge status={a.status} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-muted-foreground">{t("funding.application.stage")}</td>
                    {comparedApps.map((a) => (
                      <td key={a.id} className="p-3">
                        {t(`projects.stage.${a.developmentStage}`)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-muted-foreground">
                      {t("funding.application.requestedAmount")}
                    </td>
                    {comparedApps.map((a) => (
                      <td key={a.id} className="p-3 font-medium tabular-nums">
                        {formatLocaleAmount(a.requestedAmount, locale)} {a.currency}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-muted-foreground">{t("funding.application.teamTitle")}</td>
                    {comparedApps.map((a) => (
                      <td key={a.id} className="p-3">
                        {a.teamMembers.map((m) => m.name).join(", ") || "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-muted-foreground">{t("common.repository")}</td>
                    {comparedApps.map((a) => (
                      <td key={a.id} className="p-3">
                        {a.githubRepoUrl ? (
                          <a
                            href={a.githubRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand hover:underline"
                          >
                            GitHub ↗
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-muted-foreground">
                      {t("funding.application.milestonesTitle")}
                    </td>
                    {comparedApps.map((a) => (
                      <td key={a.id} className="p-3">
                        {a.milestones.length}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-muted-foreground">Review avg (1–5)</td>
                    {comparedApps.map((a) => {
                      const avg =
                        a.reviews.length > 0
                          ? (
                              a.reviews.reduce(
                                (s, r) =>
                                  s + (r.technicalScore + r.teamScore + r.ecosystemFitScore) / 3,
                                0,
                              ) / a.reviews.length
                            ).toFixed(2)
                          : "—";
                      return (
                        <td key={a.id} className="p-3 font-semibold">
                          {avg}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Intelligent Project & Developer Funding Discovery */}
      {tab === "discovery" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-brand" /> {t("funding.provider.discoveryTitle")}
              </CardTitle>
              <CardDescription>{t("funding.provider.discoveryDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="d-eco">{t("funding.filters.ecosystem")}</Label>
                  <Select id="d-eco" value={discEco} onChange={(e) => setDiscEco(e.target.value)}>
                    <option value="">{t("common.any")}</option>
                    {ECOSYSTEMS.map((e) => (
                      <option key={e.slug} value={e.slug}>
                        {e.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="d-cat">{t("funding.filters.category")}</Label>
                  <Select id="d-cat" value={discCat} onChange={(e) => setDiscCat(e.target.value)}>
                    <option value="">{t("common.any")}</option>
                    {PROJECT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="d-stage">{t("funding.filters.stage")}</Label>
                  <Select
                    id="d-stage"
                    value={discStage}
                    onChange={(e) => setDiscStage(e.target.value as DevelopmentStage | "any")}
                  >
                    <option value="any">{t("projects.stage.any")}</option>
                    <option value="idea">{t("projects.stage.idea")}</option>
                    <option value="mvp">{t("projects.stage.mvp")}</option>
                    <option value="testnet">{t("projects.stage.testnet")}</option>
                    <option value="mainnet">{t("projects.stage.mainnet")}</option>
                    <option value="growth">{t("projects.stage.growth")}</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="d-tech">{t("projects.technologies")}</Label>
                  <Input
                    id="d-tech"
                    value={discTech}
                    onChange={(e) => setDiscTech(e.target.value)}
                    placeholder="Rust, Anchor, TypeScript…"
                  />
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                <span>{t("funding.provider.discoveryDisclaimer")}</span>
              </div>
            </CardContent>
          </Card>

          {discoveredProjects.length === 0 ? (
            <EmptyState title={t("projects.emptyTitle")} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {discoveredProjects.map(({ project: p, teamDevelopers, score, rationale }) => (
                <Card key={p.slug} className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/projects/${p.slug}`}
                        className="text-base font-semibold hover:underline"
                      >
                        {p.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <EcosystemBadge slug={p.ecosystem} />
                        <Badge variant="outline">{p.category}</Badge>
                        <Badge variant="outline">{t(`projects.stage.${p.stage ?? "mvp"}`)}</Badge>
                      </div>
                    </div>
                    <Badge variant={score >= 75 ? "success" : "brand"} className="tabular-nums">
                      {score}/100
                    </Badge>
                  </div>

                  <p className="text-[13px] text-muted-foreground">{p.description}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {p.technologies.map((tech) => (
                      <Badge key={tech} variant="default">
                        {tech}
                      </Badge>
                    ))}
                  </div>

                  {teamDevelopers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {teamDevelopers.slice(0, 4).map((dev) => (
                        <Link
                          key={dev.username}
                          href={`/developers/${dev.username}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs hover:bg-accent"
                        >
                          <Avatar name={dev.name} src={dev.avatarUrl} className="size-4 text-[9px]" />
                          @{dev.username}
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-border pt-2.5 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {t("funding.provider.whyProjectMatched")}:
                    </span>{" "}
                    {rationale.join(" · ")}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Funded Portfolio */}
      {tab === "portfolio" && (
        <div className="space-y-3">
          {fundedRecords.length === 0 ? (
            <EmptyState title={t("funding.supported.emptyTitle")} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {fundedRecords.map((r) => (
                <FundingRecordCard key={r.id} record={r} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Moderation Queue (Admin) */}
      {tab === "moderation" && isAdmin && (
        <div className="space-y-3">
          {moderationReports.length === 0 ? (
            <EmptyState title="No open moderation reports" />
          ) : (
            moderationReports.map((rep) => (
              <Card key={rep.id} className="space-y-2 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="warning">
                      {t(`funding.moderation.reasons.${rep.reason}`)}
                    </Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {rep.targetType}:{rep.targetId}
                    </span>
                  </div>
                  <Badge variant="outline">{rep.status}</Badge>
                </div>
                <p className="text-xs text-foreground">{rep.details}</p>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onResolveReport(rep.id, "resolved")}
                  >
                    Resolve
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onResolveReport(rep.id, "dismissed")}
                  >
                    Dismiss
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Modal: Create Opportunity */}
      <Modal
        open={createOppOpen}
        onClose={() => setCreateOppOpen(false)}
        title={t("funding.provider.newOpportunityTitle")}
        className="max-w-2xl"
      >
        <form onSubmit={onCreateOpportunity} className="space-y-4">
          {providers.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="co-prov">{t("funding.aboutProviderTitle")}</Label>
              <Select
                id="co-prov"
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="co-title">{t("funding.provider.oppTitle")}</Label>
              <Input
                id="co-title"
                value={oppTitle}
                onChange={(e) => setOppTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-type">{t("funding.provider.oppType")}</Label>
              <Select
                id="co-type"
                value={oppType}
                onChange={(e) => setOppType(e.target.value as FundingType)}
              >
                <option value="grant">{t("funding.types.grant")}</option>
                <option value="hackathon">{t("funding.types.hackathon")}</option>
                <option value="ecosystem_fund">{t("funding.types.ecosystem_fund")}</option>
                <option value="sponsorship">{t("funding.types.sponsorship")}</option>
                <option value="bounty">{t("funding.types.bounty")}</option>
                <option value="accelerator">{t("funding.types.accelerator")}</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-sum">{t("funding.provider.oppSummary")}</Label>
            <Input
              id="co-sum"
              value={oppSummary}
              onChange={(e) => setOppSummary(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-desc">{t("funding.provider.oppDescription")}</Label>
            <Textarea
              id="co-desc"
              rows={3}
              value={oppDescription}
              onChange={(e) => setOppDescription(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>{t("funding.supportedChainsTitle")}</Label>
            <div className="flex flex-wrap gap-1.5">
              {ECOSYSTEMS.map((eco) => {
                const on = oppEcos.includes(eco.slug);
                return (
                  <button
                    key={eco.slug}
                    type="button"
                    onClick={() =>
                      setOppEcos((cur) =>
                        cur.includes(eco.slug)
                          ? cur.length > 1
                            ? cur.filter((x) => x !== eco.slug)
                            : cur
                          : [...cur, eco.slug],
                      )
                    }
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs",
                      on
                        ? "border-brand/50 bg-brand/15 text-brand"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {eco.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t("funding.filters.category")}</Label>
            <div className="flex flex-wrap gap-1.5">
              {PROJECT_CATEGORIES.map((cat) => {
                const on = oppCats.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setOppCats((cur) =>
                        cur.includes(cat)
                          ? cur.length > 1
                            ? cur.filter((x) => x !== cat)
                            : cur
                          : [...cur, cat],
                      )
                    }
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs",
                      on
                        ? "border-brand/50 bg-brand/15 text-brand"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="co-min">{t("funding.provider.oppMinAmount")}</Label>
              <Input
                id="co-min"
                type="number"
                min={0}
                value={oppMin}
                onChange={(e) => setOppMin(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-max">{t("funding.provider.oppMaxAmount")}</Label>
              <Input
                id="co-max"
                type="number"
                min={0}
                value={oppMax}
                onChange={(e) => setOppMax(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-cur">{t("funding.application.currency")}</Label>
              <Select
                id="co-cur"
                value={oppCurrency}
                onChange={(e) => setOppCurrency(e.target.value as FundingCurrency)}
              >
                <option value="USDC">USDC</option>
                <option value="USD">USD</option>
                <option value="SOL">SOL</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="co-dl">{t("funding.provider.oppDeadline")}</Label>
              <Input
                id="co-dl"
                type="date"
                value={oppDeadline}
                onChange={(e) => setOppDeadline(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-st">{t("funding.provider.oppStage")}</Label>
              <Select
                id="co-st"
                value={oppStage}
                onChange={(e) => setOppStage(e.target.value as DevelopmentStage | "any")}
              >
                <option value="any">{t("projects.stage.any")}</option>
                <option value="idea">{t("projects.stage.idea")}</option>
                <option value="mvp">{t("projects.stage.mvp")}</option>
                <option value="testnet">{t("projects.stage.testnet")}</option>
                <option value="mainnet">{t("projects.stage.mainnet")}</option>
                <option value="growth">{t("projects.stage.growth")}</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-elig">{t("funding.provider.oppEligibility")}</Label>
            <Textarea
              id="co-elig"
              rows={2}
              value={oppEligibility}
              onChange={(e) => setOppEligibility(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-url">{t("funding.provider.oppOfficialUrl")}</Label>
            <Input
              id="co-url"
              type="url"
              value={oppOfficialUrl}
              onChange={(e) => setOppOfficialUrl(e.target.value)}
              placeholder="https://…"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOppOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={savingOpp}>
              {savingOpp ? t("common.saving") : t("funding.createOpportunity")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Review Application & Update Status */}
      <Modal
        open={!!activeApp}
        onClose={() => setActiveApp(null)}
        title={activeApp ? `${t("funding.provider.reviewTitle")} — ${activeApp.projectName}` : ""}
        className="max-w-xl"
      >
        {activeApp && (
          <div className="space-y-5">
            <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5 text-xs">
              <p className="font-medium text-foreground">{activeApp.fundingPurpose}</p>
              {activeApp.roadmap && (
                <p className="whitespace-pre-line text-muted-foreground">{activeApp.roadmap}</p>
              )}
              {activeApp.projectSlug && (
                <Link
                  href={`/projects/${activeApp.projectSlug}`}
                  className="inline-flex items-center gap-1 text-brand hover:underline"
                >
                  Open BuilderGraph Project <ArrowUpRight className="size-3" />
                </Link>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="rv-tech">{t("funding.provider.techScore")}</Label>
                <Input
                  id="rv-tech"
                  type="number"
                  min={1}
                  max={5}
                  value={techScore}
                  onChange={(e) => setTechScore(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rv-team">{t("funding.provider.teamScore")}</Label>
                <Input
                  id="rv-team"
                  type="number"
                  min={1}
                  max={5}
                  value={teamScore}
                  onChange={(e) => setTeamScore(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rv-fit">{t("funding.provider.fitScore")}</Label>
                <Input
                  id="rv-fit"
                  type="number"
                  min={1}
                  max={5}
                  value={fitScore}
                  onChange={(e) => setFitScore(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rv-rec">{t("funding.provider.recommendation")}</Label>
              <Select
                id="rv-rec"
                value={recommendation}
                onChange={(e) =>
                  setRecommendation(e.target.value as "approve" | "revise" | "reject")
                }
              >
                <option value="approve">{t("funding.provider.recApprove")}</option>
                <option value="revise">{t("funding.provider.recRevise")}</option>
                <option value="reject">{t("funding.provider.recReject")}</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rv-notes">{t("funding.provider.reviewNotes")}</Label>
              <Textarea
                id="rv-notes"
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            </div>

            <Button
              type="button"
              variant="secondary"
              disabled={savingReview}
              onClick={onSaveReview}
              className="w-full"
            >
              {t("funding.provider.saveReview")}
            </Button>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="space-y-1.5">
                <Label htmlFor="rv-status">{t("funding.provider.updateStatusLabel")}</Label>
                <Select
                  id="rv-status"
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(
                      e.target.value as Exclude<ApplicationStatus, "draft" | "submitted">,
                    )
                  }
                >
                  <option value="under_review">{t("funding.appStatus.under_review")}</option>
                  <option value="approved">{t("funding.appStatus.approved")}</option>
                  <option value="funded">{t("funding.appStatus.funded")}</option>
                  <option value="rejected">{t("funding.appStatus.rejected")}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rv-dnote">{t("funding.provider.decisionNoteLabel")}</Label>
                <Input
                  id="rv-dnote"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                />
              </div>
              <Button
                type="button"
                disabled={savingReview}
                onClick={onUpdateAppStatus}
                className="w-full"
              >
                {t("funding.provider.updateStatusBtn")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
