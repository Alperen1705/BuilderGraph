"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  isLocallyWatched,
  toggleLocalWatchlistItem,
  type WatchTargetType,
} from "@/lib/watchlist";
import { cn } from "@/lib/utils";

interface WatchButtonProps {
  entityType: WatchTargetType;
  entitySlug: string;
  label: string;
  subtitle?: string;
  href: string;
  className?: string;
  compact?: boolean;
}

export function WatchButton({
  entityType,
  entitySlug,
  label,
  subtitle,
  href,
  className,
  compact = false,
}: WatchButtonProps) {
  const { t } = useI18n();
  const [watched, setWatched] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWatched(isLocallyWatched(entityType, entitySlug));
  }, [entityType, entitySlug]);

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);

    const { watched: next } = toggleLocalWatchlistItem({
      targetType: entityType,
      targetId: entitySlug,
      title: label,
      subtitle,
      href,
    });
    setWatched(next);

    try {
      if (next) {
        await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetType: entityType,
            targetId: entitySlug,
            title: label,
            subtitle,
            href,
          }),
        });
      } else {
        await fetch(
          `/api/watchlist?targetType=${encodeURIComponent(entityType)}&targetId=${encodeURIComponent(entitySlug)}`,
          { method: "DELETE" }
        );
      }
    } catch {
      // Guest / offline fallback already persisted in localStorage
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      aria-pressed={watched}
      className={cn(
        "inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer",
        watched
          ? "border-accent bg-accent/15 text-accent hover:bg-accent/25"
          : "border-border bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary",
        compact && "px-2 py-1 text-[10px]",
        className
      )}
    >
      <Bookmark className={cn("h-3.5 w-3.5", watched && "fill-current")} />
      <span>{watched ? t("watchlist.watching") : t("watchlist.watch")}</span>
    </button>
  );
}
