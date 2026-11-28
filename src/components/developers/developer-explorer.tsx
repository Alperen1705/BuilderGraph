"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ExternalLink,
  GitFork,
  LayoutGrid,
  List,
  Loader2,
  Network as NetworkIcon,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { DeveloperCard, GithubMark } from "@/components/developers/developer-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { LanguageSpectrumBar } from "@/components/shared/sparkline";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { usernameSchema } from "@/lib/github/schema";
import { buildGraphModel } from "@/lib/graph";
import { formatTimeAgo } from "@/lib/i18n";
import { developerSkillNames, SKILL_OPTIONS } from "@/lib/matching";
import type { Developer, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

const LazyNetworkGraph = dynamic(
  () => import("@/components/graph/network-graph").then((m) => m.NetworkGraph),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[520px] w-full rounded-md" />,
  },
);

const PAGE_SIZE = 9;
const DAY = 86_400_000;

type Sort = "recent" | "name" | "followers" | "projects";
type ViewMode = "grid" | "list" | "network";

interface Filters {
  q: string;
  ecosystem: string;
  language: string;
  skill: string;
  category: string;
  activity: string;
  location: string;
  sort: Sort;
}

const DEFAULTS: Filters = {
  q: "",
  ecosystem: "",
  language: "",
  skill: "",
  category: "",
  activity: "",
  location: "",
  sort: "recent",
};

export function GithubLookup() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<Developer | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = usernameSchema.safeParse(value.trim());
    if (!parsed.success) {
      setError(t("auth.invalidUsername"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/github/${encodeURIComponent(parsed.data)}`);
      const payload = (await res.json().catch(() => null)) as
        | (Developer & { error?: undefined })
        | { error?: string }
        | null;
      setLoading(false);
      if (!res.ok || !payload || "error" in payload) {
        if (res.status === 404) {
          setError(t("developers.githubNotFound"));
        } else if (res.status === 429) {
          setError(payload && "error" in payload && payload.error ? payload.error : t("developers.githubRateLimited"));
        } else {
          setError(
            payload && "error" in payload && payload.error
              ? payload.error
              : t("developers.githubLoadError"),
          );
        }
        return;
      }
      setPreview(payload as Developer);
    } catch {
      setLoading(false);
      setError(t("developers.githubLoadError"));
    }
  }

  return (
    <>
      <form id="github-lookup" onSubmit={submit} className="w-full max-w-md" noValidate>
        <Label htmlFor="gh-user">{t("developers.lookupLabel")}</Label>
        <div className="mt-1.5 flex gap-2">
          <div className="relative flex-1">
            <GithubMark className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="gh-user"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t("developers.lookupPlaceholder")}
              className="pl-9 font-mono text-xs"
              autoComplete="off"
              disabled={loading}
              aria-invalid={!!error}
              aria-describedby={error ? "gh-user-error" : undefined}
            />
          </div>
          <Button type="submit" variant="secondary" disabled={loading}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {loading ? t("common.loading") : t("developers.lookupButton")}
          </Button>
        </div>
        {error && (
          <p id="gh-user-error" role="alert" className="mt-1.5 text-xs text-danger">
            {error}
          </p>
        )}
      </form>

      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        title={preview ? `${preview.name} (@${preview.username})` : ""}
        description={t("developers.unclaimedGithubNote")}
        className="max-w-2xl"
      >
        {preview && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-border bg-surface p-3.5">
              <div className="flex items-center gap-3">
                <Avatar name={preview.name} src={preview.avatarUrl} className="size-12" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{preview.name}</span>
                    <Badge variant="brand">{t("common.liveGithub")}</Badge>
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    @{preview.username} · {preview.followers} followers · {preview.publicRepos} repos
                  </p>
                  {preview.bio && (
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">{preview.bio}</p>
                  )}
                </div>
              </div>
              {preview.githubUrl && (
                <Button asChild variant="outline" size="sm">
                  <a href={preview.githubUrl} target="_blank" rel="noopener noreferrer">
                    <GithubMark className="size-3.5" /> GitHub <ExternalLink className="size-3" />
                  </a>
                </Button>
              )}
            </div>

            {preview.languages.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("developers.languagesTitle")}
                </p>
                <LanguageSpectrumBar languages={preview.languages} />
              </div>
            )}

            {preview.inferredSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {preview.inferredSkills.map((sk) => (
                  <Badge key={sk.name} variant="brand" title={sk.evidence}>
                    {sk.name}
                  </Badge>
                ))}
              </div>
            )}

            {preview.repositories.length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("developers.reposTitle")}
                </p>
                <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-sm border border-border">
                  {preview.repositories.slice(0, 6).map((repo) => (
                    <li
                      key={repo.fullName}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono font-medium text-foreground hover:text-brand"
                        >
                          {repo.fullName} <ExternalLink className="size-3" />
                        </a>
                        {repo.description && (
                          <p className="line-clamp-1 text-[11px] text-muted-foreground">
                            {repo.description}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5 font-mono text-[11px] text-muted-foreground">
                        {repo.language && <span>{repo.language}</span>}
                        <span className="inline-flex items-center gap-0.5">
                          <Star className="size-3 text-warning" /> {repo.stars}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <GitFork className="size-3" /> {repo.forks}
                        </span>
                        {repo.pushedAt && <span>{formatTimeAgo(repo.pushedAt, locale)}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="secondary" size="sm" onClick={() => setPreview(null)}>
                {t("common.close")}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const handle = preview.username;
                  setPreview(null);
                  router.push(`/developers/${handle}`);
                }}
              >
                {t("developers.openFullProfile")} <ArrowUpRight />
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export function DeveloperExplorer({
  developers,
  projects,
  initialQuery = "",
  initialEcosystem = "",
  initialSkill = "",
  initialLanguage = "",
}: {
  developers: Developer[];
  projects: Project[];
  initialQuery?: string;
  initialEcosystem?: string;
  initialSkill?: string;
  initialLanguage?: string;
}) {
  const { t, locale } = useI18n();
  const [f, setF] = useState<Filters>({
    ...DEFAULTS,
    q: initialQuery,
    ecosystem: initialEcosystem,
    skill: initialSkill,
    language: initialLanguage,
  });
  const [view, setView] = useState<ViewMode>("grid");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setPage(1);
  };

  const projectMeta = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.slug, { name: p.name, category: p.category }])),
    [projects],
  );
  const projectNames = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.slug, p.name])),
    [projects],
  );

  const languages = useMemo(
    () =>
      [
        ...new Set([
          "Rust",
          "TypeScript",
          "Solidity",
          "Go",
          "Python",
          "Move",
          ...developers.flatMap((d) => d.languages.map((l) => l.name)),
        ]),
      ].sort(),
    [developers],
  );
  const categories = useMemo(
    () =>
      [
        ...new Set([
          "DeFi",
          "Infrastructure",
          "Wallet",
          "Security",
          "Payments",
          "Governance",
          ...projects.map((p) => p.category),
        ]),
      ].sort(),
    [projects],
  );

  const results = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const maxAge = f.activity ? Number(f.activity) * DAY : Infinity;
    const out = developers.filter((d) => {
      if (q) {
        const hay = [d.username, d.name, d.bio, ...developerSkillNames(d)].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (f.ecosystem && !d.ecosystems.includes(f.ecosystem)) return false;
      if (
        f.language &&
        !d.languages.some((l) => l.name === f.language) &&
        !developerSkillNames(d).some((s) => s.toLowerCase() === f.language.toLowerCase())
      ) {
        return false;
      }
      if (
        f.skill &&
        !developerSkillNames(d).some((s) => s.toLowerCase() === f.skill.toLowerCase())
      ) {
        return false;
      }
      if (
        f.category &&
        !d.contributions.some(
          (c) => c.projectSlug && projectMeta[c.projectSlug]?.category === f.category,
        )
      ) {
        return false;
      }
      if (f.activity && (!d.lastActiveAt || now - new Date(d.lastActiveAt).getTime() > maxAge)) {
        return false;
      }
      if (
        f.location &&
        !(d.location ?? "").toLowerCase().includes(f.location.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
    const sorters: Record<Sort, (a: Developer, b: Developer) => number> = {
      recent: (a, b) => (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? ""),
      name: (a, b) => a.name.localeCompare(b.name),
      followers: (a, b) => b.followers - a.followers,
      projects: (a, b) => b.contributions.length - a.contributions.length,
    };
    return out.sort(sorters[f.sort]);
  }, [developers, f, projectMeta, now]);

  const networkSubgraph = useMemo(
    () => buildGraphModel(results, projects),
    [results, projects],
  );

  const pageSize = view === "list" ? 14 : PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = results.slice((safePage - 1) * pageSize, safePage * pageSize);
  const dirty = JSON.stringify({ ...f, sort: "" }) !== JSON.stringify({ ...DEFAULTS, sort: "" });

  return (
    <div className="space-y-5">
      {/* Search, View Switcher & Multi-Filter Control Deck */}
      <div className="surface-card space-y-3.5 rounded-md border border-border p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={f.q}
              onChange={(e) => set("q", e.target.value)}
              placeholder={t("developers.searchPlaceholder")}
              className="pl-9"
              aria-label={t("developers.searchPlaceholder")}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <Select
                value={f.sort}
                onChange={(e) => set("sort", e.target.value as Sort)}
                aria-label={t("projects.sortBy")}
              >
                <option value="recent">{t("developers.sortRecent")}</option>
                <option value="followers">{t("developers.sortFollowers")}</option>
                <option value="projects">{t("developers.sortProjects")}</option>
                <option value="name">{t("developers.sortName")}</option>
              </Select>
            </div>

            {/* Grid / List / Network Visual Mode Switcher */}
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs"
            >
              {(
                [
                  ["grid", LayoutGrid, t("developers.viewGrid")],
                  ["list", List, t("developers.viewList")],
                  ["network", NetworkIcon, t("developers.viewNetwork")],
                ] as const
              ).map(([mode, Icon, label]) => {
                const active = view === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setView(mode);
                      setPage(1);
                    }}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors",
                      active
                        ? "bg-accent text-brand"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <FilterSelect
            label={t("developers.filterEcosystem")}
            value={f.ecosystem}
            onChange={(v) => set("ecosystem", v)}
            anyLabel={t("common.any")}
            options={ECOSYSTEMS.map((e) => [e.slug, e.name])}
          />
          <FilterSelect
            label={t("developers.filterLanguage")}
            value={f.language}
            onChange={(v) => set("language", v)}
            anyLabel={t("common.any")}
            options={languages.map((l) => [l, l])}
          />
          <FilterSelect
            label={t("developers.filterSkill")}
            value={f.skill}
            onChange={(v) => set("skill", v)}
            anyLabel={t("common.any")}
            options={SKILL_OPTIONS.map((s) => [s, s])}
          />
          <FilterSelect
            label={t("developers.filterCategory")}
            value={f.category}
            onChange={(v) => set("category", v)}
            anyLabel={t("common.any")}
            options={categories.map((c) => [c, c])}
          />
          <FilterSelect
            label={t("developers.filterActivity")}
            value={f.activity}
            onChange={(v) => set("activity", v)}
            anyLabel={t("common.any")}
            options={[
              ["7", t("developers.activity7")],
              ["30", t("developers.activity30")],
              ["90", t("developers.activity90")],
            ]}
          />
          <div className="space-y-1.5">
            <Label htmlFor="loc">{t("developers.filterLocation")}</Label>
            <Input
              id="loc"
              value={f.location}
              onChange={(e) => set("location", e.target.value)}
              placeholder={t("developers.locationPlaceholder")}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <SlidersHorizontal className="size-3 text-brand" />
            {t("common.showingCount", {
              shown: view === "network" ? results.length : paged.length,
              total: results.length,
            })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge variant="brand">Skill</Badge> {t("developers.legendInferred")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge variant="outline" className="border-dashed">
              Skill
            </Badge>{" "}
            {t("developers.legendDeclared")}
          </span>
          {dirty && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => {
                setF(DEFAULTS);
                setPage(1);
              }}
            >
              <X /> {t("common.clearFilters")}
            </Button>
          )}
        </div>
      </div>

      {/* Results View */}
      {results.length === 0 ? (
        <EmptyState
          title={t("developers.emptyTitle")}
          description={t("developers.emptyDescription")}
          action={
            dirty ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setF(DEFAULTS);
                  setPage(1);
                }}
              >
                {t("common.resetFilters")}
              </Button>
            ) : undefined
          }
        />
      ) : view === "network" ? (
        <LazyNetworkGraph model={networkSubgraph} />
      ) : view === "list" ? (
        <div className="surface-card overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-border bg-surface/80 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">{t("developers.colDeveloper")}</th>
                <th className="px-4 py-3 font-medium">{t("developers.colLanguages")}</th>
                <th className="px-4 py-3 font-medium">{t("developers.colSkills")}</th>
                <th className="px-4 py-3 font-medium">{t("developers.colProjects")}</th>
                <th className="px-4 py-3 font-medium">{t("developers.colActivity")}</th>
                <th className="px-4 py-3 text-right font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paged.map((d) => {
                const projs = d.contributions
                  .filter((c) => c.projectSlug)
                  .map((c) => ({
                    slug: c.projectSlug!,
                    name: projectNames[c.projectSlug!] ?? c.projectSlug!,
                  }));
                return (
                  <tr key={d.username} className="group transition-colors hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <Link href={`/developers/${d.username}`} className="flex items-center gap-2.5">
                        <Avatar name={d.name} src={d.avatarUrl} className="size-8 text-xs" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-foreground group-hover:text-brand">
                              {d.name}
                            </span>
                            {d.source === "demo" && <DemoBadge />}
                          </div>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            @{d.username}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="w-52 px-4 py-3">
                      <LanguageSpectrumBar languages={d.languages} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {d.inferredSkills.slice(0, 3).map((s) => (
                          <Badge key={s.name} variant="brand">
                            {s.name}
                          </Badge>
                        ))}
                        {d.inferredSkills.length === 0 &&
                          d.declaredSkills.slice(0, 2).map((s) => (
                            <Badge key={s} variant="outline" className="border-dashed">
                              {s}
                            </Badge>
                          ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {projs.slice(0, 2).map((p) => (
                          <Link
                            key={p.slug}
                            href={`/projects/${p.slug}`}
                            className="rounded border border-violet/30 bg-violet/10 px-2 py-0.5 text-[11px] font-medium text-violet hover:underline"
                          >
                            {p.name}
                          </Link>
                        ))}
                        {d.ecosystems.slice(0, 1).map((e) => (
                          <EcosystemBadge key={e} slug={e} />
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {formatTimeAgo(d.lastActiveAt, locale)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/developers/${d.username}`}
                        className="inline-flex items-center gap-1 font-medium text-foreground group-hover:text-brand"
                      >
                        {t("common.profile")} <ArrowUpRight className="size-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {paged.map((d) => (
            <DeveloperCard key={d.username} developer={d} projectNames={projectNames} />
          ))}
        </div>
      )}

      {view !== "network" && totalPages > 1 && (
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
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  anyLabel,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: (readonly [string, string])[] | string[][];
  anyLabel: string;
}) {
  const id = `f-${label.replace(/\s/g, "-").toLowerCase()}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{anyLabel}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
    </div>
  );
}
