"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, X } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";
import type { NotificationCategory, NotificationItem } from "@/app/api/notifications/route";

const GUEST_READ_STORAGE_KEY = "buildergraph_notifications_read";

function readGuestReadKeys(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(GUEST_READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeGuestReadKeys(keys: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_READ_STORAGE_KEY, JSON.stringify(Array.from(keys)));
  } catch {
    // Ignore storage quota errors
  }
}

type CategoryFilter = "all" | NotificationCategory;

export function NotificationCenter({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  void compact;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [loading, setLoading] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: NotificationItem[]; source?: string };
      const guestRead = readGuestReadKeys();
      const loaded = (data.items ?? []).map((item) => ({
        ...item,
        isRead: item.isRead || guestRead.has(item.eventKey),
      }));
      setItems(loaded);
    } catch {
      // Ignore network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => items.filter((item) => !item.isRead).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => item.category === filter);
  }, [items, filter]);

  async function markRead(eventKeys: string[]) {
    if (eventKeys.length === 0) return;
    const keySet = new Set(eventKeys);
    setItems((prev) =>
      prev.map((item) => (keySet.has(item.eventKey) ? { ...item, isRead: true } : item))
    );

    const guestRead = readGuestReadKeys();
    for (const k of eventKeys) guestRead.add(k);
    writeGuestReadKeys(guestRead);

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventKeys, isRead: true }),
      });
    } catch {
      // Ignore
    }
  }

  async function handleMarkAllRead() {
    const unreadKeys = items.filter((i) => !i.isRead).map((i) => i.eventKey);
    await markRead(unreadKeys);
  }

  const categories: { id: CategoryFilter; label: string }[] = [
    { id: "all", label: t("notifications.filters.all") },
    { id: "project", label: t("notifications.filters.projects") },
    { id: "developer", label: t("notifications.filters.developers") },
    { id: "funding", label: t("notifications.filters.funding") },
    { id: "hackathon", label: t("notifications.filters.hackathons") },
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t("notifications.title")}
        className="relative flex h-9 w-9 items-center justify-center border border-border bg-surface text-text-secondary transition-colors hover:border-border-hover hover:text-text-primary cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center bg-accent px-1 font-mono text-[10px] font-bold text-black">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 p-4 sm:p-6">
          <div className="w-full max-w-md border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-accent" />
                <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-text-primary">
                  {t("notifications.title")}
                </h2>
                {unreadCount > 0 && (
                  <span className="border border-accent/40 bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] text-accent">
                    {unreadCount} {t("notifications.unread")}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-accent hover:underline cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>{t("notifications.markAllRead")}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-border px-4 py-2.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilter(cat.id)}
                  className={cn(
                    "border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer",
                    filter === cat.id
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border bg-surface-elevated text-text-secondary hover:text-text-primary"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="max-h-96 divide-y divide-border overflow-y-auto">
              {loading && items.length === 0 ? (
                <div className="p-6 text-center font-mono text-xs text-text-muted">
                  {t("common.loading")}
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="p-6 text-center font-mono text-xs text-text-muted">
                  {t("notifications.empty")}
                </div>
              ) : (
                filteredItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      void markRead([item.eventKey]);
                      setOpen(false);
                    }}
                    className={cn(
                      "block px-4 py-3 transition-colors hover:bg-surface-elevated",
                      !item.isRead && "bg-accent/5"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-text-muted">
                            {item.category}
                          </span>
                          <span className="truncate font-mono text-xs font-medium text-text-primary">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-text-secondary">
                          {item.subtitle}
                        </p>
                      </div>
                      {!item.isRead && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                      )}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
