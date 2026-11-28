"use client";

export type WatchTargetType = "project" | "developer" | "ecosystem" | "hackathon" | "funding";

export interface WatchlistItem {
  id: string;
  targetType: WatchTargetType;
  targetId: string;
  title: string;
  subtitle?: string;
  href: string;
  createdAt: string;
}

export const WATCHLIST_STORAGE_KEY = "buildergraph_watchlist";

export function readLocalWatchlist(): WatchlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WatchlistItem[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalWatchlist(items: WatchlistItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function isLocallyWatched(targetType: WatchTargetType, targetId: string): boolean {
  return readLocalWatchlist().some(
    (x) => x.targetType === targetType && x.targetId === targetId,
  );
}

export function toggleLocalWatchlistItem(
  item: Omit<WatchlistItem, "id" | "createdAt">,
): { watched: boolean; items: WatchlistItem[] } {
  const cur = readLocalWatchlist();
  const exists = cur.some(
    (x) => x.targetType === item.targetType && x.targetId === item.targetId,
  );
  const next = exists
    ? cur.filter((x) => !(x.targetType === item.targetType && x.targetId === item.targetId))
    : [
        {
          ...item,
          id: `wl-${item.targetType}-${item.targetId}`,
          createdAt: new Date().toISOString(),
        },
        ...cur,
      ];
  writeLocalWatchlist(next);
  return { watched: !exists, items: next };
}
