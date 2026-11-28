import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, ExternalLink, Info, Trophy, Users } from "lucide-react";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { WatchButton } from "@/components/shared/watch-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getHackathonBySlug, getProjects } from "@/lib/data";
import { formatLocaleDate } from "@/lib/i18n";
import { getServerI18n } from "@/lib/i18n/server";
import { calculateProjectHealth } from "@/lib/project-health";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const { hackathon } = await getHackathonBySlug(slug);
  return { title: hackathon?.name ?? "Hackathon" };
}

export default async function HackathonDetailPage({ params }: Params) {
  const { slug } = await params;
  const [{ t, locale }, { hackathon, entries }, { projects }] = await Promise.all([
    getServerI18n(),
    getHackathonBySlug(slug),
    getProjects({ includeDemo: true }),
  ]);
  if (!hackathon) notFound();

  const projectMap = new Map(projects.map((p) => [p.slug, p]));

  const officialEntries = entries
    .filter((e) => e.officialRank !== null)
    .sort((a, b) => (a.officialRank ?? 999) - (b.officialRank ?? 999));

  const communityEntries = [...entries].sort((a, b) => b.communityVotes - a.communityVotes);

  const technicalEntries = [...entries]
    .map((entry) => {
      const proj = projectMap.get(entry.projectSlug);
      const health = proj ? calculateProjectHealth(proj) : null;
      return { entry, technicalScore: health?.score ?? 0 };
    })
    .sort((a, b) => b.technicalScore - a.technicalScore);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/hackathons"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {t("hackathons.allHackathons")}
        </Link>
        <WatchButton
          entityType="hackathon"
          entitySlug={hackathon.slug}
          label={hackathon.name}
          subtitle={`${hackathon.ecosystem} · ${hackathon.organizer}`}
          href={`/hackathons/${hackathon.slug}`}
        />
      </div>

      {/* Overview Header */}
      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={hackathon.status === "active" ? "success" : "brand"}>
                {t(`hackathons.statuses.${hackathon.status}`)}
              </Badge>
              <EcosystemBadge slug={hackathon.ecosystem} />
              {hackathon.source === "demo" && <DemoBadge kind="funding" />}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">{hackathon.name}</h1>
            <p className="text-xs font-medium text-muted-foreground">{hackathon.organizer}</p>
            <p className="max-w-2xl text-sm text-muted-foreground">{hackathon.description}</p>
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-brand" />
                {formatLocaleDate(hackathon.startDate, locale)} –{" "}
                {formatLocaleDate(hackathon.endDate, locale)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5 text-violet" /> {entries.length}{" "}
                {t("dashboard.colProjects")}
              </span>
            </div>
          </div>

          {hackathon.officialUrl && (
            <Button asChild variant="secondary" size="sm">
              <a href={hackathon.officialUrl} target="_blank" rel="noopener noreferrer">
                {t("funding.officialLink")} <ExternalLink className="size-3.5" />
              </a>
            </Button>
          )}
        </div>
      </Card>

      {/* Participating Projects */}
      <Card>
        <CardHeader>
          <CardTitle>{t("hackathons.participatingTitle")}</CardTitle>
          <CardDescription>{t("hackathons.participatingDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <EmptyState title={t("hackathons.noProjectsYet")} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {entries.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-col justify-between gap-3 rounded-sm border border-border bg-background/60 p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">{e.teamName}</Badge>
                      <Badge variant="violet">{e.category}</Badge>
                    </div>
                    <Link
                      href={`/projects/${e.projectSlug}`}
                      className="block text-sm font-semibold text-foreground hover:text-brand"
                    >
                      {e.projectName}
                    </Link>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {e.projectDescription}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {e.technologies.slice(0, 4).map((tech) => (
                        <span
                          key={tech}
                          className="rounded-xs border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                    <Link
                      href={`/projects/${e.projectSlug}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {t("common.details")} →
                    </Link>
                    {e.award && <Badge variant="success">{e.award}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3-Source Separated Leaderboard */}
      <div className="space-y-3">
        <div className="flex items-start gap-2 rounded-md border border-border bg-surface/70 px-4 py-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-brand" />
          <p>{t("hackathons.leaderboardSeparationNote")}</p>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* 1. Official Ranking */}
          <Card className="p-4">
            <h3 className="flex items-center gap-2 border-b border-border pb-2.5 font-mono text-xs font-semibold uppercase tracking-wider">
              <Trophy className="size-3.5 text-warning" /> {t("hackathons.officialRankingTitle")}
            </h3>
            {officialEntries.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                {t("hackathons.officialNotAnnounced")}
              </p>
            ) : (
              <ul className="divide-y divide-border pt-2 text-xs">
                {officialEntries.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-mono font-semibold text-warning">
                        #{e.officialRank}
                      </span>{" "}
                      <Link
                        href={`/projects/${e.projectSlug}`}
                        className="font-medium text-foreground hover:text-brand"
                      >
                        {e.projectName}
                      </Link>
                      {e.award && (
                        <p className="text-[11px] text-muted-foreground">{e.award}</p>
                      )}
                    </div>
                    {e.officialScore !== null && (
                      <Badge variant="outline">{e.officialScore}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* 2. Community Ranking */}
          <Card className="p-4">
            <h3 className="flex items-center gap-2 border-b border-border pb-2.5 font-mono text-xs font-semibold uppercase tracking-wider">
              <Users className="size-3.5 text-brand" /> {t("hackathons.communityRankingTitle")}
            </h3>
            <ul className="divide-y divide-border pt-2 text-xs">
              {communityEntries.map((e, idx) => (
                <li key={e.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-mono text-muted-foreground">#{idx + 1}</span>{" "}
                    <Link
                      href={`/projects/${e.projectSlug}`}
                      className="font-medium text-foreground hover:text-brand"
                    >
                      {e.projectName}
                    </Link>
                  </div>
                  <Badge variant="outline">{e.communityVotes} votes</Badge>
                </li>
              ))}
            </ul>
          </Card>

          {/* 3. BuilderGraph Technical Score */}
          <Card className="p-4">
            <h3 className="flex items-center gap-2 border-b border-border pb-2.5 font-mono text-xs font-semibold uppercase tracking-wider">
              {t("hackathons.technicalScoreTitle")}
            </h3>
            <ul className="divide-y divide-border pt-2 text-xs">
              {technicalEntries.map(({ entry, technicalScore }, idx) => (
                <li key={entry.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-mono text-muted-foreground">#{idx + 1}</span>{" "}
                    <Link
                      href={`/projects/${entry.projectSlug}`}
                      className="font-medium text-foreground hover:text-brand"
                    >
                      {entry.projectName}
                    </Link>
                  </div>
                  <Badge variant="brand">{technicalScore}/100</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
