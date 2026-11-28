"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Flame, Search, Sparkles, X } from "lucide-react";
import { ProjectCard, ProjectLogo } from "@/components/projects/project-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { Sparkline } from "@/components/shared/sparkline";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { PROJECT_CATEGORIES } from "@/lib/matching";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

type Sort = "activity" | "stars" | "contributors" | "name";
const PAGE_SIZE = 9;

const recentCommits = (p: Project) => p.activity.slice(-3).reduce((s, a) => s + a.commits, 0);

export function ProjectExplorer({
  projects,
  initialQuery = "",
  initialEcosystem = "",
  initialCategory = "",
  initialTechnology = "",
}: {
  projects: Project[];
  initialQuery?: string;
  initialEcosystem?: string;
  initialCategory?: string;
  initialTechnology?: string;
}) {
  const { t } = useI18n();
  const [q, setQ] = useState(initialQuery);
  const [ecosystem, setEcosystem] = useState(initialEcosystem);
  const [category, setCategory] = useState(initialCategory);
  const [technology, setTechnology] = useState(initialTechnology);
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<Sort>("activity");
  const [page, setPage] = useState(1);

  const categories = useMemo(
    () => [...new Set([...PROJECT_CATEGORIES, ...projects.map((p) => p.category)])].sort(),
    [projects],
  );

  const technologies = useMemo(
    () =>
      [
        ...new Set([
          "Rust",
          "Anchor",
          "TypeScript",
          "React",
          "Next.js",
          "Go",
          "Python",
          ...projects.flatMap((p) => p.technologies),
        ]),
      ].sort(),
    [projects],
  );

  const featuredMomentum = useMemo(
    () => [...projects].sort((a, b) => recentCommits(b) - recentCommits(a)).slice(0, 3),
    [projects],
  );

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = projects.filter((p) => {
      if (
        needle &&
        ![p.name, p.description, p.category, ...p.technologies]
          .join(" ")
          .toLowerCase()
          .includes(needle)
      ) {
        return false;
      }
      if (ecosystem && p.ecosystem !== ecosystem) return false;
      if (category && p.category !== category) return false;
      if (
        technology &&
        !p.technologies.some((tech) => tech.toLowerCase() === technology.toLowerCase())
      ) {
        return false;
      }
      if (status && p.status !== status) return false;
      return true;
    });
    const sorters: Record<Sort, (a: Project, b: Project) => number> = {
      activity: (a, b) => recentCommits(b) - recentCommits(a),
      stars: (a, b) => b.stars - a.stars,
      contributors: (a, b) => b.contributors.length - a.contributors.length,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return out.sort(sorters[sort]);
  }, [projects, q, ecosystem, category, technology, status, sort]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const dirty = Boolean(q || ecosystem || category || technology || status);

  const reset = () => {
    setQ("");
    setEcosystem("");
    setCategory("");
    setTechnology("");
    setStatus("");
    setPage(1);
  };
  const wrap =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <div className="space-y-5">
      {/* Featured & High-Momentum Strip when unfiltered */}
      {!dirty && featuredMomentum.length > 0 && (
        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-violet">
            <Flame className="size-3.5" /> {t("projects.featuredStrip")}
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {featuredMomentum.map((p) => (
              <Link
                key={`feat-${p.slug}`}
                href={`/projects/${p.slug}`}
                className="surface-card group flex items-center justify-between gap-3 rounded-md border border-border p-3.5 transition-colors hover:border-violet/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProjectLogo name={p.name} className="size-9 text-xs" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-foreground group-hover:text-violet">
                        {p.name}
                      </span>
                      {p.source === "demo" && <DemoBadge />}
                    </div>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                      {p.category} · {p.contributors.length} devs
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Sparkline
                    values={p.activity.map((a) => a.commits)}
                    color="var(--violet)"
                    width={54}
                    height={20}
                  />
                  <ArrowUpRight className="size-3.5 text-muted-foreground group-hover:text-violet" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Category Quick Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => wrap(setCategory)("")}
          className={cn(
            "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
            category === ""
              ? "border-violet/45 bg-violet/15 text-violet"
              : "border-border bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {t("common.all")}
        </button>
        {PROJECT_CATEGORIES.map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => wrap(setCategory)(active ? "" : c)}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-violet/45 bg-violet/15 text-violet"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* Filter Control Bar */}
      <div className="surface-card space-y-3 rounded-md border border-border p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => wrap(setQ)(e.target.value)}
            placeholder={t("projects.searchPlaceholder")}
            className="pl-9"
            aria-label={t("projects.searchPlaceholder")}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="p-eco">{t("projects.filterEcosystem")}</Label>
            <Select
              id="p-eco"
              value={ecosystem}
              onChange={(e) => wrap(setEcosystem)(e.target.value)}
            >
              <option value="">{t("common.any")}</option>
              {ECOSYSTEMS.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-cat">{t("projects.filterCategory")}</Label>
            <Select id="p-cat" value={category} onChange={(e) => wrap(setCategory)(e.target.value)}>
              <option value="">{t("common.any")}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-tech">{t("projects.filterTechnology")}</Label>
            <Select
              id="p-tech"
              value={technology}
              onChange={(e) => wrap(setTechnology)(e.target.value)}
            >
              <option value="">{t("common.any")}</option>
              {technologies.map((tech) => (
                <option key={tech} value={tech}>
                  {tech}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-status">{t("projects.filterStatus")}</Label>
            <Select id="p-status" value={status} onChange={(e) => wrap(setStatus)(e.target.value)}>
              <option value="">{t("common.any")}</option>
              <option value="active">{t("projects.status.active")}</option>
              <option value="building">{t("projects.status.building")}</option>
              <option value="maintenance">{t("projects.status.maintenance")}</option>
              <option value="archived">{t("projects.status.archived")}</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-sort">{t("projects.sortBy")}</Label>
            <Select id="p-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="activity">{t("projects.sortActivity")}</option>
              <option value="stars">{t("projects.sortStars")}</option>
              <option value="contributors">{t("projects.sortContributors")}</option>
              <option value="name">{t("projects.sortName")}</option>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Sparkles className="size-3 text-violet" />
            {t("common.showingCount", { shown: paged.length, total: results.length })}
          </span>
          {technology && <Badge variant="brand">{technology}</Badge>}
          {dirty && (
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={reset}>
              <X /> {t("common.clearFilters")}
            </Button>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title={t("projects.emptyTitle")}
          description={t("projects.emptyDescription")}
          action={
            dirty ? (
              <Button type="button" variant="secondary" onClick={reset}>
                {t("common.resetFilters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paged.map((p) => (
              <ProjectCard key={p.slug} project={p} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span className="font-mono">
                {t("common.pageOf", { page: safePage, total: totalPages })}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t("common.previous")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {t("common.next")}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
