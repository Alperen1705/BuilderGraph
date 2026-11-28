"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Calendar,
  Clock,
  Coins,
  FolderGit2,
  GitFork,
  Globe2,
  Layers,
  Network,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Target,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  ActivityChart,
  DeveloperCadenceChart,
  ProjectOutputChart,
} from "@/components/dashboard/charts";
import { formatFundingRange } from "@/components/funding/funding-card";
import { ProjectLogo } from "@/components/projects/project-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { LanguageSpectrumBar, Sparkline } from "@/components/shared/sparkline";
import { DataNotice, DemoBadge, EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildGraphModel } from "@/lib/graph";
import { formatLocaleDate, formatLocaleNumber, formatTimeAgo } from "@/lib/i18n";
import type {
  DataSource,
  Developer,
  Ecosystem,
  FundingOpportunity,
  Project,
  ProjectFundingRecord,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export type ActivityRange = "7d" | "30d" | "90d" | "all";

interface OverviewWorkspaceProps {
  source: DataSource;
  supabaseConfigured: boolean;
  demoEnabled: boolean;
  lastSyncedAt: string | null;
  serverNow: number;
  initialEcosystem: string;
  initialRange: ActivityRange;
  developers: Developer[];
  projects: Project[];
  ecosystems: Ecosystem[];
  opportunities: FundingOpportunity[];
  fundingRecords: ProjectFundingRecord[];
  activeApplicationsCount: number;
}

const DAY_MS = 86_400_000;

function rangeDays(range: ActivityRange): number | null {
  if (range === "7d") return 7;
  if (range === "30d") return 30;
  if (range === "90d") return 90;
  return null;
}

function projectCommitTotal(p: Project): number {
  return p.activity.reduce((sum, a) => sum + a.commits, 0);
}

function projectCommitDelta(p: Project): number | null {
  if (p.activity.length < 2) return null;
  const prev = p.activity[p.activity.length - 2]!.commits;
  const last = p.activity[p.activity.length - 1]!.commits;
  if (prev <= 0) return null;
  return ((last - prev) / prev) * 100;
}

function latestProjectTimestamp(p: Project): string | null {
  const candidates: string[] = [];
  if (p.updates[0]?.date) candidates.push(p.updates[0].date);
  if (p.updatedAt) candidates.push(p.updatedAt);
  if (p.lastRepoSyncAt) candidates.push(p.lastRepoSyncAt);
  if (p.createdAt) candidates.push(p.createdAt);
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.localeCompare(a));
  return candidates[0] ?? null;
}

function earliestDevDate(d: Developer): { iso: string | null; isExactJoin: boolean } {
  if (d.createdAt) return { iso: d.createdAt, isExactJoin: true };
  let earliest: string | null = null;
  for (const c of d.contributions) {
    if (c.since && (!earliest || c.since < earliest)) {
      earliest = c.since;
    }
  }
  return { iso: earliest, isExactJoin: false };
}

function SectionIndexHeader({
  code,
  title,
  subtitle,
  action,
}: {
  code: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-border pb-2.5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-brand">
            {code}
          </span>
          <span className="h-3 w-px bg-border" />
          <h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function OverviewWorkspace({
  source,
  supabaseConfigured,
  demoEnabled,
  lastSyncedAt,
  serverNow,
  initialEcosystem,
  initialRange,
  developers,
  projects,
  ecosystems,
  opportunities,
  fundingRecords,
  activeApplicationsCount,
}: OverviewWorkspaceProps) {
  const { t, locale } = useI18n();

  const [selectedEco, setSelectedEco] = useState<string>(initialEcosystem || "all");
  const [range, setRange] = useState<ActivityRange>(initialRange);
  const [chartTab, setChartTab] = useState<"commits" | "developers" | "projects">("commits");
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  function updateUrlParams(nextEco: string, nextRange: ActivityRange) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextEco === "all") url.searchParams.delete("eco");
    else url.searchParams.set("eco", nextEco);
    if (nextRange === "30d") url.searchParams.delete("range");
    else url.searchParams.set("range", nextRange);
    window.history.replaceState(null, "", url.toString());
  }

  function handleSelectEco(nextEco: string) {
    setSelectedEco(nextEco);
    updateUrlParams(nextEco, range);
  }

  function handleSelectRange(nextRange: ActivityRange) {
    setRange(nextRange);
    updateUrlParams(selectedEco, nextRange);
  }

  // 1. Filtered base entities by selected ecosystem
  const ecoDevelopers = useMemo(
    () =>
      selectedEco === "all"
        ? developers
        : developers.filter((d) => d.ecosystems.includes(selectedEco)),
    [developers, selectedEco],
  );

  const ecoProjects = useMemo(
    () =>
      selectedEco === "all"
        ? projects
        : projects.filter((p) => p.ecosystem === selectedEco),
    [projects, selectedEco],
  );

  const ecoOpportunities = useMemo(
    () =>
      selectedEco === "all"
        ? opportunities
        : opportunities.filter((o) => o.ecosystems.includes(selectedEco)),
    [opportunities, selectedEco],
  );

  const ecoFundingRecords = useMemo(
    () =>
      selectedEco === "all"
        ? fundingRecords
        : fundingRecords.filter(
            (r) =>
              r.projectEcosystem === selectedEco ||
              ecoProjects.some((p) => p.slug === r.projectSlug),
          ),
    [fundingRecords, selectedEco, ecoProjects],
  );

  // 2. Range-filtered active developers
  const activeWindowDays = rangeDays(range);
  const activeDevelopers = useMemo(() => {
    if (activeWindowDays === null) {
      return ecoDevelopers.filter((d) => Boolean(d.lastActiveAt));
    }
    const cutoff = serverNow - activeWindowDays * DAY_MS;
    return ecoDevelopers.filter(
      (d) => d.lastActiveAt && new Date(d.lastActiveAt).getTime() >= cutoff,
    );
  }, [ecoDevelopers, activeWindowDays, serverNow]);

  // 3. Graph & Collaborations (strictly real links)
  const graph = useMemo(
    () => buildGraphModel(ecoDevelopers, ecoProjects),
    [ecoDevelopers, ecoProjects],
  );

  // 4. Activity Series & Honest Commit Delta (only when >= 2 real monthly buckets exist)
  const activitySeries = useMemo(() => {
    const monthly = new Map<string, number>();
    for (const p of ecoProjects) {
      const slice =
        range === "7d"
          ? p.activity.slice(-2)
          : range === "30d"
            ? p.activity.slice(-3)
            : range === "90d"
              ? p.activity.slice(-4)
              : p.activity;
      for (const a of slice) {
        monthly.set(a.month, (monthly.get(a.month) ?? 0) + a.commits);
      }
    }
    return [...monthly.entries()].map(([month, commits]) => ({ month, commits }));
  }, [ecoProjects, range]);

  const commitSeriesDelta = useMemo<number | null>(() => {
    if (activitySeries.length < 2) return null;
    const prev = activitySeries[activitySeries.length - 2]!.commits;
    const last = activitySeries[activitySeries.length - 1]!.commits;
    if (prev <= 0) return null;
    return ((last - prev) / prev) * 100;
  }, [activitySeries]);

  const totalCommits = useMemo(
    () => activitySeries.reduce((s, x) => s + x.commits, 0),
    [activitySeries],
  );

  // Developer Cadence Buckets from real lastActiveAt
  const developerCadence = useMemo(() => {
    const b7 = { bucket: "≤7D", developers: 0, repos: 0 };
    const b30 = { bucket: "8–30D", developers: 0, repos: 0 };
    const b90 = { bucket: "31–90D", developers: 0, repos: 0 };
    const bOlder = { bucket: ">90D", developers: 0, repos: 0 };

    for (const d of ecoDevelopers) {
      if (!d.lastActiveAt) continue;
      const ageDays = (serverNow - new Date(d.lastActiveAt).getTime()) / DAY_MS;
      const repoCount = d.repositories.length || d.contributions.length;
      if (ageDays <= 7) {
        b7.developers += 1;
        b7.repos += repoCount;
      } else if (ageDays <= 30) {
        b30.developers += 1;
        b30.repos += repoCount;
      } else if (ageDays <= 90) {
        b90.developers += 1;
        b90.repos += repoCount;
      } else {
        bOlder.developers += 1;
        bOlder.repos += repoCount;
      }
    }
    return [b7, b30, b90, bOlder];
  }, [ecoDevelopers, serverNow]);

  const projectOutputSeries = useMemo(
    () =>
      [...ecoProjects]
        .map((p) => ({
          name: p.name.length > 12 ? `${p.name.slice(0, 11)}…` : p.name,
          commits: projectCommitTotal(p),
          contributors: p.contributors.length,
        }))
        .filter((x) => x.commits > 0 || x.contributors > 0)
        .sort((a, b) => b.commits - a.commits)
        .slice(0, 7),
    [ecoProjects],
  );

  // 5. Ecosystem Matrix (across all ecosystems so user can compare & click to filter)
  const ecosystemBreakdown = useMemo(() => {
    return ecosystems.map((e) => {
      const projs = projects.filter((p) => p.ecosystem === e.slug);
      const devs = developers.filter((d) => d.ecosystems.includes(e.slug));
      const openGrants = opportunities.filter(
        (o) => o.status === "open" && o.ecosystems.includes(e.slug),
      ).length;
      const commits = projs.reduce((sum, p) => sum + projectCommitTotal(p), 0);
      const stars = projs.reduce((sum, p) => sum + p.stars, 0);
      return {
        slug: e.slug,
        name: e.name,
        color: e.color,
        active: e.active,
        projects: projs.length,
        developers: devs.length,
        openGrants,
        commits,
        stars,
      };
    });
  }, [ecosystems, projects, developers, opportunities]);

  // 6. Insights Lists
  const recentlyActiveDevs = useMemo(() => {
    const pool = activeWindowDays !== null ? activeDevelopers : ecoDevelopers;
    return [...pool]
      .sort((a, b) => (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? ""))
      .slice(0, 5);
  }, [activeDevelopers, ecoDevelopers, activeWindowDays]);

  const recentlyJoinedDevs = useMemo(() => {
    return [...ecoDevelopers]
      .map((dev) => ({ dev, meta: earliestDevDate(dev) }))
      .sort((a, b) => {
        if (a.meta.isExactJoin !== b.meta.isExactJoin) {
          return a.meta.isExactJoin ? -1 : 1;
        }
        return (b.meta.iso ?? "").localeCompare(a.meta.iso ?? "");
      })
      .slice(0, 5);
  }, [ecoDevelopers]);

  const mostActiveProjects = useMemo(() => {
    return [...ecoProjects]
      .map((project) => ({
        project,
        commits: projectCommitTotal(project),
        delta: projectCommitDelta(project),
      }))
      .sort((a, b) => b.commits - a.commits || b.project.stars - a.project.stars)
      .slice(0, 5);
  }, [ecoProjects]);

  const recentlyUpdatedProjects = useMemo(() => {
    return [...ecoProjects]
      .map((project) => ({
        project,
        latestAt: latestProjectTimestamp(project),
        latestUpdate: project.updates[0] ?? null,
      }))
      .sort((a, b) => (b.latestAt ?? "").localeCompare(a.latestAt ?? ""))
      .slice(0, 5);
  }, [ecoProjects]);

  const trendingTechnologies = useMemo(() => {
    const counts = new Map<string, { label: string; projects: number; developers: number }>();
    const bump = (raw: string, kind: "project" | "developer") => {
      const clean = raw.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      const cur = counts.get(key) ?? { label: clean, projects: 0, developers: 0 };
      if (kind === "project") cur.projects += 1;
      else cur.developers += 1;
      counts.set(key, cur);
    };

    for (const p of ecoProjects) {
      for (const tech of p.technologies) bump(tech, "project");
    }
    for (const d of ecoDevelopers) {
      const seenDev = new Set<string>();
      for (const lang of d.languages) {
        const k = lang.name.toLowerCase();
        if (!seenDev.has(k)) {
          seenDev.add(k);
          bump(lang.name, "developer");
        }
      }
      for (const sk of d.inferredSkills) {
        const k = sk.name.toLowerCase();
        if (!seenDev.has(k)) {
          seenDev.add(k);
          bump(sk.name, "developer");
        }
      }
    }

    return [...counts.values()]
      .map((item) => ({ ...item, total: item.projects + item.developers }))
      .sort((a, b) => b.total - a.total || b.projects - a.projects)
      .slice(0, 7);
  }, [ecoProjects, ecoDevelopers]);

  // 7. Compact Network Topology Coordinates (real nodes & edges only)
  const topologyPreview = useMemo(() => {
    const W = 640;
    const H = 250;
    const projs = graph.projects.slice(0, 6);
    const projSlugs = new Set(projs.map((p) => p.slug));
    const links = graph.links.filter((l) => projSlugs.has(l.project));
    const linkedDevHandles = [...new Set(links.map((l) => l.developer))].slice(0, 8);
    const devs = graph.developers.filter((d) => linkedDevHandles.includes(d.username));

    // Real funding providers connected to visible projects
    const providerMap = new Map<string, { name: string; projects: string[] }>();
    for (const r of ecoFundingRecords) {
      if (!projSlugs.has(r.projectSlug)) continue;
      const cur = providerMap.get(r.providerName) ?? { name: r.providerName, projects: [] };
      if (!cur.projects.includes(r.projectSlug)) cur.projects.push(r.projectSlug);
      providerMap.set(r.providerName, cur);
    }
    const providers = [...providerMap.values()].slice(0, 4);

    type PreviewNode = {
      id: string;
      kind: "developer" | "project" | "provider";
      label: string;
      sublabel: string;
      href: string;
      x: number;
      y: number;
    };

    const nodes: PreviewNode[] = [];
    const nodeById = new Map<string, PreviewNode>();

    devs.forEach((d, idx) => {
      const step = H / (devs.length + 1);
      const n: PreviewNode = {
        id: `dev:${d.username}`,
        kind: "developer",
        label: `@${d.username}`,
        sublabel: `${d.projectCount} ${t("nav.projects").toLowerCase()}`,
        href: `/developers/${d.username}`,
        x: 96,
        y: Math.round(step * (idx + 1)),
      };
      nodes.push(n);
      nodeById.set(n.id, n);
    });

    projs.forEach((p, idx) => {
      const step = H / (projs.length + 1);
      const n: PreviewNode = {
        id: `proj:${p.slug}`,
        kind: "project",
        label: p.name,
        sublabel: `${p.ecosystem.toUpperCase()} · ${p.category}`,
        href: `/projects/${p.slug}`,
        x: providers.length > 0 ? 336 : 430,
        y: Math.round(step * (idx + 1)),
      };
      nodes.push(n);
      nodeById.set(n.id, n);
    });

    providers.forEach((prov, idx) => {
      const step = H / (providers.length + 1);
      const n: PreviewNode = {
        id: `prov:${prov.name}`,
        kind: "provider",
        label: prov.name,
        sublabel: t("dashboard.providerOrgLabel"),
        href: "/funding/supported",
        x: 548,
        y: Math.round(step * (idx + 1)),
      };
      nodes.push(n);
      nodeById.set(n.id, n);
    });

    const edges: { id: string; from: PreviewNode; to: PreviewNode; kind: "contrib" | "funding" }[] =
      [];

    for (const l of links) {
      const from = nodeById.get(`dev:${l.developer}`);
      const to = nodeById.get(`proj:${l.project}`);
      if (from && to) {
        edges.push({ id: `${from.id}->${to.id}`, from, to, kind: "contrib" });
      }
    }
    for (const prov of providers) {
      const to = nodeById.get(`prov:${prov.name}`);
      if (!to) continue;
      for (const slug of prov.projects) {
        const from = nodeById.get(`proj:${slug}`);
        if (from) {
          edges.push({ id: `${from.id}->${to.id}`, from, to, kind: "funding" });
        }
      }
    }

    return { W, H, nodes, edges, providerCount: providers.length };
  }, [graph, ecoFundingRecords, t]);

  // 8. Funding Intelligence Computations
  const openOpportunities = useMemo(
    () => ecoOpportunities.filter((o) => o.status === "open"),
    [ecoOpportunities],
  );

  const upcomingDeadlines = useMemo(() => {
    return openOpportunities
      .filter((o) => o.deadline && new Date(o.deadline).getTime() >= serverNow - DAY_MS)
      .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
      .slice(0, 4);
  }, [openOpportunities, serverNow]);

  const urgentDeadlinesCount = useMemo(() => {
    const thirtyDaysAhead = serverNow + 30 * DAY_MS;
    return openOpportunities.filter((o) => {
      if (!o.deadline) return false;
      const ts = new Date(o.deadline).getTime();
      return ts >= serverNow - DAY_MS && ts <= thirtyDaysAhead;
    }).length;
  }, [openOpportunities, serverNow]);

  const recentlyAddedGrants = useMemo(() => {
    return [...ecoOpportunities]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4);
  }, [ecoOpportunities]);

  const fundingByEcosystem = useMemo(() => {
    return ecosystems
      .map((e) => ({
        slug: e.slug,
        name: e.name,
        color: e.color,
        openCount: opportunities.filter(
          (o) => o.status === "open" && o.ecosystems.includes(e.slug),
        ).length,
        totalCount: opportunities.filter((o) => o.ecosystems.includes(e.slug)).length,
      }))
      .filter((x) => x.totalCount > 0)
      .sort((a, b) => b.openCount - a.openCount || b.totalCount - a.totalCount);
  }, [ecosystems, opportunities]);

  const supportedEcosystemsCount = ecosystems.filter((e) => e.active).length;
  const maxTechTotal = Math.max(1, trendingTechnologies[0]?.total ?? 1);
  const maxEcoMetric = Math.max(
    1,
    ...ecosystemBreakdown.map((e) => e.developers + e.projects),
  );
  const maxFundingEco = Math.max(1, ...fundingByEcosystem.map((e) => e.totalCount));

  const hoveredNode = topologyPreview.nodes.find((n) => n.id === hoveredNodeId) ?? null;

  return (
    <div className="space-y-7">
      {/* ===================================================================== */}
      {/* 00 // HEADER, TELEMETRY STATUS & FILTER CONTROL BAR                   */}
      {/* ===================================================================== */}
      <section className="tech-corners surface-card rounded-md border border-border">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5 text-brand">
                <span className="size-1.5 bg-brand" />
                {t("dashboard.commandBadge")}
              </span>
              <span className="text-border">|</span>
              <span className="text-muted-foreground">
                {source === "supabase" ? "DB: SUPABASE" : "DB: LOCAL"}
              </span>
              <span className="text-border">|</span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <RefreshCw className="size-3 text-brand" />
                {t("dashboard.lastSyncLabel")}:{" "}
                <strong className="font-medium text-foreground">
                  {lastSyncedAt
                    ? formatTimeAgo(lastSyncedAt, locale)
                    : t("dashboard.notSyncedYet")}
                </strong>
              </span>
              {demoEnabled && <DemoBadge />}
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {t("dashboard.title")}
            </h1>
            <p className="max-w-2xl text-[13px] leading-5 text-muted-foreground">
              {t("dashboard.description")}
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/projects">
                <Plus className="text-brand" /> {t("projects.addProject")}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/matching">
                <Target className="text-violet" /> {t("nav.matching")}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/graph">
                <Network className="text-brand" /> {t("nav.networkGraph")}
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/funding">
                <Coins /> {t("nav.fundingExplorer")}
              </Link>
            </Button>
          </div>
        </div>

        {/* Functional Ecosystem + Activity Range Filter Strip */}
        <div className="flex flex-col gap-3 bg-surface/60 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("dashboard.filterEcosystem")}>
            <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("dashboard.filterEcosystem")}:
            </span>
            <button
              type="button"
              onClick={() => handleSelectEco("all")}
              aria-pressed={selectedEco === "all"}
              className={cn(
                "cursor-pointer rounded-sm border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                selectedEco === "all"
                  ? "border-brand/50 bg-brand/12 text-brand"
                  : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
              )}
            >
              {t("common.all")} ({projects.length})
            </button>
            {ecosystems.map((eco) => {
              const active = selectedEco === eco.slug;
              const count = projects.filter((p) => p.ecosystem === eco.slug).length;
              return (
                <button
                  key={eco.slug}
                  type="button"
                  onClick={() => handleSelectEco(eco.slug)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                    active
                      ? "border-brand/50 bg-brand/12 text-brand"
                      : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                  )}
                >
                  <span className="size-1.5 rounded-xs" style={{ background: eco.color }} />
                  <span>{eco.name}</span>
                  <span className="text-[10px] opacity-75">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("dashboard.filterRange")}>
            <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("dashboard.filterRange")}:
            </span>
            {(
              [
                { id: "7d", label: t("dashboard.range7d") },
                { id: "30d", label: t("dashboard.range30d") },
                { id: "90d", label: t("dashboard.range90d") },
                { id: "all", label: t("dashboard.rangeAll") },
              ] as const
            ).map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectRange(opt.id)}
                  aria-pressed={active}
                  className={cn(
                    "cursor-pointer rounded-sm border px-2.5 py-1 font-mono text-[11px] font-medium uppercase transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <DataNotice supabaseConfigured={supabaseConfigured} demoEnabled={demoEnabled} />

      {/* ===================================================================== */}
      {/* 01 // 6 MAIN INTELLIGENCE METRICS (1PX HAIRLINE TECHNICAL MATRIX)     */}
      {/* ===================================================================== */}
      <section aria-label={t("dashboard.metricsAria")}>
        <div className="tech-corners surface-card grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-md border border-border md:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
          {/* Metric 01: Total Developers */}
          <Link
            href={selectedEco === "all" ? "/developers" : `/developers?ecosystem=${selectedEco}`}
            className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                01 // {t("dashboard.totalDevelopers")}
              </span>
              <Users className="size-3.5 text-brand" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[28px]">
              {formatLocaleNumber(ecoDevelopers.length, locale)}
            </p>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground group-hover:text-brand">
              {t("dashboard.totalDevelopersHint")}
            </p>
          </Link>

          {/* Metric 02: Total Projects (with real commit sparkline if >=2 points) */}
          <Link
            href={selectedEco === "all" ? "/projects" : `/projects?ecosystem=${selectedEco}`}
            className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                02 // {t("dashboard.trackedProjects")}
              </span>
              <FolderGit2 className="size-3.5 text-violet" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[28px]">
                {formatLocaleNumber(ecoProjects.length, locale)}
              </p>
              {activitySeries.length >= 2 && (
                <Sparkline
                  values={activitySeries.map((x) => x.commits)}
                  color="var(--brand)"
                  width={54}
                  height={20}
                />
              )}
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground group-hover:text-brand">
              {commitSeriesDelta !== null
                ? `${commitSeriesDelta >= 0 ? "+" : ""}${commitSeriesDelta.toFixed(0)}% ${t("dashboard.commitsLabel")}`
                : t("dashboard.trackedProjectsHint")}
            </p>
          </Link>

          {/* Metric 03: Active Developers */}
          <Link
            href="/developers"
            className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                03 // {t("dashboard.activeContributors")}
              </span>
              <UserCheck className="size-3.5 text-success" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[28px]">
              {formatLocaleNumber(activeDevelopers.length, locale)}
            </p>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground group-hover:text-brand">
              {range === "all"
                ? t("dashboard.activeWindowAll")
                : t("dashboard.activeWindowHint", { range: range.toUpperCase() })}
            </p>
          </Link>

          {/* Metric 04: Total Ecosystems */}
          <div className="flex flex-col justify-between p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                04 // {t("dashboard.totalEcosystemsMetric")}
              </span>
              <Globe2 className="size-3.5 text-brand" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[28px]">
              {formatLocaleNumber(ecosystems.length, locale)}
            </p>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground">
              {t("dashboard.activeEcosystemsSub", { active: supportedEcosystemsCount })}
            </p>
          </div>

          {/* Metric 05: Open Funding Opportunities */}
          <Link
            href={selectedEco === "all" ? "/funding" : `/funding?ecosystem=${selectedEco}`}
            className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                05 // {t("dashboard.openFunding")}
              </span>
              <Coins className="size-3.5 text-warning" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[28px]">
              {formatLocaleNumber(openOpportunities.length, locale)}
            </p>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground group-hover:text-brand">
              {t("dashboard.openFundingHint")}
            </p>
          </Link>

          {/* Metric 06: Active Collaborations */}
          <Link
            href="/graph"
            className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                06 // {t("dashboard.activeCollaborations")}
              </span>
              <GitFork className="size-3.5 text-violet" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[28px]">
              {formatLocaleNumber(graph.collaborations.length, locale)}
            </p>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground group-hover:text-brand">
              {t("dashboard.collabLinksSub", { links: graph.links.length })}
            </p>
          </Link>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 02 // ECOSYSTEM ACTIVITY & GROWTH MATRIX                              */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <SectionIndexHeader
          code="01 // TELEMETRY"
          title={t("dashboard.ecosystemActivitySection")}
          subtitle={t("dashboard.ecosystemActivityDesc")}
        />

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Multi-View Activity Plot */}
          <div className="surface-card flex flex-col justify-between rounded-md border border-border lg:col-span-7">
            <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {chartTab === "commits"
                    ? t("dashboard.activityTitle")
                    : chartTab === "developers"
                      ? t("dashboard.devCadenceTitle")
                      : t("dashboard.projectOutputTitle")}
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {chartTab === "commits"
                    ? t("dashboard.activityDesc")
                    : chartTab === "developers"
                      ? t("dashboard.devCadenceDesc")
                      : t("dashboard.projectOutputDesc")}
                </p>
              </div>
              <div className="inline-flex rounded-sm border border-border bg-surface p-0.5 font-mono text-[11px]">
                {(
                  [
                    { id: "commits", label: t("dashboard.tabCommits") },
                    { id: "developers", label: t("dashboard.tabDevelopers") },
                    { id: "projects", label: t("dashboard.tabProjects") },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartTab(tab.id)}
                    aria-pressed={chartTab === tab.id}
                    className={cn(
                      "cursor-pointer rounded-xs px-2.5 py-1 transition-colors",
                      chartTab === tab.id
                        ? "bg-card font-medium text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-grid-fine p-4">
              {chartTab === "commits" && <ActivityChart data={activitySeries} />}
              {chartTab === "developers" && <DeveloperCadenceChart data={developerCadence} />}
              {chartTab === "projects" && <ProjectOutputChart data={projectOutputSeries} />}
            </div>

            <div className="grid grid-cols-3 divide-x divide-border border-t border-border bg-surface/50 font-mono text-xs">
              <div className="px-4 py-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">
                  {t("dashboard.commitsLabel")}
                </span>
                <span className="mt-0.5 block font-semibold tabular-nums text-foreground">
                  {formatLocaleNumber(totalCommits, locale)}
                </span>
              </div>
              <div className="px-4 py-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">
                  {t("dashboard.avgCommitsPerProject")}
                </span>
                <span className="mt-0.5 block font-semibold tabular-nums text-foreground">
                  {ecoProjects.length > 0
                    ? formatLocaleNumber(Math.round(totalCommits / ecoProjects.length), locale)
                    : "0"}
                </span>
              </div>
              <div className="px-4 py-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">
                  {t("dashboard.latestPeriodDelta")}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block font-semibold tabular-nums",
                    commitSeriesDelta === null
                      ? "text-muted-foreground"
                      : commitSeriesDelta >= 0
                        ? "text-success"
                        : "text-warning",
                  )}
                >
                  {commitSeriesDelta === null
                    ? "—"
                    : `${commitSeriesDelta >= 0 ? "+" : ""}${commitSeriesDelta.toFixed(1)}%`}
                </span>
              </div>
            </div>
          </div>

          {/* Ecosystem Growth & Coverage Matrix */}
          <div className="surface-card flex flex-col justify-between rounded-md border border-border lg:col-span-5">
            <div className="border-b border-border px-4 py-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                {t("dashboard.ecosystemDistTitle")}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("dashboard.ecosystemGrowthSub")}
              </p>
            </div>

            <div className="flex-1 space-y-4 p-4">
              {/* Proportional multi-chain spectrum */}
              <div className="flex h-2 w-full overflow-hidden rounded-xs border border-border bg-muted">
                {ecosystemBreakdown
                  .filter((e) => e.projects + e.developers > 0)
                  .map((e) => (
                    <div
                      key={e.slug}
                      style={{
                        width: `${Math.max(((e.projects + e.developers) / maxEcoMetric) * 100, 6)}%`,
                        background: e.color,
                      }}
                      title={`${e.name}: ${e.projects} / ${e.developers}`}
                    />
                  ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="pb-2 font-medium">{t("projects.filterEcosystem")}</th>
                      <th className="pb-2 text-right font-medium">{t("dashboard.colDevs")}</th>
                      <th className="pb-2 text-right font-medium">{t("dashboard.colProjects")}</th>
                      <th className="pb-2 text-right font-medium">{t("dashboard.commitsLabel")}</th>
                      <th className="pb-2 text-right font-medium">{t("dashboard.colGrants")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 font-mono">
                    {ecosystemBreakdown.map((e) => {
                      const isSelected = selectedEco === e.slug;
                      return (
                        <tr
                          key={e.slug}
                          onClick={() => handleSelectEco(isSelected ? "all" : e.slug)}
                          className={cn(
                            "cursor-pointer transition-colors hover:bg-accent/50",
                            isSelected && "bg-brand/8",
                          )}
                        >
                          <td className="py-2.5 pr-2 font-sans">
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2 shrink-0 rounded-xs"
                                style={{ background: e.color }}
                              />
                              <span className="font-medium text-foreground">{e.name}</span>
                              {!e.active && (
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  [{t("dashboard.expandingTag")}]
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-foreground">
                            {e.developers}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-foreground">
                            {e.projects}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                            {formatLocaleNumber(e.commits, locale)}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-brand">
                            {e.openGrants}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface/50 px-4 py-2 font-mono text-[11px] text-muted-foreground">
              <span>{t("dashboard.clickEcoHint")}</span>
              {selectedEco !== "all" && (
                <button
                  type="button"
                  onClick={() => handleSelectEco("all")}
                  className="cursor-pointer text-brand hover:underline"
                >
                  {t("common.reset")}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 03 // DEVELOPER & PROJECT INSIGHTS (ASYMMETRIC TECHNICAL MATRICES)    */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <SectionIndexHeader
          code="02 // INTELLIGENCE"
          title={t("dashboard.insightsSectionTitle")}
          subtitle={t("dashboard.insightsSectionDesc")}
        />

        {/* Row 1: Recently Active Devs (4) | Recently Joined Devs (4) | Trending Technologies (4) */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* A. Recently Active Developers */}
          <div className="surface-card flex flex-col rounded-md border border-border lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Activity className="size-3.5 text-brand" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.recentDevsTitle")}
                </h3>
              </div>
              <Link href="/developers" className="font-mono text-[11px] text-brand hover:underline">
                {t("common.viewAll")} →
              </Link>
            </div>
            {recentlyActiveDevs.length === 0 ? (
              <div className="p-4">
                <EmptyState title={t("dashboard.noRecentDevs")} className="py-8" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentlyActiveDevs.map((dev) => (
                  <li key={dev.username}>
                    <Link
                      href={`/developers/${dev.username}`}
                      className="group flex flex-col gap-2 px-4 py-2.5 transition-colors hover:bg-accent/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar name={dev.name} src={dev.avatarUrl} className="size-7 text-[10px]" />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-foreground group-hover:text-brand">
                              {dev.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              @{dev.username}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-0.5">
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {formatTimeAgo(dev.lastActiveAt, locale)}
                          </span>
                          {dev.source === "demo" && <DemoBadge />}
                        </div>
                      </div>
                      <LanguageSpectrumBar languages={dev.languages} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* B. Recently Joined Developers */}
          <div className="surface-card flex flex-col rounded-md border border-border lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <UserPlus className="size-3.5 text-violet" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.recentlyJoinedDevsTitle")}
                </h3>
              </div>
              <Link href="/developers" className="font-mono text-[11px] text-brand hover:underline">
                {t("common.viewAll")} →
              </Link>
            </div>
            {recentlyJoinedDevs.length === 0 ? (
              <div className="p-4">
                <EmptyState title={t("dashboard.noRecentDevs")} className="py-8" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentlyJoinedDevs.map(({ dev, meta }) => (
                  <li key={dev.username}>
                    <Link
                      href={`/developers/${dev.username}`}
                      className="group flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-accent/40"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar name={dev.name} src={dev.avatarUrl} className="size-7 text-[10px]" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-medium text-foreground group-hover:text-brand">
                              {dev.name}
                            </span>
                            {dev.source === "demo" && <DemoBadge />}
                          </div>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            {dev.ecosystems.join(" · ") || `@${dev.username}`}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[11px]">
                        <span className="block text-foreground">
                          {meta.iso ? formatLocaleDate(meta.iso, locale) : "—"}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          {meta.isExactJoin
                            ? t("dashboard.joinedTag")
                            : t("dashboard.firstIndexedTag")}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* C. Trending Technologies (Frequency Telemetry Bars) */}
          <div className="surface-card flex flex-col rounded-md border border-border lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Layers className="size-3.5 text-brand" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.trendingTechTitle")}
                </h3>
              </div>
              <span className="font-mono text-[10px] uppercase text-muted-foreground">
                {t("dashboard.stackSignalsTag")}
              </span>
            </div>
            {trendingTechnologies.length === 0 ? (
              <div className="p-4">
                <EmptyState title={t("common.noResults")} className="py-8" />
              </div>
            ) : (
              <ul className="divide-y divide-border/70">
                {trendingTechnologies.map((tech, idx) => (
                  <li key={tech.label}>
                    <Link
                      href={`/developers?q=${encodeURIComponent(tech.label)}`}
                      className="group block px-4 py-2.5 transition-colors hover:bg-accent/40"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="font-medium text-foreground group-hover:text-brand">
                            {tech.label}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                          {tech.developers}D · {tech.projects}P
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                        <div
                          className="h-full bg-brand transition-all"
                          style={{ width: `${Math.max((tech.total / maxTechTotal) * 100, 8)}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Row 2: Most Active Projects (5) | Recently Updated Projects (4) | Popular Ecosystems (3) */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* D. Most Active Projects (Dense Terminal Table) */}
          <div className="surface-card flex flex-col rounded-md border border-border lg:col-span-5">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-3.5 text-success" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.mostActiveProjectsTitle")}
                </h3>
              </div>
              <Link href="/projects" className="font-mono text-[11px] text-brand hover:underline">
                {t("common.viewAll")} →
              </Link>
            </div>
            {mostActiveProjects.length === 0 ? (
              <div className="p-4">
                <EmptyState title={t("dashboard.noTrendingProjects")} className="py-8" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-surface/50 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 font-medium">{t("nav.projects")}</th>
                      <th className="px-2 py-2 text-right font-medium">★</th>
                      <th className="px-2 py-2 text-right font-medium">
                        {t("dashboard.commitsLabel")}
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        {t("dashboard.momentumCol")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {mostActiveProjects.map(({ project: p, commits, delta }) => (
                      <tr key={p.slug} className="group transition-colors hover:bg-accent/40">
                        <td className="px-4 py-2.5">
                          <Link href={`/projects/${p.slug}`} className="flex items-center gap-2.5">
                            <ProjectLogo name={p.name} className="size-6 text-[10px]" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[13px] font-medium text-foreground group-hover:text-brand">
                                  {p.name}
                                </span>
                                {p.source === "demo" && <DemoBadge />}
                              </div>
                              <p className="truncate font-mono text-[10px] text-muted-foreground">
                                {p.ecosystem.toUpperCase()} · {p.category}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Star className="size-3" /> {formatLocaleNumber(p.stars, locale)}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums text-foreground">
                          {formatLocaleNumber(commits, locale)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {p.activity.length >= 2 && (
                              <Sparkline
                                values={p.activity.map((a) => a.commits)}
                                color={delta !== null && delta < 0 ? "var(--warning)" : "var(--brand)"}
                                width={50}
                                height={18}
                              />
                            )}
                            {delta !== null ? (
                              <Badge
                                variant={delta >= 0 ? "success" : "warning"}
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {delta >= 0 ? "+" : ""}
                                {delta.toFixed(0)}%
                              </Badge>
                            ) : (
                              <span className="font-mono text-[11px] text-muted-foreground">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* E. Recently Updated Projects */}
          <div className="surface-card flex flex-col rounded-md border border-border lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Clock className="size-3.5 text-brand" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.recentlyUpdatedProjectsTitle")}
                </h3>
              </div>
              <Link href="/projects" className="font-mono text-[11px] text-brand hover:underline">
                {t("common.viewAll")} →
              </Link>
            </div>
            {recentlyUpdatedProjects.length === 0 ? (
              <div className="p-4">
                <EmptyState title={t("dashboard.noTrendingProjects")} className="py-8" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentlyUpdatedProjects.map(({ project: p, latestAt, latestUpdate }) => (
                  <li key={p.slug}>
                    <Link
                      href={`/projects/${p.slug}`}
                      className="group block px-4 py-2.5 transition-colors hover:bg-accent/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-foreground group-hover:text-brand">
                            {p.name}
                          </span>
                          <Badge variant="outline" className="text-[10px] uppercase">
                            {p.status}
                          </Badge>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {latestAt ? formatLocaleDate(latestAt, locale) : "—"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {latestUpdate ? latestUpdate.title : p.description}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* F. Popular Ecosystems */}
          <div className="surface-card flex flex-col rounded-md border border-border lg:col-span-3">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Globe2 className="size-3.5 text-violet" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.popularEcosystemsTitle")}
                </h3>
              </div>
            </div>
            <ul className="divide-y divide-border">
              {[...ecosystemBreakdown]
                .sort((a, b) => b.projects + b.developers - (a.projects + a.developers))
                .map((eco) => (
                  <li key={eco.slug} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2 rounded-xs"
                          style={{ background: eco.color }}
                        />
                        <span className="text-[13px] font-medium text-foreground">
                          {eco.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        ★ {formatLocaleNumber(eco.stars, locale)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px]">
                      <Link
                        href={`/developers?ecosystem=${eco.slug}`}
                        className="text-muted-foreground hover:text-brand"
                      >
                        {t("dashboard.devsCount", { n: eco.developers })}
                      </Link>
                      <span className="text-border">·</span>
                      <Link
                        href={`/projects?ecosystem=${eco.slug}`}
                        className="text-muted-foreground hover:text-brand"
                      >
                        {t("dashboard.projectsCount", { n: eco.projects })}
                      </Link>
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 04 // NETWORK INTELLIGENCE PREVIEW                                    */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <SectionIndexHeader
          code="03 // TOPOLOGY"
          title={t("dashboard.networkPreviewTitle")}
          subtitle={t("dashboard.networkPreviewDesc")}
          action={
            <Button asChild variant="brand" size="sm">
              <Link href="/graph">
                <Network /> {t("dashboard.openFullGraph")} <ArrowUpRight />
              </Link>
            </Button>
          }
        />

        <div className="tech-corners surface-card overflow-hidden rounded-md border border-border">
          <div className="grid lg:grid-cols-[1fr_280px]">
            {/* Interactive Vector Topology Canvas */}
            <div className="bg-grid-fine relative min-h-[250px] border-b border-border p-3 lg:border-b-0 lg:border-r">
              {topologyPreview.nodes.length === 0 ? (
                <EmptyState
                  title={t("graph.emptyTitle")}
                  description={t("graph.emptyDescription")}
                  className="border-none py-12"
                />
              ) : (
                <svg
                  viewBox={`0 0 ${topologyPreview.W} ${topologyPreview.H}`}
                  className="h-60 w-full select-none"
                  role="img"
                  aria-label={t("dashboard.networkPreviewTitle")}
                >
                  {/* Column Coordinate Headers */}
                  <text
                    x={96}
                    y={16}
                    textAnchor="middle"
                    fill="var(--muted-foreground)"
                    fontSize={9}
                    fontFamily="var(--font-mono)"
                  >
                    {t("nav.developers").toUpperCase()}
                  </text>
                  <text
                    x={topologyPreview.providerCount > 0 ? 336 : 430}
                    y={16}
                    textAnchor="middle"
                    fill="var(--muted-foreground)"
                    fontSize={9}
                    fontFamily="var(--font-mono)"
                  >
                    {t("nav.projects").toUpperCase()}
                  </text>
                  {topologyPreview.providerCount > 0 && (
                    <text
                      x={548}
                      y={16}
                      textAnchor="middle"
                      fill="var(--muted-foreground)"
                      fontSize={9}
                      fontFamily="var(--font-mono)"
                    >
                      {t("dashboard.providersAxisLabel")}
                    </text>
                  )}

                  {/* Edges */}
                  {topologyPreview.edges.map((edge) => {
                    const active =
                      hoveredNodeId === edge.from.id || hoveredNodeId === edge.to.id;
                    const midX = (edge.from.x + edge.to.x) / 2;
                    return (
                      <path
                        key={edge.id}
                        d={`M ${edge.from.x} ${edge.from.y} C ${midX} ${edge.from.y}, ${midX} ${edge.to.y}, ${edge.to.x} ${edge.to.y}`}
                        fill="none"
                        stroke={
                          active
                            ? edge.kind === "funding"
                              ? "var(--success)"
                              : "var(--brand)"
                            : "var(--edge)"
                        }
                        strokeWidth={active ? 1.6 : 1}
                        strokeDasharray={edge.kind === "funding" ? "3 3" : undefined}
                      />
                    );
                  })}

                  {/* Nodes */}
                  {topologyPreview.nodes.map((node) => {
                    const isHovered = hoveredNodeId === node.id;
                    const fill =
                      node.kind === "developer"
                        ? "var(--brand)"
                        : node.kind === "project"
                          ? "var(--violet)"
                          : "var(--success)";
                    return (
                      <a key={node.id} href={node.href}>
                        <g
                          onMouseEnter={() => setHoveredNodeId(node.id)}
                          onMouseLeave={() => setHoveredNodeId(null)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={node.x - 56}
                            y={node.y - 11}
                            width={112}
                            height={22}
                            rx={3}
                            fill="var(--card)"
                            stroke={isHovered ? fill : "var(--border)"}
                            strokeWidth={isHovered ? 1.5 : 1}
                          />
                          <circle cx={node.x - 46} cy={node.y} r={3} fill={fill} />
                          <text
                            x={node.x - 38}
                            y={node.y + 3.5}
                            fill="var(--foreground)"
                            fontSize={10}
                            fontFamily="var(--font-mono)"
                          >
                            {node.label.length > 13 ? `${node.label.slice(0, 12)}…` : node.label}
                          </text>
                        </g>
                      </a>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Right Telemetry & Node Readout */}
            <div className="flex flex-col justify-between bg-surface/40 p-4">
              <div className="space-y-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {t("dashboard.topologySummaryLabel")}
                </p>
                <dl className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div className="rounded-sm border border-border bg-card p-2.5">
                    <dt className="text-[10px] text-muted-foreground">{t("dashboard.colDevs")}</dt>
                    <dd className="mt-0.5 text-base font-semibold tabular-nums text-foreground">
                      {graph.developers.length}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-border bg-card p-2.5">
                    <dt className="text-[10px] text-muted-foreground">{t("dashboard.colProjects")}</dt>
                    <dd className="mt-0.5 text-base font-semibold tabular-nums text-foreground">
                      {graph.projects.length}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-border bg-card p-2.5">
                    <dt className="text-[10px] text-muted-foreground">{t("dashboard.contribEdges")}</dt>
                    <dd className="mt-0.5 text-base font-semibold tabular-nums text-brand">
                      {graph.links.length}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-border bg-card p-2.5">
                    <dt className="text-[10px] text-muted-foreground">{t("dashboard.peerCollabs")}</dt>
                    <dd className="mt-0.5 text-base font-semibold tabular-nums text-violet">
                      {graph.collaborations.length}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-sm border border-border bg-card p-2.5 font-mono text-[11px]">
                  {hoveredNode ? (
                    <>
                      <p className="font-semibold text-foreground">{hoveredNode.label}</p>
                      <p className="mt-0.5 text-muted-foreground">{hoveredNode.sublabel}</p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">{t("dashboard.hoverNodeHint")}</p>
                  )}
                </div>
              </div>

              <Button asChild className="mt-4 w-full" size="sm">
                <Link href="/graph">
                  <Network /> {t("dashboard.openFullGraph")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 05 // FUNDING OVERVIEW                                                */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <SectionIndexHeader
          code="04 // CAPITAL"
          title={t("dashboard.fundingOverviewTitle")}
          subtitle={t("dashboard.fundingOverviewDesc")}
          action={
            <div className="flex items-center gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link href="/funding/applications">{t("nav.myApplications")}</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/funding">
                  {t("nav.fundingExplorer")} <ArrowUpRight />
                </Link>
              </Button>
            </div>
          }
        />

        <div className="surface-card overflow-hidden rounded-md border border-border">
          {/* Top 4-Counter Strip */}
          <div className="grid grid-cols-2 divide-x divide-y divide-border border-b border-border bg-surface/50 font-mono sm:grid-cols-4 sm:divide-y-0">
            <div className="px-4 py-3">
              <span className="block text-[10px] uppercase text-muted-foreground">
                {t("dashboard.openFunding")}
              </span>
              <span className="mt-0.5 block text-lg font-semibold tabular-nums text-foreground">
                {openOpportunities.length}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[10px] uppercase text-muted-foreground">
                {t("dashboard.upcomingDeadlinesCount")}
              </span>
              <span className="mt-0.5 block text-lg font-semibold tabular-nums text-warning">
                {urgentDeadlinesCount}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[10px] uppercase text-muted-foreground">
                {t("dashboard.activeApplicationsLabel")}
              </span>
              <span className="mt-0.5 block text-lg font-semibold tabular-nums text-brand">
                {activeApplicationsCount}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[10px] uppercase text-muted-foreground">
                {t("nav.supportedProjects")}
              </span>
              <span className="mt-0.5 block text-lg font-semibold tabular-nums text-success">
                {ecoFundingRecords.length}
              </span>
            </div>
          </div>

          {/* 3-Column Hairline Split: Upcoming Deadlines | Recently Added Grants | By Ecosystem */}
          <div className="grid divide-y divide-border lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {/* Col 1: Upcoming Deadlines */}
            <div className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.upcomingDeadlinesTitle")}
                </h3>
                <Calendar className="size-3.5 text-warning" />
              </div>
              {upcomingDeadlines.length === 0 ? (
                <p className="py-6 text-center font-mono text-xs text-muted-foreground">
                  {t("dashboard.noUpcomingDeadlines")}
                </p>
              ) : (
                <ul className="space-y-2">
                  {upcomingDeadlines.map((o) => {
                    const daysLeft = Math.max(
                      0,
                      Math.ceil((new Date(o.deadline!).getTime() - serverNow) / DAY_MS),
                    );
                    return (
                      <li key={o.id}>
                        <Link
                          href={`/funding/${o.slug}`}
                          className="group block rounded-sm border border-border bg-background/60 p-2.5 transition-colors hover:border-brand/40 hover:bg-accent/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="line-clamp-1 text-xs font-medium text-foreground group-hover:text-brand">
                              {o.title}
                            </span>
                            <Badge
                              variant={daysLeft <= 14 ? "warning" : "outline"}
                              className="shrink-0 text-[10px]"
                            >
                              {daysLeft}d
                            </Badge>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between font-mono text-[11px]">
                            <span className="text-success">
                              {formatFundingRange(o.minAmount, o.maxAmount, o.currency, locale, t)}
                            </span>
                            <span className="text-muted-foreground">
                              {formatLocaleDate(o.deadline!, locale)}
                            </span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Col 2: Recently Added Grants */}
            <div className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.recentlyAddedGrantsTitle")}
                </h3>
                <Coins className="size-3.5 text-brand" />
              </div>
              {recentlyAddedGrants.length === 0 ? (
                <p className="py-6 text-center font-mono text-xs text-muted-foreground">
                  {t("dashboard.noFundingOpportunities")}
                </p>
              ) : (
                <ul className="space-y-2">
                  {recentlyAddedGrants.map((o) => (
                    <li key={o.id}>
                      <Link
                        href={`/funding/${o.slug}`}
                        className="group block rounded-sm border border-border bg-background/60 p-2.5 transition-colors hover:border-brand/40 hover:bg-accent/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-xs font-medium text-foreground group-hover:text-brand">
                            {o.title}
                          </span>
                          {o.source === "demo" && <DemoBadge />}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1 truncate">
                            {o.providerVerified && <ShieldCheck className="size-3 text-brand" />}
                            {o.providerName}
                          </span>
                          <span className="uppercase">{t(`funding.types.${o.fundingType}`)}</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Col 3: Funding Opportunities by Ecosystem */}
            <div className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                  {t("dashboard.fundingByEcosystemTitle")}
                </h3>
                <Globe2 className="size-3.5 text-violet" />
              </div>
              {fundingByEcosystem.length === 0 ? (
                <p className="py-6 text-center font-mono text-xs text-muted-foreground">
                  {t("dashboard.noFundingOpportunities")}
                </p>
              ) : (
                <ul className="space-y-3">
                  {fundingByEcosystem.map((item) => (
                    <li key={item.slug}>
                      <Link
                        href={`/funding?ecosystem=${item.slug}`}
                        className="group block space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-medium text-foreground group-hover:text-brand">
                            <span
                              className="size-2 rounded-xs"
                              style={{ background: item.color }}
                            />
                            {item.name}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                            {item.openCount} {t("funding.oppStatus.open").toLowerCase()} /{" "}
                            {item.totalCount}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.max((item.totalCount / maxFundingEco) * 100, 10)}%`,
                              background: item.color,
                            }}
                          />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
