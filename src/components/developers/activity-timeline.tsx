"use client";

import { useMemo, useState } from "react";
import { Clock, ExternalLink, GitCommitHorizontal, GitPullRequest } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { formatLocaleDate } from "@/lib/i18n";
import type { Contribution, DataSource } from "@/lib/types";

type RangeOption = "7d" | "30d" | "90d" | "all";
const DAY_MS = 86_400_000;

export function ActivityTimeline({
  contributions,
  source,
  syncedAt,
}: {
  contributions: Contribution[];
  source: DataSource;
  syncedAt?: string | null;
}) {
  const { t, locale } = useI18n();
  const [nowMs] = useState(() => Date.now());
  const [range, setRange] = useState<RangeOption>("all");
  const [repoFilter, setRepoFilter] = useState("");

  const repos = useMemo(
    () => [...new Set(contributions.map((c) => c.repo))].sort(),
    [contributions],
  );

  const filtered = useMemo(() => {
    const cutoff =
      range === "7d"
        ? nowMs - 7 * DAY_MS
        : range === "30d"
          ? nowMs - 30 * DAY_MS
          : range === "90d"
            ? nowMs - 90 * DAY_MS
            : 0;

    return [...contributions]
      .filter((c) => {
        if (repoFilter && c.repo !== repoFilter) return false;
        if (cutoff > 0 && new Date(c.lastAt).getTime() < cutoff) return false;
        return true;
      })
      .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }, [contributions, range, repoFilter, nowMs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <DataSourceBadge
            source={source === "demo" ? "demo" : "github"}
            syncedAt={syncedAt}
          />
          <Select
            value={range}
            onChange={(e) => setRange(e.target.value as RangeOption)}
            className="h-8 w-32 text-xs"
            aria-label={t("dashboard.filterRange")}
          >
            <option value="all">{t("dashboard.rangeAll")}</option>
            <option value="7d">{t("dashboard.range7d")}</option>
            <option value="30d">{t("dashboard.range30d")}</option>
            <option value="90d">{t("dashboard.range90d")}</option>
          </Select>
          <Select
            value={repoFilter}
            onChange={(e) => setRepoFilter(e.target.value)}
            className="h-8 w-44 text-xs"
            aria-label={t("developers.colRepo")}
          >
            <option value="">{t("common.all")}</option>
            {repos.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">
          {t("developers.noContributions")}
        </p>
      ) : (
        <ol className="relative space-y-3 border-l border-border pl-4">
          {filtered.map((c) => (
            <li key={`${c.repo}-${c.lastAt}`} className="relative">
              <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border border-brand bg-background" />
              <div className="flex flex-wrap items-start justify-between gap-2 rounded-sm border border-border bg-background/60 p-3 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={c.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono font-medium text-foreground hover:text-brand"
                    >
                      {c.repo} <ExternalLink className="size-3" />
                    </a>
                    <Badge variant="outline">{c.role}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <GitCommitHorizontal className="size-3 text-brand" /> {c.commits}{" "}
                      {t("developers.colCommits")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitPullRequest className="size-3 text-violet" /> {c.pullRequests}{" "}
                      {t("developers.colPrs")}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                  <Clock className="size-3" /> {formatLocaleDate(c.lastAt, locale)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
