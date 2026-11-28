"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { formatLocaleNumber, formatTimeAgo } from "@/lib/i18n";
import type { Repository } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RepositoryTabs({ repositories }: { repositories: Repository[] }) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<"all" | "owner" | "contributor">("all");

  const owned = repositories.filter((r) => r.relation === "owner");
  const contributed = repositories.filter((r) => r.relation === "contributor");
  const list = tab === "owner" ? owned : tab === "contributor" ? contributed : repositories;

  if (repositories.length === 0) {
    return <EmptyState title={t("developers.noRepos")} className="py-8" />;
  }

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
        {(
          [
            ["all", t("developers.filterAllRepos", { n: repositories.length })],
            ["owner", t("developers.filterOwnedRepos", { n: owned.length })],
            ["contributor", t("developers.filterContributedRepos", { n: contributed.length })],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-md px-2.5 py-1 font-medium transition-colors",
              tab === key
                ? "bg-accent text-brand"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="divide-y divide-border/60">
        {list.map((r) => (
          <li
            key={`${r.relation}-${r.fullName}`}
            className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-mono text-[13px] font-medium text-foreground hover:text-brand hover:underline"
                >
                  {r.fullName}
                </a>
                <Badge variant={r.relation === "owner" ? "brand" : "violet"}>
                  {r.relation === "owner"
                    ? t("developers.ownerBadge")
                    : t("developers.contributorBadge")}
                </Badge>
                {r.isFork && <Badge variant="outline">{t("developers.forkBadge")}</Badge>}
              </div>
              {r.description && (
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {r.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
              {r.language && <span className="text-foreground/85">{r.language}</span>}
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="size-3" />
                {formatLocaleNumber(r.stars, locale)}
              </span>
              <span>{formatTimeAgo(r.pushedAt, locale)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
