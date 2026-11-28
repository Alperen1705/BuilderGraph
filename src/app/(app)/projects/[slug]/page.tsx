import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Coins, ExternalLink, Globe, RefreshCw, Star, Trophy, Users } from "lucide-react";
import { ActivityChart } from "@/components/dashboard/charts";
import { GithubMark } from "@/components/developers/developer-card";
import { ReportButton } from "@/components/funding/report-modal";
import { ProjectFundingDisclosureSection } from "@/components/funding/supported-projects-list";
import { activityLevel, ProjectLogo, StatusBadge } from "@/components/projects/project-card";
import { ProjectDetailOwnerControls } from "@/components/projects/project-form-modal";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { WatchButton } from "@/components/shared/watch-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getDevelopers,
  getHackathonsForProject,
  getProject,
  getSupportedFundingRecords,
} from "@/lib/data";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { formatLocaleDate, formatLocaleNumber, formatTimeAgo } from "@/lib/i18n";
import { getServerI18n } from "@/lib/i18n/server";
import { calculateProjectHealth } from "@/lib/project-health";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const p = await getProject(slug);
  return { title: p?.name ?? "Project" };
}

export default async function ProjectDetailPage({ params }: Params) {
  const { slug } = await params;
  const [{ t, locale }, viewer, project] = await Promise.all([
    getServerI18n(),
    getCurrentUser(),
    getProject(slug),
  ]);
  if (!project) notFound();

  const isOwner =
    !!viewer && (project.ownerUserId === viewer.id || viewer.role === "admin");

  const [{ developers }, { records: fundingRecords }, projectHackathons] = await Promise.all([
    getDevelopers({ includeDemo: project.source === "demo" }),
    getSupportedFundingRecords({
      includeDemo: project.source === "demo",
      projectSlug: project.slug,
      viewerUserId: viewer?.id ?? null,
      includeOwnerPrivate: isOwner,
    }),
    getHackathonsForProject(project.slug),
  ]);
  const health = calculateProjectHealth(project);

  const contributors = developers
    .map((dev) => {
      const c = dev.contributions.find((x) => x.projectSlug === project.slug);
      if (c) return { dev, role: c.role, commits: c.commits };
      if (project.contributors.includes(dev.username)) {
        return { dev, role: "Contributor", commits: 1 };
      }
      return null;
    })
    .filter((x): x is { dev: (typeof developers)[number]; role: string; commits: number } => !!x)
    .sort((a, b) => b.commits - a.commits);

  const eco = ECOSYSTEMS.find((e) => e.slug === project.ecosystem);
  const level = activityLevel(project);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {t("projects.allProjects")}
        </Link>

        <div className="flex items-center gap-2">
          <WatchButton
            entityType="project"
            entitySlug={project.slug}
            label={project.name}
            subtitle={`${project.ecosystem} · ${project.stage}`}
            href={`/projects/${project.slug}`}
          />
          <ProjectDetailOwnerControls
            project={project}
            isOwner={isOwner}
            signedIn={!!viewer}
          />
        </div>
      </div>

      {/* Explainable Project Health Score */}
      <Card className="tech-corners">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {t("health.title")}
                <Badge
                  variant={
                    health.category === "excellent" || health.category === "healthy"
                      ? "success"
                      : health.category === "moderate"
                        ? "brand"
                        : "warning"
                  }
                >
                  {t(`health.categories.${health.category}`)}
                </Badge>
                {health.isStale && <Badge variant="warning">{t("health.staleBadge")}</Badge>}
                <DataSourceBadge
                  source={project.source === "demo" ? "demo" : "estimated"}
                  syncedAt={project.lastRepoSyncAt}
                />
              </CardTitle>
              <CardDescription className="mt-1">{t("health.description")}</CardDescription>
            </div>
            <div className="flex items-baseline gap-1.5 rounded-sm border border-border bg-surface px-3.5 py-2 font-mono">
              <span className="text-2xl font-semibold tabular-nums text-foreground">
                {health.score}
              </span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {health.factors.map((f) => {
              const pct = Math.round((f.points / f.maxPoints) * 100);
              return (
                <div key={f.key} className="rounded-sm border border-border bg-background/60 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{t(`health.factors.${f.key}`)}</span>
                    <span className="font-mono text-brand">
                      {f.points}/{f.maxPoints}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                    <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{f.detail}</p>
                </div>
              );
            })}
          </div>
          {projectHackathons.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase text-muted-foreground">
                <Trophy className="size-3.5 text-warning" /> {t("nav.hackathons")}:
              </span>
              {projectHackathons.map(({ hackathon, entry }) => (
                <Link key={hackathon.id} href={`/hackathons/${hackathon.slug}`}>
                  <Badge variant={entry.award ? "success" : "outline"}>
                    {hackathon.name}
                    {entry.award ? ` · ${entry.award}` : ""}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
          <p className="font-mono text-[11px] text-muted-foreground">{t("health.disclaimer")}</p>
        </CardContent>
      </Card>

      <Card className="p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <ProjectLogo name={project.name} className="size-16 text-lg" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
              <StatusBadge status={project.status} />
              {project.source === "demo" && <DemoBadge kind="project" />}
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">{project.description}</p>
            <div className="flex flex-wrap items-center gap-2">
              <EcosystemBadge slug={project.ecosystem} />
              <Badge variant="outline">{project.category}</Badge>
              {project.stage && (
                <Badge variant="outline">{t(`projects.stage.${project.stage}`)}</Badge>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Star className="size-3" /> {formatLocaleNumber(project.stars, locale)}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="size-3" />{" "}
                {t("projects.contributorsCount", { n: contributors.length })}
              </span>
              {project.lastRepoSyncAt && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <RefreshCw className="size-3" />{" "}
                  {t("settings.lastSynced", {
                    date: formatLocaleDate(project.lastRepoSyncAt, locale),
                  })}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {project.repoUrl && (
              <Button asChild variant="secondary" size="sm">
                <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
                  <GithubMark className="size-4" /> {t("common.repository")}
                </a>
              </Button>
            )}
            {project.website && (
              <Button asChild variant="secondary" size="sm">
                <a href={project.website} target="_blank" rel="noopener noreferrer">
                  <Globe /> {t("common.website")} <ExternalLink className="size-3" />
                </a>
              </Button>
            )}
            <Button asChild size="sm">
              <Link href="/funding">
                <Coins /> {t("projects.applyWithProject")}
              </Link>
            </Button>
            <ReportButton targetType="project" targetId={project.slug} signedIn={!!viewer} />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("projects.aboutTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">
              {project.about}
            </p>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                {t("projects.technologies")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {project.technologies.map((tech) => (
                  <Badge key={tech}>{tech}</Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("projects.networkTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-[13px]">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: eco?.color }} />
              <span className="font-medium">{eco?.name ?? project.ecosystem}</span>
            </div>
            <p className="text-muted-foreground">
              {t("projects.devTrend")}:{" "}
              <Badge variant={level.variant}>{t(`projects.trend.${level.key}`)}</Badge>
            </p>
            {project.stage && (
              <p className="text-muted-foreground">
                {t("projects.devStage")}:{" "}
                <Badge variant="outline">{t(`projects.stage.${project.stage}`)}</Badge>
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("projects.activityTitle")}</CardTitle>
          <CardDescription>{t("projects.activityDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityChart data={project.activity} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("projects.updatesTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {project.updates.length === 0 ? (
              <EmptyState title={t("projects.noUpdates")} className="py-8" />
            ) : (
              <ol className="space-y-4 border-l border-border pl-4">
                {project.updates.map((u, idx) => (
                  <li key={u.id ?? `${u.title}-${idx}`} className="relative">
                    <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-brand" />
                    <p className="text-sm font-medium">{u.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatLocaleDate(u.date, locale)} · {formatTimeAgo(u.date, locale)}
                    </p>
                    <p className="mt-1 text-[13px] text-muted-foreground">{u.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("projects.contributorsTitle")}</CardTitle>
            <CardDescription>{t("projects.contributorsDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {contributors.length === 0 ? (
              <EmptyState title={t("projects.noContributors")} className="py-8" />
            ) : (
              <ul className="space-y-1">
                {contributors.map(({ dev, role, commits }) => (
                  <li key={dev.username}>
                    <Link
                      href={`/developers/${dev.username}`}
                      className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent"
                    >
                      <Avatar name={dev.name} src={dev.avatarUrl} className="size-8 text-xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{dev.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{role}</p>
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {t("projects.commitsCount", { n: commits })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Funding Transparency Section */}
      <ProjectFundingDisclosureSection
        projectSlug={project.slug}
        records={fundingRecords}
        isOwner={isOwner}
      />
    </>
  );
}
