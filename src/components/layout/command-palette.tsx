"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  Award,
  Coins,
  FileText,
  FolderGit2,
  Globe,
  LayoutDashboard,
  Moon,
  Network,
  Search,
  Settings,
  Sun,
  Target,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useSolanaWallet } from "@/components/providers/solana-wallet-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { DemoBadge } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatLocaleAmount } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface SearchDeveloper {
  username: string;
  name: string;
  avatarUrl: string | null;
  ecosystems: string[];
  skills: string[];
  isDemo: boolean;
}

interface SearchProject {
  slug: string;
  name: string;
  category: string;
  ecosystem: string;
  isDemo: boolean;
}

interface SearchOpportunity {
  slug: string;
  title: string;
  providerName: string;
  fundingType: string;
  currency: string;
  maxAmount: number | null;
  isDemo: boolean;
}

interface SearchHackathon {
  slug: string;
  name: string;
  ecosystem: string;
  organizer: string;
  status: string;
  isDemo: boolean;
}

interface SearchEcosystem {
  slug: string;
  name: string;
  short: string;
  description: string;
}

interface SearchIndex {
  developers: SearchDeveloper[];
  projects: SearchProject[];
  opportunities: SearchOpportunity[];
  hackathons?: SearchHackathon[];
  ecosystems?: SearchEcosystem[];
}

interface PaletteItem {
  id: string;
  group: "nav" | "developers" | "projects" | "funding" | "hackathons" | "ecosystems";
  title: string;
  subtitle?: string;
  badge?: string;
  isDemo?: boolean;
  avatarName?: string;
  avatarUrl?: string | null;
  icon?: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteContextValue {
  open: boolean;
  openPalette: () => void;
  closePalette: () => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue>({
  open: false,
  openPalette: () => {},
  closePalette: () => {},
});

export function useCommandPalette() {
  return useContext(CommandPaletteContext);
}

export function CommandSearchTrigger({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  const { openPalette } = useCommandPalette();
  const { t } = useI18n();

  return (
    <button
      type="button"
      onClick={openPalette}
      title={`${t("nav.quickSearch")} (Ctrl+K)`}
      aria-label={t("nav.quickSearch")}
      className={cn(
        "group flex items-center gap-2 rounded-lg border border-border bg-card-elevated/80 text-xs text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
        collapsed ? "size-9 justify-center p-0" : "h-9 w-full justify-between px-2.5",
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Search className="size-3.5 shrink-0 text-muted-foreground group-hover:text-brand" />
        {!collapsed && <span className="truncate">{t("nav.quickSearch")}</span>}
      </span>
      {!collapsed && (
        <kbd className="rounded border border-border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          ⌘K
        </kbd>
      )}
    </button>
  );
}

export function CommandPaletteProvider({ children }: { children: React.ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { publicKey, openWalletModal } = useSolanaWallet();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery("");
    setActiveIndex(0);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
  }, []);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((cur) => {
          if (!cur) {
            setQuery("");
            setActiveIndex(0);
          }
          return !cur;
        });
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Fetch search index lazily when opened
  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => inputRef.current?.focus());
    let cancelled = false;
    fetch("/api/search")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SearchIndex | null) => {
        if (!cancelled && data) setIndex(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const navActions: PaletteItem[] = [
      {
        id: "nav-overview",
        group: "nav",
        title: t("nav.overview"),
        subtitle: "/dashboard",
        icon: LayoutDashboard,
        onSelect: () => go("/dashboard"),
      },
      {
        id: "nav-devs",
        group: "nav",
        title: t("nav.developers"),
        subtitle: "/developers",
        icon: Users,
        onSelect: () => go("/developers"),
      },
      {
        id: "nav-projects",
        group: "nav",
        title: t("nav.projects"),
        subtitle: "/projects",
        icon: FolderGit2,
        onSelect: () => go("/projects"),
      },
      {
        id: "nav-ecosystems",
        group: "nav",
        title: t("nav.ecosystems"),
        subtitle: "/ecosystems",
        icon: Globe,
        onSelect: () => go("/ecosystems"),
      },
      {
        id: "nav-hackathons",
        group: "nav",
        title: t("nav.hackathons"),
        subtitle: "/hackathons",
        icon: Award,
        onSelect: () => go("/hackathons"),
      },
      {
        id: "nav-teams",
        group: "nav",
        title: t("nav.teams"),
        subtitle: "/teams",
        icon: Users,
        onSelect: () => go("/teams"),
      },
      {
        id: "nav-graph",
        group: "nav",
        title: t("nav.networkGraph"),
        subtitle: "/graph",
        icon: Network,
        onSelect: () => go("/graph"),
      },
      {
        id: "nav-funding",
        group: "nav",
        title: t("nav.fundingExplorer"),
        subtitle: "/funding",
        icon: Coins,
        onSelect: () => go("/funding"),
      },
      {
        id: "nav-supported",
        group: "nav",
        title: t("nav.supportedProjects"),
        subtitle: "/funding/supported",
        icon: Award,
        onSelect: () => go("/funding/supported"),
      },
      {
        id: "nav-matching",
        group: "nav",
        title: t("nav.matching"),
        subtitle: "/matching",
        icon: Target,
        onSelect: () => go("/matching"),
      },
      {
        id: "nav-apps",
        group: "nav",
        title: t("nav.myApplications"),
        subtitle: "/funding/applications",
        icon: FileText,
        onSelect: () => go("/funding/applications"),
      },
      {
        id: "nav-settings",
        group: "nav",
        title: t("nav.settings"),
        subtitle: "/settings",
        icon: Settings,
        onSelect: () => go("/settings"),
      },
      {
        id: "action-wallet",
        group: "nav",
        title: publicKey ? t("wallet.identityTitle") : t("wallet.connectButton"),
        subtitle: publicKey ? `${publicKey.slice(0, 4)}…${publicKey.slice(-4)}` : "Phantom / Solflare",
        icon: Wallet,
        onSelect: () => {
          setOpen(false);
          openWalletModal();
        },
      },
      {
        id: "action-theme",
        group: "nav",
        title: theme === "dark" ? t("palette.switchToLight") : t("palette.switchToDark"),
        icon: theme === "dark" ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          setOpen(false);
        },
      },
      {
        id: "action-lang",
        group: "nav",
        title: locale === "en" ? t("palette.switchToTr") : t("palette.switchToEn"),
        icon: Globe,
        onSelect: () => {
          setLocale(locale === "en" ? "tr" : "en");
          setOpen(false);
        },
      },
    ];

    const filteredNav = q
      ? navActions.filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            (n.subtitle ?? "").toLowerCase().includes(q),
        )
      : navActions.slice(0, 6);

    const devItems: PaletteItem[] = (index?.developers ?? [])
      .filter((d) =>
        q
          ? [d.name, d.username, ...d.skills, ...d.ecosystems]
              .join(" ")
              .toLowerCase()
              .includes(q)
          : true,
      )
      .slice(0, q ? 6 : 3)
      .map((d) => ({
        id: `dev-${d.username}`,
        group: "developers",
        title: d.name,
        subtitle: `@${d.username}`,
        badge: d.skills[0],
        isDemo: d.isDemo,
        avatarName: d.name,
        avatarUrl: d.avatarUrl,
        onSelect: () => go(`/developers/${d.username}`),
      }));

    const projItems: PaletteItem[] = (index?.projects ?? [])
      .filter((p) =>
        q ? [p.name, p.slug, p.category, p.ecosystem].join(" ").toLowerCase().includes(q) : true,
      )
      .slice(0, q ? 6 : 3)
      .map((p) => ({
        id: `proj-${p.slug}`,
        group: "projects",
        title: p.name,
        subtitle: p.ecosystem.toUpperCase(),
        badge: p.category,
        isDemo: p.isDemo,
        avatarName: p.name,
        onSelect: () => go(`/projects/${p.slug}`),
      }));

    const oppItems: PaletteItem[] = (index?.opportunities ?? [])
      .filter((o) =>
        q
          ? [o.title, o.providerName, o.fundingType].join(" ").toLowerCase().includes(q)
          : true,
      )
      .slice(0, q ? 6 : 3)
      .map((o) => ({
        id: `opp-${o.slug}`,
        group: "funding",
        title: o.title,
        subtitle: o.providerName,
        badge:
          o.maxAmount !== null
            ? `${formatLocaleAmount(o.maxAmount, locale)} ${o.currency}`
            : undefined,
        isDemo: o.isDemo,
        icon: Coins,
        onSelect: () => go(`/funding/${o.slug}`),
      }));

    const hackathonItems: PaletteItem[] = (index?.hackathons ?? [])
      .filter((h) =>
        q
          ? [h.name, h.ecosystem, h.organizer, h.status].join(" ").toLowerCase().includes(q)
          : true,
      )
      .slice(0, q ? 5 : 2)
      .map((h) => ({
        id: `hack-${h.slug}`,
        group: "hackathons",
        title: h.name,
        subtitle: `${h.ecosystem} · ${h.organizer}`,
        badge: h.status,
        isDemo: h.isDemo,
        icon: Award,
        onSelect: () => go(`/hackathons/${h.slug}`),
      }));

    const ecosystemItems: PaletteItem[] = (index?.ecosystems ?? [])
      .filter((e) =>
        q
          ? [e.name, e.short, e.description].join(" ").toLowerCase().includes(q)
          : true,
      )
      .slice(0, q ? 5 : 2)
      .map((e) => ({
        id: `eco-${e.slug}`,
        group: "ecosystems",
        title: e.name,
        subtitle: e.description,
        badge: e.short,
        icon: Globe,
        onSelect: () => go(`/ecosystems?eco=${e.slug}`),
      }));

    return [
      ...filteredNav,
      ...devItems,
      ...projItems,
      ...oppItems,
      ...hackathonItems,
      ...ecosystemItems,
    ];
  }, [query, index, locale, theme, publicKey, openWalletModal, go, setLocale, toggleTheme, t]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter" && items[clampedIndex]) {
      e.preventDefault();
      items[clampedIndex]!.onSelect();
    }
  }

  const groups: { key: PaletteItem["group"]; label: string }[] = [
    { key: "nav", label: t("palette.groupNavigation") },
    { key: "developers", label: t("palette.groupDevelopers") },
    { key: "projects", label: t("palette.groupProjects") },
    { key: "funding", label: t("palette.groupFunding") },
    { key: "hackathons", label: t("nav.hackathons") },
    { key: "ecosystems", label: t("nav.ecosystems") },
  ];

  return (
    <CommandPaletteContext.Provider value={{ open, openPalette, closePalette }}>
      {children}
      {open && (
        <div
          className="bg-overlay fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12dvh] backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePalette();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.quickSearch")}
            className="animate-modal-in surface-card w-full max-w-xl overflow-hidden rounded-md border border-input shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Search className="size-4 shrink-0 text-brand" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onInputKeyDown}
                placeholder={t("palette.placeholder")}
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={closePalette}
                aria-label={t("common.close")}
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="max-h-[56dvh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  {t("palette.noResults")}
                </p>
              ) : (
                groups.map((g) => {
                  const groupItems = items.filter((i) => i.group === g.key);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={g.key} className="mb-2 last:mb-0">
                      <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {g.label}
                      </p>
                      <ul className="space-y-0.5">
                        {groupItems.map((item) => {
                          const flatIdx = items.indexOf(item);
                          const isSelected = flatIdx === clampedIndex;
                          const Icon = item.icon;
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onMouseEnter={() => setActiveIndex(flatIdx)}
                                onClick={item.onSelect}
                                className={cn(
                                  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                                  isSelected
                                    ? "bg-accent text-foreground"
                                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                )}
                              >
                                {item.avatarName ? (
                                  <Avatar
                                    name={item.avatarName}
                                    src={item.avatarUrl}
                                    rounded={item.group === "projects" ? "md" : "full"}
                                    className="size-6 text-[10px]"
                                  />
                                ) : Icon ? (
                                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-card">
                                    <Icon className="size-3.5 text-brand" />
                                  </span>
                                ) : null}

                                <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                                  {item.title}
                                </span>

                                {item.subtitle && (
                                  <span className="hidden truncate font-mono text-[11px] text-muted-foreground sm:inline">
                                    {item.subtitle}
                                  </span>
                                )}
                                {item.isDemo && <DemoBadge />}
                                {item.badge && (
                                  <Badge variant="outline" className="font-mono text-[10px]">
                                    {item.badge}
                                  </Badge>
                                )}
                                <ArrowRight
                                  className={cn(
                                    "size-3.5 shrink-0 transition-opacity",
                                    isSelected ? "text-brand opacity-100" : "opacity-0",
                                  )}
                                />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-2 font-mono text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span>{t("palette.hintNavigate")}</span>
                <span>{t("palette.hintSelect")}</span>
                <span>{t("palette.hintClose")}</span>
              </div>
              <span className="text-brand/80">BuilderGraph</span>
            </div>
          </div>
        </div>
      )}
    </CommandPaletteContext.Provider>
  );
}
