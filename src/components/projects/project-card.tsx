"use client";

import Link from "next/link";
import { ArrowUpRight, Globe, Star, Users } from "lucide-react";
import { GithubMark } from "@/components/developers/developer-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { Sparkline } from "@/components/shared/sparkline";
import { DemoBadge } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatLocaleNumber } from "@/lib/i18n";
import type { Project, ProjectStatus } from "@/lib/types";

const STATUS_VARIANTS: Record<ProjectStatus, "success" | "brand" | "warning" | "outline"> = {
  active: "success",
  building: "brand",
  maintenance: "warning",
  archived: "outline",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const { t } = useI18n();
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`projects.status.${status}`)}</Badge>;
}

export function activityLevel(
  p: Project,
): {
  key: "growing" | "steady" | "slowing" | "noData";
  variant: "success" | "warning" | "outline";
} {
  const a = p.activity.map((x) => x.commits);
  if (a.length < 2) return { key: "noData", variant: "outline" };
  const half = Math.max(1, Math.floor(a.length / 2));
  const recent = a.slice(-half).reduce((s, n) => s + n, 0);
  const prior = a.slice(-half * 2, -half).reduce((s, n) => s + n, 0);
  if (recent >= prior * 1.05) return { key: "growing", variant: "success" };
  if (recent >= prior * 0.8) return { key: "steady", variant: "outline" };
  return { key: "slowing", variant: "warning" };
}

export function ProjectLogo({ name, className }: { name: string; className?: string }) {
  return <Avatar name={name} rounded="md" className={className} />;
}

export function ProjectCard({ project: p }: { project: Project }) {
  const { t, locale } = useI18n();
  const level = activityLevel(p);

  return (
    <Card className="group flex flex-col gap-3.5 p-5 hover:border-violet/45 hover:bg-card-elevated">
      <div className="flex items-start gap-3">
        <ProjectLogo name={p.name} className="size-10 ring-1 ring-border" />
        <div className="min-w-0 flex-1">
          <Link
            href={`/projects/${p.slug}`}
            className="block truncate text-[15px] font-semibold leading-tight text-foreground transition-colors group-hover:text-violet"
          >
            {p.name}
          </Link>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <EcosystemBadge slug={p.ecosystem} />
            <Badge variant="violet">{p.category}</Badge>
            {p.source === "demo" && <DemoBadge kind="project" />}
          </div>
        </div>
        <StatusBadge status={p.status} />
      </div>

      <p className="line-clamp-2 min-h-10 text-[13px] leading-5 text-muted-foreground">
        {p.description}
      </p>

      {p.technologies.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {p.technologies.slice(0, 4).map((tech) => (
            <span
              key={tech}
              className="rounded border border-border bg-background/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
            >
              {tech}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3 text-violet" /> {p.contributors.length}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Star className="size-3 text-warning" /> {formatLocaleNumber(p.stars, locale)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Sparkline
            values={p.activity.map((a) => a.commits)}
            color={level.key === "growing" ? "var(--success)" : "var(--violet)"}
            width={62}
            height={18}
          />
          <Badge variant={level.variant} className="text-[10px]">
            {t(`projects.trend.${level.key}`)}
          </Badge>
        </div>
      </div>

      <div className="mt-auto flex items-center gap-3 border-t border-border/80 pt-3 text-xs">
        {p.repoUrl && (
          <a
            href={p.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <GithubMark className="size-3.5" /> {t("common.repository")}
          </a>
        )}
        {p.website && (
          <a
            href={p.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <Globe className="size-3.5" /> {t("common.website")}
          </a>
        )}
        <Link
          href={`/projects/${p.slug}`}
          className="ml-auto inline-flex items-center gap-0.5 font-medium text-foreground opacity-85 transition-opacity group-hover:text-violet group-hover:opacity-100"
        >
          {t("common.details")} <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </Card>
  );
}
