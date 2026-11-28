import Link from "next/link";
import { ArrowUpRight, Calendar, ExternalLink, Trophy, Users } from "lucide-react";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice, DemoBadge, EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getHackathons } from "@/lib/data";
import { formatLocaleDate } from "@/lib/i18n";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("hackathons.title") };
}

export default async function HackathonsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; ecosystem?: string }>;
}) {
  const [sp, { t, locale }, { hackathons, entries, demoEnabled }] = await Promise.all([
    searchParams,
    getServerI18n(),
    getHackathons(),
  ]);

  const statusFilter = sp.status ?? "";
  const ecoFilter = sp.ecosystem ?? "";

  const filtered = hackathons.filter((h) => {
    if (statusFilter && h.status !== statusFilter) return false;
    if (ecoFilter && h.ecosystem !== ecoFilter) return false;
    return true;
  });

  return (
    <>
      <PageHeader title={t("hackathons.title")} description={t("hackathons.description")} />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "", label: t("common.all") },
          { id: "active", label: t("hackathons.statuses.active") },
          { id: "upcoming", label: t("hackathons.statuses.upcoming") },
          { id: "completed", label: t("hackathons.statuses.completed") },
        ].map((tab) => (
          <Button
            key={tab.id || "all"}
            asChild
            size="sm"
            variant={statusFilter === tab.id ? "default" : "secondary"}
          >
            <Link href={tab.id ? `/hackathons?status=${tab.id}` : "/hackathons"}>{tab.label}</Link>
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("hackathons.emptyTitle")} description={t("hackathons.emptyDesc")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((h) => {
            const count = entries.filter((e) => e.hackathonId === h.id).length;
            const teamsCount = new Set(
              entries.filter((e) => e.hackathonId === h.id).map((e) => e.teamName),
            ).size;
            return (
              <Card key={h.id} className="flex flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      variant={
                        h.status === "active"
                          ? "success"
                          : h.status === "upcoming"
                            ? "brand"
                            : "outline"
                      }
                    >
                      {t(`hackathons.statuses.${h.status}`)}
                    </Badge>
                    {h.source === "demo" && <DemoBadge kind="funding" />}
                  </div>

                  <div>
                    <Link
                      href={`/hackathons/${h.slug}`}
                      className="text-base font-semibold text-foreground hover:text-brand"
                    >
                      {h.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">{h.organizer}</p>
                  </div>

                  <p className="line-clamp-2 text-[13px] text-muted-foreground">{h.description}</p>

                  <div className="flex flex-wrap items-center gap-2">
                    <EcosystemBadge slug={h.ecosystem} />
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                      <Calendar className="size-3" /> {formatLocaleDate(h.startDate, locale)} –{" "}
                      {formatLocaleDate(h.endDate, locale)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono text-muted-foreground">
                    <Trophy className="size-3.5 text-warning" /> {count} {t("dashboard.colProjects")} ·{" "}
                    <Users className="size-3.5 text-brand" /> {teamsCount} {t("hackathons.teamsLabel")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {h.officialUrl && (
                      <a
                        href={h.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label={h.name}
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    )}
                    <Link
                      href={`/hackathons/${h.slug}`}
                      className="inline-flex items-center gap-0.5 font-medium text-foreground hover:text-brand"
                    >
                      {t("common.details")} <ArrowUpRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
