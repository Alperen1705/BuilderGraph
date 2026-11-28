"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2, Activity, ArrowUpRight, Sparkles } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  readLocalWatchlist,
  toggleLocalWatchlistItem,
  writeLocalWatchlist,
  type WatchTargetType,
  type WatchlistItem,
} from "@/lib/watchlist";
import { cn } from "@/lib/utils";

export interface WatchlistProjectMeta {
  slug: string;
  name: string;
  healthScore: number;
  healthStatus: string;
  stage: string;
}

export interface WatchlistDeveloperMeta {
  username: string;
  displayName: string;
  recentActivity: string;
  commits30d: number;
}

interface WatchlistClientProps {
  projectsMeta: WatchlistProjectMeta[];
  developersMeta: WatchlistDeveloperMeta[];
}

type FilterTab = "all" | WatchTargetType;

export function WatchlistClient({ projectsMeta, developersMeta }: WatchlistClientProps) {
  const { t } = useI18n();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  useEffect(() => {
    const local = readLocalWatchlist();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(local);

    fetch("/api/watchlist")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.items) && data.items.length > 0) {
          const mergedMap = new Map<string, WatchlistItem>();
          for (const item of [...local, ...data.items]) {
            mergedMap.set(`${item.targetType}:${item.targetId}`, item);
          }
          const merged = Array.from(mergedMap.values());
          writeLocalWatchlist(merged);
          setItems(merged);
        }
      })
      .catch(() => {
        // Guest mode uses localStorage
      });
  }, []);

  const projectMap = useMemo(
    () => new Map(projectsMeta.map((p) => [p.slug, p])),
    [projectsMeta]
  );
  const developerMap = useMemo(
    () => new Map(developersMeta.map((d) => [d.username, d])),
    [developersMeta]
  );

  const filteredItems = useMemo(() => {
    if (activeTab === "all") return items;
    return items.filter((item) => item.targetType === activeTab);
  }, [items, activeTab]);

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      all: items.length,
      project: 0,
      developer: 0,
      ecosystem: 0,
      hackathon: 0,
      funding: 0,
    };
    for (const item of items) {
      map[item.targetType] = (map[item.targetType] || 0) + 1;
    }
    return map;
  }, [items]);

  async function handleRemove(item: WatchlistItem) {
    toggleLocalWatchlistItem({
      targetType: item.targetType,
      targetId: item.targetId,
      title: item.title,
      subtitle: item.subtitle,
      href: item.href,
    });
    setItems((prev) =>
      prev.filter(
        (x) => !(x.targetType === item.targetType && x.targetId === item.targetId)
      )
    );
    try {
      await fetch(
        `/api/watchlist?targetType=${encodeURIComponent(item.targetType)}&targetId=${encodeURIComponent(item.targetId)}`,
        { method: "DELETE" }
      );
    } catch {
      // Ignore guest error
    }
  }

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: t("watchlist.tabs.all") },
    { id: "project", label: t("watchlist.tabs.projects") },
    { id: "developer", label: t("watchlist.tabs.developers") },
    { id: "ecosystem", label: t("watchlist.tabs.ecosystems") },
    { id: "hackathon", label: t("watchlist.tabs.hackathons") },
    { id: "funding", label: t("watchlist.tabs.funding") },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer",
              activeTab === tab.id
                ? "border-accent bg-accent/15 text-accent"
                : "border-border bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary"
            )}
          >
            <span>{tab.label}</span>
            <span className="text-[10px] opacity-75">[{counts[tab.id]}]</span>
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="border border-border bg-surface/60 p-8 text-center">
          <Bookmark className="mx-auto mb-3 h-7 w-7 text-text-muted" />
          <p className="font-mono text-sm text-text-primary">{t("watchlist.emptyTitle")}</p>
          <p className="mt-1 text-xs text-text-secondary">{t("watchlist.emptyDesc")}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              href="/projects"
              className="border border-border bg-surface-elevated px-3 py-1.5 font-mono text-xs text-text-primary hover:border-accent"
            >
              {t("nav.projects")}
            </Link>
            <Link
              href="/developers"
              className="border border-border bg-surface-elevated px-3 py-1.5 font-mono text-xs text-text-primary hover:border-accent"
            >
              {t("nav.developers")}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredItems.map((item) => {
            const projMeta =
              item.targetType === "project" ? projectMap.get(item.targetId) : undefined;
            const devMeta =
              item.targetType === "developer" ? developerMap.get(item.targetId) : undefined;

            return (
              <div
                key={`${item.targetType}:${item.targetId}`}
                className="flex flex-col justify-between border border-border bg-surface p-4 transition-colors hover:border-border-hover"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-text-muted">
                        {item.targetType}
                      </span>
                      <Link
                        href={item.href}
                        className="truncate font-mono text-sm font-medium text-text-primary hover:text-accent"
                      >
                        {item.title}
                      </Link>
                    </div>
                    {item.subtitle && (
                      <p className="mt-1 truncate text-xs text-text-secondary">
                        {item.subtitle}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(item)}
                    title={t("watchlist.unwatch")}
                    className="border border-border p-1.5 text-text-muted transition-colors hover:border-red-500/50 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {projMeta && (
                  <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 font-mono text-[11px]">
                    <span className="flex items-center gap-1.5 text-text-secondary">
                      <Activity className="h-3.5 w-3.5 text-accent" />
                      {t("watchlist.healthScore")}:
                    </span>
                    <span className="text-text-primary">
                      {projMeta.healthScore}/100 ({projMeta.healthStatus})
                    </span>
                  </div>
                )}

                {devMeta && (
                  <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 font-mono text-[11px]">
                    <span className="flex items-center gap-1.5 text-text-secondary">
                      <Sparkles className="h-3.5 w-3.5 text-accent" />
                      {t("watchlist.recentActivity")}:
                    </span>
                    <span className="text-text-primary">
                      {devMeta.commits30d} commits
                    </span>
                  </div>
                )}

                <div className="mt-3 flex justify-end">
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-accent hover:underline"
                  >
                    <span>{t("watchlist.openDetail")}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
