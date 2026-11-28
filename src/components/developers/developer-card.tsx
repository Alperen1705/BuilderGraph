"use client";

import Link from "next/link";
import { ArrowUpRight, Clock, GitCommitHorizontal, MapPin } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { LanguageSpectrumBar } from "@/components/shared/sparkline";
import { DemoBadge } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatTimeAgo } from "@/lib/i18n";
import type { Developer } from "@/lib/types";

export function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export function DeveloperCard({
  developer: d,
  projectNames,
}: {
  developer: Developer;
  projectNames: Record<string, string>;
}) {
  const { t, locale } = useI18n();
  const projects = d.contributions
    .map((c) =>
      c.projectSlug
        ? { slug: c.projectSlug, name: projectNames[c.projectSlug] ?? c.projectSlug }
        : null,
    )
    .filter((p): p is { slug: string; name: string } => !!p);
  const inferred = d.inferredSkills.slice(0, 4);
  const declared = d.declaredSkills
    .filter((s) => !inferred.some((i) => i.name.toLowerCase() === s.toLowerCase()))
    .slice(0, 3);
  const totalCommits = d.contributions.reduce((s, c) => s + c.commits, 0);

  return (
    <Card className="group flex flex-col gap-3.5 p-5 hover:border-brand/40 hover:bg-card-elevated">
      <div className="flex items-start gap-3">
        <Avatar name={d.name} src={d.avatarUrl} className="size-10 ring-1 ring-border" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/developers/${d.username}`}
              className="truncate text-[15px] font-semibold leading-tight text-foreground transition-colors group-hover:text-brand"
            >
              {d.name}
            </Link>
            {d.source === "demo" && <DemoBadge kind="profile" />}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            <p className="truncate font-mono text-xs text-muted-foreground">@{d.username}</p>
            {d.primaryRole && (
              <span className="font-mono text-[10px] text-brand">· {d.primaryRole}</span>
            )}
          </div>
        </div>
        {d.githubUrl && (
          <a
            href={d.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${d.name} GitHub`}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <GithubMark className="size-4" />
          </a>
        )}
      </div>

      <p className="line-clamp-2 min-h-10 text-[13px] leading-5 text-muted-foreground">
        {d.bio || t("developers.noBio")}
      </p>

      {d.languages.length > 0 && <LanguageSpectrumBar languages={d.languages} />}

      <div className="flex flex-wrap gap-1.5" aria-label="Skills">
        {inferred.map((s) => (
          <Badge
            key={`i-${s.name}`}
            variant="brand"
            title={`${t("developers.legendInferred")}: ${s.evidence}`}
          >
            {s.name}
          </Badge>
        ))}
        {declared.map((s) => (
          <Badge
            key={`d-${s}`}
            variant="outline"
            className="border-dashed"
            title={t("developers.legendDeclared")}
          >
            {s}
          </Badge>
        ))}
        {inferred.length + declared.length === 0 && (
          <span className="text-xs text-muted-foreground">{t("developers.noSkills")}</span>
        )}
      </div>

      {projects.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("developers.contributesTo")}{" "}
          {projects.slice(0, 3).map((p, i) => (
            <span key={p.slug}>
              {i > 0 && ", "}
              <Link href={`/projects/${p.slug}`} className="font-medium text-violet hover:underline">
                {p.name}
              </Link>
            </span>
          ))}
          {projects.length > 3 && ` +${projects.length - 3}`}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/80 pt-3 font-mono text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3" /> {formatTimeAgo(d.lastActiveAt, locale)}
        </span>
        {totalCommits > 0 && (
          <span className="inline-flex items-center gap-1 text-foreground/80">
            <GitCommitHorizontal className="size-3.5 text-brand" /> {totalCommits}
          </span>
        )}
        {d.location && (
          <span className="inline-flex items-center gap-1 font-sans">
            <MapPin className="size-3" /> {d.location}
          </span>
        )}
        <span className="flex gap-1 font-sans">
          {d.ecosystems.slice(0, 2).map((e) => (
            <EcosystemBadge key={e} slug={e} />
          ))}
        </span>
        <Link
          href={`/developers/${d.username}`}
          className="ml-auto inline-flex items-center gap-0.5 font-sans text-xs font-medium text-foreground opacity-85 transition-opacity group-hover:text-brand group-hover:opacity-100"
        >
          {t("common.profile")} <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </Card>
  );
}
