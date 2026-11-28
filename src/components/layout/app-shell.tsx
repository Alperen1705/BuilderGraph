"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Award,
  Bookmark,
  Coins,
  FileText,
  FolderGit2,
  Landmark,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Target,
  Users,
  X,
} from "lucide-react";
import { CommandSearchTrigger } from "@/components/layout/command-palette";
import { NotificationCenter } from "@/components/layout/notification-center";
import { LanguageSwitcher, useI18n } from "@/components/providers/i18n-provider";
import { ConnectWalletButton } from "@/components/providers/solana-wallet-provider";
import { ThemeSwitcher } from "@/components/providers/theme-provider";
import { Logo } from "@/components/shared/logo";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AccountRole } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface SidebarUser {
  signedIn: boolean;
  displayName: string;
  username?: string;
  avatarUrl?: string | null;
  role?: AccountRole;
  isFundingProvider?: boolean;
}

interface NavItem {
  href: string;
  key: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const SIDEBAR_STORAGE_KEY = "bg_sidebar_collapsed";

function NavGroup({
  title,
  items,
  collapsed,
  onNavigate,
}: {
  title: string;
  items: NavItem[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { t } = useI18n();

  return (
    <div className="space-y-1">
      {!collapsed && (
        <p className="px-2.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
          {title}
        </p>
      )}
      <nav className="flex flex-col gap-0.5" aria-label={title}>
        {items.map(({ href, key, icon: Icon, exact }) => {
          const active = exact
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
          const label = t(key);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              title={collapsed ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center rounded-md text-[13px] transition-colors",
                collapsed ? "mx-auto size-9 justify-center" : "gap-2.5 px-2.5 py-2",
                active
                  ? "bg-accent font-medium text-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              {active && (
                <span
                  aria-hidden
                  className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 bg-brand"
                />
              )}
              <Icon
                className={cn(
                  "size-4 shrink-0 transition-colors",
                  active ? "text-brand" : "text-muted-foreground group-hover:text-foreground",
                )}
              />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function SidebarNav({
  user,
  collapsed,
  onNavigate,
}: {
  user: SidebarUser;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useI18n();

  const coreItems: NavItem[] = [
    { href: "/dashboard", key: "nav.overview", icon: LayoutDashboard, exact: true },
    { href: "/ecosystems", key: "nav.ecosystems", icon: Landmark, exact: true },
    { href: "/developers", key: "nav.developers", icon: Users },
    { href: "/projects", key: "nav.projects", icon: FolderGit2 },
    { href: "/hackathons", key: "nav.hackathons", icon: Award },
    { href: "/teams", key: "nav.teams", icon: Target, exact: true },
    { href: "/graph", key: "nav.networkGraph", icon: Network, exact: true },
    { href: "/matching", key: "nav.matching", icon: Target, exact: true },
    { href: "/watchlist", key: "nav.watchlist", icon: Bookmark, exact: true },
  ];

  const fundingItems: NavItem[] = [
    { href: "/funding", key: "nav.fundingSection", icon: Coins, exact: true },
    {
      href: "/funding/applications",
      key: "nav.myApplications",
      icon: FileText,
    },
  ];
  if (user.isFundingProvider) {
    fundingItems.push({
      href: "/funding/dashboard",
      key: "nav.fundingDashboard",
      icon: Landmark,
    });
  }
  fundingItems.push({
    href: "/funding/supported",
    key: "nav.supportedProjects",
    icon: Award,
    exact: true,
  });

  const accountItems: NavItem[] = user.signedIn
    ? [{ href: "/settings", key: "nav.settings", icon: Settings, exact: true }]
    : [];

  return (
    <div className="space-y-5">
      <NavGroup
        title={t("nav.platform")}
        items={coreItems}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
      <NavGroup
        title={t("nav.fundingSection")}
        items={fundingItems}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
      {accountItems.length > 0 && (
        <NavGroup
          title={t("nav.accountSection")}
          items={accountItems}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}

function UserBlock({
  user,
  collapsed,
  onNavigate,
}: {
  user: SidebarUser;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useI18n();

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-border pt-3">
        <ConnectWalletButton compact />
        <NotificationCenter compact />
        <ThemeSwitcher iconOnly />
        <LanguageSwitcher compact className="flex-col p-0.5" />
        {user.signedIn ? (
          <>
            <Link
              href={user.username ? `/developers/${user.username}` : "/settings"}
              title={user.displayName}
              onClick={onNavigate}
            >
              <Avatar name={user.displayName} src={user.avatarUrl} className="size-8 text-xs" />
            </Link>
            <form action="/auth/signout" method="post">
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                title={t("nav.signOut")}
                aria-label={t("nav.signOut")}
              >
                <LogOut />
              </Button>
            </form>
          </>
        ) : (
          <Button asChild size="icon" variant="ghost" title={t("nav.optionalSignIn")}>
            <Link href="/login">
              <LogIn />
            </Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 border-t border-border pt-3">
      <ConnectWalletButton fullWidth />
      <NotificationCenter />
      <div className="flex items-center justify-between px-1">
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {t("common.theme")}
        </span>
        <ThemeSwitcher />
      </div>
      <div className="flex items-center justify-between px-1">
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {t("common.language")}
        </span>
        <LanguageSwitcher compact />
      </div>

      {user.signedIn ? (
        <div className="space-y-2">
          <Link
            href={user.username ? `/developers/${user.username}` : "/settings"}
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-md border border-transparent px-2 py-1.5 transition-colors hover:border-border hover:bg-accent"
          >
            <Avatar name={user.displayName} src={user.avatarUrl} className="size-8 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">{user.displayName}</p>
              {user.role && (
                <Badge variant="outline" className="mt-0.5 px-1.5 py-0 text-[10px]">
                  {t(`nav.roles.${user.role}`)}
                </Badge>
              )}
            </div>
          </Link>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost" size="sm" className="w-full justify-start">
              <LogOut /> {t("nav.signOut")}
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2 px-1 text-xs">
          <Link
            href="/"
            onClick={onNavigate}
            className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            ← {t("nav.backToSite")}
          </Link>
          <Link
            href="/login"
            onClick={onNavigate}
            className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-brand"
          >
            <LogIn className="size-3" /> {t("nav.optionalSignIn")}
          </Link>
        </div>
      )}
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SidebarUser;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "1") setCollapsed(true);
    } catch {
      // Ignore storage error
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((cur) => {
      const next = !cur;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore
      }
      return next;
    });
  }

  return (
    <div
      className={cn(
        "min-h-dvh transition-[grid-template-columns] duration-200 lg:grid",
        collapsed ? "lg:grid-cols-[68px_1fr]" : "lg:grid-cols-[248px_1fr]",
      )}
    >
      <aside className="sticky top-0 hidden h-dvh flex-col justify-between overflow-y-auto border-r border-border bg-surface p-3 lg:flex">
        <div className="space-y-4">
          <div
            className={cn(
              "flex items-center pt-0.5",
              collapsed ? "flex-col gap-2" : "justify-between px-1",
            )}
          >
            <Logo
              className="text-sm"
              href={user.signedIn ? "/dashboard" : "/"}
              collapsed={collapsed}
            />
            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
              aria-label={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>
          </div>

          <CommandSearchTrigger collapsed={collapsed} />

          <SidebarNav user={user} collapsed={collapsed} />
        </div>
        <UserBlock user={user} collapsed={collapsed} />
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur lg:hidden">
        <Logo className="text-sm" href="/dashboard" />
        <div className="flex items-center gap-1.5">
          <CommandSearchTrigger collapsed />
          <ConnectWalletButton compact />
          <ThemeSwitcher iconOnly />
          <LanguageSwitcher compact />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </header>

      {open && (
        <div className="animate-enter fixed inset-x-0 top-12 z-20 max-h-[calc(100dvh-3rem)] space-y-4 overflow-y-auto border-b border-border bg-surface p-3 shadow-2xl lg:hidden">
          <CommandSearchTrigger />
          <SidebarNav user={user} collapsed={false} onNavigate={() => setOpen(false)} />
          <UserBlock user={user} collapsed={false} onNavigate={() => setOpen(false)} />
        </div>
      )}

      <main className="min-w-0 bg-grid bg-intel-radial px-4 py-6 sm:px-7 sm:py-7">
        <div className="animate-enter mx-auto w-full max-w-[1240px] space-y-6">{children}</div>
      </main>
    </div>
  );
}
