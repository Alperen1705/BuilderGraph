import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FlaskConical,
  GitFork,
  Info,
  MapPin,
  RefreshCw,
  ShieldQuestion,
  Users,
  Wallet,
} from "lucide-react";
import { ContributionBarChart } from "@/components/dashboard/charts";
import { ActivityTimeline } from "@/components/developers/activity-timeline";
import { GithubMark } from "@/components/developers/developer-card";
import { ProfileOwnerActions } from "@/components/developers/profile-owner-actions";
import { RepositoryTabs } from "@/components/developers/repository-tabs";
import { ReportButton } from "@/components/funding/report-modal";
import { ProjectLogo } from "@/components/projects/project-card";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { WatchButton } from "@/components/shared/watch-button";
import { langColor } from "@/components/shared/sparkline";
import { DemoBadge, EmptyState, ErrorState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { getDeveloper, getDevelopers, getProjects } from "@/lib/data";
import { describeFailure, fetchGithubDeveloper, usernameSchema } from "@/lib/github/client";
import { formatLocaleDate, formatLocaleNumber, formatTimeAgo, type Locale } from "@/lib/i18n";
import { getServerI18n } from "@/lib/i18n/server";
import {
  getSolanaExplorerAddressUrl,
  getSolanaNetwork,
  shortenSolanaAddress,
} from "@/lib/solana/config";
import { calculateDeveloperReputation } from "@/lib/reputation";
import type { Developer } from "@/lib/types";

type Params = { params: Promise<{ username: string }> };

async function resolveDeveloper(username: string, locale: Locale) {
  const catalog = await getDeveloper(username);
  if (catalog) return { developer: catalog, error: null as string | null };
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return { developer: null, error: "invalid" as const };
  const live = await fetchGithubDeveloper(parsed.data);
  if (live.ok) return { developer: live.data, error: null };
  return {
    developer: null,
    error: live.reason === "not_found" ? ("not_found" as const) : describeFailure(live, locale),
  };
}

export async function generateMetadata({ params }: Params) {
  const { username } = await params;
  return { title: `@${username}` };
}

export default async function DeveloperProfilePage({ params }: Params) {
  const { username } = await params;
  const [{ t, locale }, viewer] = await Promise.all([getServerI18n(), getCurrentUser()]);
  const { developer: d, error } = await resolveDeveloper(username, locale);

  if (!d) {
    if (error === "invalid" || error === "not_found") notFound();
    return (
      <>
        <Link
          href="/developers"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {t("developers.allDevelopers")}
        </Link>
        <ErrorState
          title={t("developers.githubLoadError")}
          description={error ?? t("common.errorDescription")}
          action={
            <Button asChild variant="secondary">
              <Link href={`/developers/${username}`}>{t("common.tryAgain")}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const [{ projects }, { developers }] = await Promise.all([getProjects(), getDevelopers()]);
  const projectBySlug = new Map(projects.map((p) => [p.slug, p]));
  const collaborators = findCollaborators(d, developers);
  const trackedContribs = d.contributions.filter(
    (c) => c.projectSlug && projectBySlug.has(c.projectSlug),
  );
  const isOwner = !!viewer && !!d.userId && viewer.id === d.userId;
  const totalCommits = d.contributions.reduce((s, c) => s + c.commits, 0);
  const reputation = calculateDeveloperReputation(d);

  const chartData = d.contributions.slice(0, 6).map((c) => ({
    name: c.projectSlug
      ? (projectBySlug.get(c.projectSlug)?.name ?? c.projectSlug)
      : (c.repo.split("/")[1] ?? c.repo).slice(0, 16),
    commits: c.commits,
    pullRequests: c.pullRequests,
  }));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/developers"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {t("developers.allDevelopers")}
        </Link>

        <div className="flex items-center gap-2">
          <WatchButton
            entityType="developer"
            entitySlug={d.username}
            label={d.name || `@${d.username}`}
            subtitle={d.bio || `@${d.username}`}
            href={`/developers/${d.username}`}
          />
          {isOwner && (
            <ProfileOwnerActions
              username={d.username}
              githubUsername={d.githubUsername}
              allProjects={projects.filter((p) => p.source !== "demo")}
            />
          )}
        </div>
      </div>

      {/* Professional Technical Identity Header */}
      <Card className="overflow-hidden">
        <div className="p-6 sm:p-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <Avatar
              name={d.name}
              src={d.avatarUrl}
              className="size-20 text-xl ring-2 ring-brand/30"
            />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{d.name}</h1>
                {d.primaryRole && <Badge variant="brand">{d.primaryRole}</Badge>}
                {d.source === "demo" && <DemoBadge kind="bot" />}
                {d.source === "github" && <Badge variant="brand">{t("common.liveGithub")}</Badge>}
                {(d.source === "supabase" || d.source === "local") && (
                  <Badge variant="success">
                    <CheckCircle2 className="size-3" /> {t("common.databaseRecord")}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
                <span className="text-foreground/90">@{d.username}</span>
                {d.location && (
                  <span className="inline-flex items-center gap-1 font-sans">
                    <MapPin className="size-3.5" /> {d.location}
                  </span>
                )}
                {d.walletAddress && (
                  <a
                    href={getSolanaExplorerAddressUrl(d.walletAddress, getSolanaNetwork())}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground hover:border-brand/50 hover:text-brand"
                    title={d.walletAddress}
                  >
                    <Wallet className="size-3 text-brand" />
                    {shortenSolanaAddress(d.walletAddress)}
                    <ExternalLink className="size-2.5" />
                  </a>
                )}
                {d.githubSyncedAt && (
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw className="size-3 text-brand" />
                    {t("settings.lastSynced", {
                      date: formatLocaleDate(d.githubSyncedAt, locale),
                    })}
                  </span>
                )}
              </div>

              {d.bio && (
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{d.bio}</p>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {d.ecosystems.map((e) => (
                  <EcosystemBadge key={e} slug={e} />
                ))}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {d.githubUrl && (
                <Button asChild variant="secondary" size="sm">
                  <a href={d.githubUrl} target="_blank" rel="noopener noreferrer">
                    <GithubMark className="size-4" /> GitHub <ExternalLink className="size-3" />
                  </a>
                </Button>
              )}
              <ReportButton targetType="developer" targetId={d.username} signedIn={!!viewer} />
            </div>
          </div>
        </div>

        {/* Precision Telemetry Strip */}
        <div className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border bg-surface/80 sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-3.5">
            <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatLocaleNumber(d.followers, locale)}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Users className="size-3" /> {t("developers.followers", { n: "" }).trim()}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
              {d.publicRepos}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <GitFork className="size-3" /> {t("developers.publicRepos", { n: "" }).trim()}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="font-mono text-lg font-semibold tabular-nums text-brand">
              {formatLocaleNumber(totalCommits, locale)}
            </p>
            <p className="text-[11px] text-muted-foreground">{t("developers.colCommits")}</p>
          </div>
          <div className="px-5 py-3.5">
            <p className="font-mono text-sm font-semibold text-foreground">
              {formatTimeAgo(d.lastActiveAt, locale)}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="size-3" /> {t("developers.colActivity")}
            </p>
          </div>
        </div>
      </Card>

      {d.source === "demo" && (
        <div className="flex items-start gap-3 rounded-md border border-warning/35 bg-warning/10 px-4 py-3 text-[13px] text-warning">
          <FlaskConical className="mt-0.5 size-4 shrink-0" />
          <p>{t("developers.demoAccountNotice")}</p>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-md border border-border bg-surface/70 px-4 py-3 text-[13px] text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-brand" />
        <p>{t("developers.contextBanner")}</p>
      </div>

      {/* Transparent Developer Reputation System */}
      <Card className="tech-corners">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {t("reputation.title")}
                <Badge variant="brand">{t(`reputation.categories.${reputation.category}`)}</Badge>
                {reputation.isDemo ? (
                  <DataSourceBadge source="demo" />
                ) : reputation.isEstimated ? (
                  <DataSourceBadge source="estimated" />
                ) : (
                  <DataSourceBadge source="github" syncedAt={d.githubSyncedAt} />
                )}
              </CardTitle>
              <CardDescription className="mt-1">{t("reputation.description")}</CardDescription>
            </div>
            <div className="flex items-baseline gap-1.5 rounded-sm border border-border bg-surface px-3.5 py-2 font-mono">
              <span className="text-2xl font-semibold tabular-nums text-foreground">
                {reputation.score}
              </span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reputation.factors.map((factor) => {
              const pct = Math.round((factor.points / factor.maxPoints) * 100);
              return (
                <div
                  key={factor.key}
                  className="rounded-sm border border-border bg-background/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      {t(`reputation.factors.${factor.key}`)}
                    </span>
                    <span className="font-mono tabular-nums text-brand">
                      {factor.points}/{factor.maxPoints}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                    <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="truncate">{factor.detail}</span>
                    <DataSourceBadge source={factor.source} className="shrink-0" />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="font-mono text-[11px] text-muted-foreground">
            {t("reputation.disclaimer")}
          </p>
        </CardContent>
      </Card>

      {/* Chronological Developer Activity Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>{t("developers.timelineTitle")}</CardTitle>
          <CardDescription>{t("developers.timelineDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityTimeline
            contributions={d.contributions}
            source={d.source}
            syncedAt={d.githubSyncedAt}
          />
        </CardContent>
      </Card>

      {/* Evidence vs Self-Reported Skills */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {d.source === "demo"
                ? t("developers.demoSkillsTitle")
                : t("developers.inferredSkillsTitle")}
              {d.source === "demo" ? (
                <Badge variant="warning">
                  <FlaskConical className="size-3" /> {t("common.demoProfile")}
                </Badge>
              ) : (
                <Badge variant="brand">
                  <CheckCircle2 className="size-3" /> {t("developers.githubDerivedBadge")}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {d.source === "demo"
                ? t("developers.demoSkillsDesc")
                : t("developers.inferredSkillsDesc")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {d.inferredSkills.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                {t("developers.noInferredSkills")}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {d.inferredSkills.map((s) => (
                  <li
                    key={s.name}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border/70 bg-background/50 px-3 py-2"
                  >
                    <Badge variant="brand" className="shrink-0">
                      {s.name}
                    </Badge>
                    <span className="text-right text-xs text-muted-foreground">{s.evidence}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {t("developers.declaredSkillsTitle")}
              <Badge variant="warning">
                <ShieldQuestion className="size-3" /> {t("developers.selfReportedBadge")}
              </Badge>
            </CardTitle>
            <CardDescription>{t("developers.declaredSkillsDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {d.declaredSkills.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                {d.source === "github"
                  ? t("developers.unclaimedGithubNote")
                  : t("developers.noDeclaredSkills")}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {d.declaredSkills.map((s) => {
                  const backed = d.inferredSkills.some(
                    (i) => i.name.toLowerCase() === s.toLowerCase(),
                  );
                  return (
                    <Badge key={s} variant="outline" className="border-dashed py-1">
                      {s}
                      {backed && (
                        <span className="text-success">· {t("developers.backedByGithub")}</span>
                      )}
                    </Badge>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Languages Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>{t("developers.languagesTitle")}</CardTitle>
            <CardDescription>{t("developers.languagesDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.languages.length === 0 && (
              <p className="text-[13px] text-muted-foreground">{t("developers.noLanguages")}</p>
            )}
            {d.languages.map((l) => (
              <div key={l.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-foreground">{l.name}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">{l.percent}%</span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuenow={l.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={l.name}
                >
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${l.percent}%`, background: langColor(l.name) }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Contribution Volume Chart */}
        <Card>
          <CardHeader>
            <CardTitle>{t("developers.contribChartTitle")}</CardTitle>
            <CardDescription>{t("developers.contribChartDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ContributionBarChart data={chartData} />
          </CardContent>
        </Card>
      </div>

      {/* Ecosystem & Project Relationships */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>{t("developers.ecosystemExpTitle")}</CardTitle>
            <CardDescription>{t("developers.ecosystemExpDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {d.ecosystems.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">{t("developers.noEcosystems")}</p>
            ) : (
              <ul className="space-y-2">
                {d.ecosystems.map((e) => {
                  const projectCount = trackedContribs.filter(
                    (c) => projectBySlug.get(c.projectSlug!)?.ecosystem === e,
                  ).length;
                  return (
                    <li
                      key={e}
                      className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-[13px]"
                    >
                      <EcosystemBadge slug={e} />
                      <span className="font-mono text-xs text-muted-foreground">
                        {projectCount > 0
                          ? t("developers.trackedProjectsCount", { n: projectCount })
                          : t("developers.mentionedInRepos")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("developers.projectsTitle")}</CardTitle>
            <CardDescription>{t("developers.projectsDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {trackedContribs.length === 0 ? (
              <EmptyState title={t("developers.noProjects")} className="py-8" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {trackedContribs.map((c) => {
                  const p = projectBySlug.get(c.projectSlug!)!;
                  return (
                    <Link
                      key={c.repo + p.slug}
                      href={`/projects/${p.slug}`}
                      className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-background/50 p-3 transition-colors hover:border-violet/40 hover:bg-accent"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <ProjectLogo name={p.name} className="size-9 text-xs" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground group-hover:text-violet">
                            {p.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{c.role}</p>
                        </div>
                      </div>
                      <Badge variant="violet" className="font-mono">
                        {c.commits}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Contribution Timeline Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t("developers.contribHistoryTitle")}</CardTitle>
          <CardDescription>
            {d.source === "github"
              ? t("developers.contribHistoryDescGithub")
              : t("developers.contribHistoryDescDb")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {d.contributions.length === 0 ? (
            <EmptyState title={t("developers.noContributions")} className="py-8" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-4 font-medium">{t("developers.colRepo")}</th>
                    <th className="py-2 pr-4 font-medium">{t("developers.colRole")}</th>
                    <th className="py-2 pr-4 text-right font-medium">
                      {t("developers.colCommits")}
                    </th>
                    <th className="py-2 pr-4 text-right font-medium">{t("developers.colPrs")}</th>
                    <th className="py-2 font-medium">{t("developers.colPeriod")}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.contributions.map((c, idx) => (
                    <tr
                      key={`${c.repo}-${idx}`}
                      className="border-b border-border/60 last:border-0 hover:bg-accent/30"
                    >
                      <td className="py-2.5 pr-4">
                        <a
                          href={c.repoUrl}
                          target={c.repoUrl.startsWith("http") ? "_blank" : undefined}
                          rel={c.repoUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                          className="font-mono text-xs text-foreground hover:text-brand hover:underline"
                        >
                          {c.repo}
                        </a>
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">{c.role}</td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{c.commits}</td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                        {c.pullRequests}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-muted-foreground">
                        {formatLocaleDate(c.since, locale)} → {formatLocaleDate(c.lastAt, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* GitHub Repositories with Owner / Contributor Filter Tabs */}
      <Card>
        <CardHeader>
          <CardTitle>{t("developers.reposTitle")}</CardTitle>
          <CardDescription>{t("developers.reposDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <RepositoryTabs repositories={d.repositories} />
        </CardContent>
      </Card>

      {/* Collaboration Network */}
      <Card>
        <CardHeader>
          <CardTitle>{t("developers.collabTitle")}</CardTitle>
          <CardDescription>{t("developers.collabDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {collaborators.length === 0 ? (
            <EmptyState title={t("developers.noCollab")} className="py-8" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {collaborators.map(({ dev, shared }) => (
                <Link
                  key={dev.username}
                  href={`/developers/${dev.username}`}
                  className="group flex items-center gap-3 rounded-lg border border-border bg-background/50 p-3 transition-colors hover:border-brand/40 hover:bg-accent"
                >
                  <Avatar name={dev.name} src={dev.avatarUrl} className="size-9 text-xs" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground group-hover:text-brand">
                      {dev.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {shared.map((s) => projectBySlug.get(s)?.name ?? s).join(", ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function findCollaborators(d: Developer, all: Developer[]) {
  const mine = new Set(d.contributions.map((c) => c.projectSlug).filter((s): s is string => !!s));
  if (mine.size === 0) return [];
  return all
    .filter((o) => o.username !== d.username)
    .map((dev) => ({
      dev,
      shared: dev.contributions
        .map((c) => c.projectSlug)
        .filter((s): s is string => !!s && mine.has(s)),
    }))
    .filter((x) => x.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, 9);
}
