import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Coins,
  FolderGit2,
  Network,
  ScanSearch,
  Target,
  Users,
} from "lucide-react";
import { DeveloperCard } from "@/components/developers/developer-card";
import { FundingOpportunityCard } from "@/components/funding/funding-card";
import { HeroNetwork } from "@/components/landing/hero-network";
import { CommandSearchTrigger } from "@/components/layout/command-palette";
import { ProjectCard } from "@/components/projects/project-card";
import { LanguageSwitcher } from "@/components/providers/i18n-provider";
import { ConnectWalletButton } from "@/components/providers/solana-wallet-provider";
import { ThemeSwitcher } from "@/components/providers/theme-provider";
import { Logo } from "@/components/shared/logo";
import { DemoBadge } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { getDevelopers, getFundingOpportunities, getProjects } from "@/lib/data";
import { DEMO_DEVELOPERS, DEMO_PROJECTS } from "@/lib/demo/data";
import { DEMO_FUNDING_OPPORTUNITIES } from "@/lib/demo/funding-demo";
import { buildGraphModel } from "@/lib/graph";
import { getServerI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export default async function LandingPage() {
  const [{ t }, devsRes, projsRes, oppsRes] = await Promise.all([
    getServerI18n(),
    getDevelopers({ includeDemo: true }),
    getProjects({ includeDemo: true }),
    getFundingOpportunities({ includeDemo: true }),
  ]);

  const featuredDevs = (devsRes.developers.length ? devsRes.developers : DEMO_DEVELOPERS).slice(0, 3);
  const featuredProjects = (projsRes.projects.length ? projsRes.projects : DEMO_PROJECTS).slice(0, 3);
  const featuredOpps = (
    oppsRes.opportunities.length ? oppsRes.opportunities : DEMO_FUNDING_OPPORTUNITIES
  ).slice(0, 3);
  const projectNames = Object.fromEntries(
    (projsRes.projects.length ? projsRes.projects : DEMO_PROJECTS).map((p) => [p.slug, p.name]),
  );

  const graphStats = buildGraphModel(
    devsRes.developers.length ? devsRes.developers : DEMO_DEVELOPERS,
    projsRes.projects.length ? projsRes.projects : DEMO_PROJECTS,
  );

  const features = [
    { icon: Users, title: t("landing.f1Title"), body: t("landing.f1Body"), code: "01 // DISCOVERY" },
    { icon: ScanSearch, title: t("landing.f2Title"), body: t("landing.f2Body"), code: "02 // EVIDENCE" },
    { icon: FolderGit2, title: t("landing.f3Title"), body: t("landing.f3Body"), code: "03 // PROTOCOLS" },
    { icon: Network, title: t("landing.f4Title"), body: t("landing.f4Body"), code: "04 // TOPOLOGY" },
    { icon: Target, title: t("landing.f5Title"), body: t("landing.f5Body"), code: "05 // MATCHING" },
    { icon: Coins, title: t("landing.f6Title"), body: t("landing.f6Body"), code: "06 // CAPITAL" },
  ];

  const hasDemoPreview =
    featuredDevs.some((d) => d.source === "demo") ||
    featuredProjects.some((p) => p.source === "demo");

  return (
    <div className="min-h-dvh bg-background">
      {/* Sticky Precision Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <nav
            className="hidden items-center gap-6 text-[13px] text-muted-foreground lg:flex"
            aria-label="Sections"
          >
            <a href="#developers" className="transition-colors hover:text-foreground">
              {t("landing.navDevelopers")}
            </a>
            <a href="#projects" className="transition-colors hover:text-foreground">
              {t("landing.navProjects")}
            </a>
            <a href="#funding" className="transition-colors hover:text-foreground">
              {t("landing.navFunding")}
            </a>
            <a href="#graph" className="transition-colors hover:text-foreground">
              {t("landing.navGraph")}
            </a>
            <a href="#features" className="transition-colors hover:text-foreground">
              {t("landing.navFeatures")}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <CommandSearchTrigger className="hidden w-44 md:flex" />
            <ConnectWalletButton className="hidden sm:inline-flex" />
            <ConnectWalletButton compact className="sm:hidden" />
            <ThemeSwitcher />
            <LanguageSwitcher compact />
            <Button asChild size="sm">
              <Link href="/dashboard">{t("nav.openApp")}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Editorial Hero + Interactive Network Visualization */}
        <section className="relative overflow-hidden border-b border-border bg-grid bg-intel-radial">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                <span className="size-1.5 bg-brand" />
                <span>{t("landing.badge")}</span>
              </div>

              <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
                {t("landing.heroTitle")}
              </h1>

              <p className="max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-[17px]">
                {t("landing.heroSubtitle")}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button asChild size="lg">
                  <Link href="/developers">
                    {t("landing.ctaPrimary")} <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href="/funding">
                    <Coins className="text-brand" /> {t("landing.ctaSecondary")}
                  </Link>
                </Button>
              </div>

              <p className="font-mono text-xs text-muted-foreground">
                {t("landing.heroNodeClickHint")}
              </p>
            </div>

            <HeroNetwork />
          </div>

          {/* Platform Telemetry Bar */}
          <div className="border-t border-border bg-surface/85">
            <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
              <TelemetryCell
                label={t("landing.statDevelopers")}
                value={devsRes.developers.length}
                accent="text-brand"
              />
              <TelemetryCell
                label={t("landing.statProjects")}
                value={projsRes.projects.length}
                accent="text-violet"
              />
              <TelemetryCell
                label={t("landing.statFunding")}
                value={oppsRes.opportunities.length}
                accent="text-success"
              />
              <TelemetryCell
                label={t("landing.statEdges")}
                value={graphStats.links.length}
                accent="text-foreground"
              />
            </div>
          </div>
        </section>

        {/* Featured Developers */}
        <section id="developers" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionIntro
            eyebrow={t("landing.devEyebrow")}
            title={t("landing.devTitle")}
            body={t("landing.devBody")}
            action={hasDemoPreview ? <DemoBadge /> : undefined}
            cta={
              <Button asChild variant="secondary" size="sm">
                <Link href="/developers">
                  {t("landing.devCta")} <ArrowRight />
                </Link>
              </Button>
            }
          />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {featuredDevs.map((d) => (
              <DeveloperCard key={d.username} developer={d} projectNames={projectNames} />
            ))}
          </div>
        </section>

        {/* Trending Projects */}
        <section
          id="projects"
          className="scroll-mt-20 border-y border-border/80 bg-surface/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <SectionIntro
              eyebrow={t("landing.projEyebrow")}
              title={t("landing.projTitle")}
              body={t("landing.projBody")}
              action={hasDemoPreview ? <DemoBadge /> : undefined}
              cta={
                <Button asChild variant="secondary" size="sm">
                  <Link href="/projects">
                    {t("landing.projCta")} <ArrowRight />
                  </Link>
                </Button>
              }
            />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {featuredProjects.map((p) => (
                <ProjectCard key={p.slug} project={p} />
              ))}
            </div>
          </div>
        </section>

        {/* Funding Marketplace Preview */}
        <section id="funding" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionIntro
            eyebrow={t("landing.fundingEyebrow")}
            title={t("landing.fundingTitle")}
            body={t("landing.fundingBody")}
            action={featuredOpps.some((o) => o.source === "demo") ? <DemoBadge /> : undefined}
            cta={
              <Button asChild variant="secondary" size="sm">
                <Link href="/funding">
                  {t("landing.fundingCta")} <ArrowRight />
                </Link>
              </Button>
            }
          />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {featuredOpps.map((o) => (
              <FundingOpportunityCard key={o.id} opportunity={o} />
            ))}
          </div>
        </section>

        {/* Ecosystem Network Preview Banner */}
        <section id="graph" className="scroll-mt-20 border-y border-border/80 bg-surface/60">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="space-y-4">
              <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
                {t("landing.networkPreviewEyebrow")}
              </p>
              <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
                {t("landing.networkPreviewTitle")}
              </h2>
              <p className="text-[15px] leading-6 text-muted-foreground">
                {t("landing.networkPreviewBody")}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button asChild>
                  <Link href="/graph">
                    {t("landing.graphCta")} <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/matching">
                    <BarChart3 /> {t("landing.matchCta")}
                  </Link>
                </Button>
              </div>
            </div>

            <div className="tech-corners surface-card rounded-md border border-border p-5">
              <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                <span>GRAPH // MULTI-HOP CO-CONTRIBUTOR MATRIX</span>
                <span className="text-brand">{graphStats.links.length} EDGES</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {graphStats.projects.slice(0, 4).map((p) => (
                  <Link
                    key={p.slug}
                    href={`/projects/${p.slug}`}
                    className="flex items-center justify-between rounded-sm border border-border bg-background/70 px-3 py-2.5 text-xs transition-colors hover:border-violet/50"
                  >
                    <div>
                      <p className="font-medium text-foreground">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">{p.category}</p>
                    </div>
                    <span className="font-mono text-violet">{p.contributorCount} devs</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Product Architecture Bento */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionIntro
            eyebrow={t("landing.featuresEyebrow")}
            title={t("landing.featuresTitle")}
            body={t("landing.featuresBody")}
          />
          <div className="tech-corners mt-10 grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, body, code }) => (
              <div
                key={code}
                className="bg-card p-6 transition-colors duration-150 hover:bg-card-elevated"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-8 items-center justify-center rounded-sm border border-brand/25 bg-brand/10 text-brand">
                    <Icon className="size-4" />
                  </span>
                  <span className="font-mono text-[10px] tracking-wider text-muted-foreground">
                    {code}
                  </span>
                </div>
                <h3 className="mt-5 text-sm font-semibold text-foreground">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final Call To Action */}
        <section className="border-t border-border bg-intel-radial">
          <div className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("landing.bottomTitle")}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              {t("landing.bottomBody")}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/dashboard">
                  {t("landing.bottomCta")} <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/graph">{t("landing.graphCta")}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <Logo className="text-sm" />
          <p className="text-center">{t("landing.footerNote")}</p>
          <p className="font-mono">© {new Date().getFullYear()} BuilderGraph</p>
        </div>
      </footer>
    </div>
  );
}

function TelemetryCell({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="px-5 py-4 sm:px-6 sm:py-5">
      <p className={cn("font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl", accent)}>
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function SectionIntro({
  eyebrow,
  title,
  body,
  action,
  cta,
}: {
  eyebrow: string;
  title: string;
  body: string;
  action?: React.ReactNode;
  cta?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
            {eyebrow}
          </p>
          {action}
        </div>
        <h2 className="mt-2.5 text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h2>
        <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{body}</p>
      </div>
      {cta && <div className="shrink-0">{cta}</div>}
    </div>
  );
}
