import { getProjects, getDevelopers } from "@/lib/data";
import { calculateProjectHealth } from "@/lib/project-health";
import { getServerI18n } from "@/lib/i18n/server";
import { WatchlistClient } from "@/components/watchlist/watchlist-client";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const { t } = await getServerI18n();
  const [{ projects }, { developers }] = await Promise.all([getProjects(), getDevelopers()]);

  const projectsMeta = projects.map((p) => {
    const health = calculateProjectHealth(p);
    return {
      slug: p.slug,
      name: p.name,
      healthScore: health.score,
      healthStatus: health.category,
      stage: p.stage ?? "active",
    };
  });

  const developersMeta = developers.map((d) => ({
    username: d.username,
    displayName: d.name,
    recentActivity: d.lastActiveAt ?? "",
    commits30d: d.contributions.reduce((sum, c) => sum + c.commits, 0),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="border-b border-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          {t("watchlist.eyebrow")}
        </p>
        <h1 className="mt-1 font-mono text-2xl font-semibold tracking-tight text-text-primary">
          {t("watchlist.title")}
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary">{t("watchlist.subtitle")}</p>
      </header>

      <WatchlistClient projectsMeta={projectsMeta} developersMeta={developersMeta} />
    </div>
  );
}
