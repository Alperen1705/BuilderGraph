"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Coins, FolderGit2, Globe2, Trophy, Users } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { calculateProjectHealth } from "@/lib/project-health";
import type {
  Developer,
  Ecosystem,
  FundingOpportunity,
  Hackathon,
  Project,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type TimeWindow = "7d" | "30d" | "90d" | "all";
const DAY_MS = 86_400_000;

export function EcosystemIntelligence({
  ecosystems,
  developers,
  projects,
  hackathons,
  opportunities,
}: {
  ecosystems: Ecosystem[];
  developers: Developer[];
  projects: Project[];
  hackathons: Hackathon[];
  opportunities: FundingOpportunity[];
}) {
  const { t } = useI18n();
  const [serverNow] = useState(() => Date.now());
  const [selectedEco, setSelectedEco] = useState<string>("all");
  const [windowRange, setWindowRange] = useState<TimeWindow>("30d");

  const cutoffMs = useMemo(() => {
    if (windowRange === "7d") return serverNow - 7 * DAY_MS;
    if (windowRange === "30d") return serverNow - 30 * DAY_MS;
    if (windowRange === "90d") return serverNow - 90 * DAY_MS;
    return 0;
  }, [windowRange, serverNow]);

  const ecoStats = useMemo(() => {
    return ecosystems.map((eco) => {
      const ecoDevs = developers.filter((d) => d.ecosystems.includes(eco.slug));
      const activeDevs = ecoDevs.filter(
        (d) =>
          d.lastActiveAt &&
          (cutoffMs === 0 || new Date(d.lastActiveAt).getTime() >= cutoffMs),
      );
      const ecoProjs = projects.filter((p) => p.ecosystem === eco.slug);
      const activeProjs = ecoProjs.filter((p) => p.status === "active" || p.status === "building");
      const ecoHacks = hackathons.filter((h) => h.ecosystem === eco.slug);
      const ecoGrants = opportunities.filter(
        (o) => o.status === "open" && o.ecosystems.includes(eco.slug),
      );
      return {
        eco,
        totalDevs: ecoDevs.length,
        activeDevs: activeDevs.length,
        totalProjs: ecoProjs.length,
        activeProjs: activeProjs.length,
        hackathons: ecoHacks.length,
        openGrants: ecoGrants.length,
      };
    });
  }, [ecosystems, developers, projects, hackathons, opportunities, cutoffMs]);

  const filteredProjects = useMemo(
    () =>
      selectedEco === "all"
        ? projects
        : projects.filter((p) => p.ecosystem === selectedEco),
    [projects, selectedEco],
  );

  const filteredDevelopers = useMemo(
    () =>
      selectedEco === "all"
        ? developers
        : developers.filter((d) => d.ecosystems.includes(selectedEco)),
    [developers, selectedEco],
  );

  const filteredHackathons = useMemo(
    () =>
      selectedEco === "all"
        ? hackathons
        : hackathons.filter((h) => h.ecosystem === selectedEco),
    [hackathons, selectedEco],
  );

  const filteredOpportunities = useMemo(
    () =>
      selectedEco === "all"
        ? opportunities
        : opportunities.filter((o) => o.ecosystems.includes(selectedEco)),
    [opportunities, selectedEco],
  );

  const topTechs = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of filteredProjects) {
      for (const tech of p.technologies) map.set(tech, (map.get(tech) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [filteredProjects]);

  const topHealthProjects = useMemo(
    () =>
      [...filteredProjects]
        .map((p) => ({ project: p, health: calculateProjectHealth(p, serverNow) }))
        .sort((a, b) => b.health.score - a.health.score)
        .slice(0, 5),
    [filteredProjects, serverNow],
  );

  return (
    <div className="space-y-6">
      {/* Filter Strip */}
      <div className="surface-card flex flex-col gap-3 rounded-md border border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedEco("all")}
            className={cn(
              "cursor-pointer rounded-sm border px-2.5 py-1 font-mono text-xs transition-colors",
              selectedEco === "all"
                ? "border-brand/50 bg-brand/12 text-brand"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t("common.all")} ({ecosystems.length})
          </button>
          {ecosystems.map((e) => (
            <button
              key={e.slug}
              type="button"
              onClick={() => setSelectedEco(e.slug)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs transition-colors",
                selectedEco === e.slug
                  ? "border-brand/50 bg-brand/12 text-brand"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="size-2 rounded-xs" style={{ background: e.color }} />
              {e.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(["7d", "30d", "90d", "all"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowRange(w)}
              className={cn(
                "cursor-pointer rounded-sm border px-2.5 py-1 font-mono text-xs uppercase transition-colors",
                windowRange === w
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {w === "all" ? t("dashboard.rangeAll") : w}
            </button>
          ))}
        </div>
      </div>

      {/* Ecosystem Comparison Matrix */}
      <Card className="overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("ecosystems.comparisonTitle")}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface/60 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">{t("projects.filterEcosystem")}</th>
                <th className="px-3 py-2.5 text-right">{t("dashboard.colDevs")}</th>
                <th className="px-3 py-2.5 text-right">{t("dashboard.activeContributors")}</th>
                <th className="px-3 py-2.5 text-right">{t("dashboard.colProjects")}</th>
                <th className="px-3 py-2.5 text-right">{t("ecosystems.activeProjects")}</th>
                <th className="px-3 py-2.5 text-right">{t("nav.hackathons")}</th>
                <th className="px-4 py-2.5 text-right">{t("dashboard.colGrants")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {ecoStats.map((row) => (
                <tr
                  key={row.eco.slug}
                  onClick={() =>
                    setSelectedEco(selectedEco === row.eco.slug ? "all" : row.eco.slug)
                  }
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-accent/50",
                    selectedEco === row.eco.slug && "bg-brand/8",
                  )}
                >
                  <td className="px-4 py-3 font-sans font-medium text-foreground">
                    <span className="inline-flex items-center gap-2">
                      <span className="size-2 rounded-xs" style={{ background: row.eco.color }} />
                      {row.eco.name}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.totalDevs}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-success">
                    {row.activeDevs}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.totalProjs}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.activeProjs}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-violet">
                    {row.hackathons}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-brand">
                    {row.openGrants}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Filtered Breakdown */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider">
              {t("dashboard.mostActiveProjectsTitle")}
            </h3>
            <FolderGit2 className="size-3.5 text-brand" />
          </div>
          <ul className="space-y-2 text-xs">
            {topHealthProjects.map(({ project: p, health }) => (
              <li key={p.slug} className="flex items-center justify-between gap-2">
                <Link
                  href={`/projects/${p.slug}`}
                  className="truncate font-medium text-foreground hover:text-brand"
                >
                  {p.name}
                </Link>
                <Badge variant="brand">{health.score}/100</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider">
              {t("dashboard.trendingTechTitle")}
            </h3>
            <Globe2 className="size-3.5 text-violet" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {topTechs.map(([tech, count]) => (
              <Link key={tech} href={`/projects?tech=${encodeURIComponent(tech)}`}>
                <Badge variant="outline">
                  {tech} ({count})
                </Badge>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider">
              {t("ecosystems.quickLinks")}
            </h3>
            <DataSourceBadge source="estimated" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/developers${selectedEco !== "all" ? `?ecosystem=${selectedEco}` : ""}`}>
                <Users className="size-3.5" /> {filteredDevelopers.length} {t("dashboard.colDevs")}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/projects${selectedEco !== "all" ? `?ecosystem=${selectedEco}` : ""}`}>
                <FolderGit2 className="size-3.5" /> {filteredProjects.length} {t("dashboard.colProjects")}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/hackathons">
                <Trophy className="size-3.5" /> {filteredHackathons.length} {t("nav.hackathons")}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/funding${selectedEco !== "all" ? `?ecosystem=${selectedEco}` : ""}`}>
                <Coins className="size-3.5" /> {filteredOpportunities.length} {t("dashboard.colGrants")}
              </Link>
            </Button>
          </div>
          <Button asChild size="sm" className="w-full">
            <Link href="/graph">
              {t("nav.networkGraph")} <ArrowUpRight />
            </Link>
          </Button>
        </Card>
      </div>
    </div>
  );
}
