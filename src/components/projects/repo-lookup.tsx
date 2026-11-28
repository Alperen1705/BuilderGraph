"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  GitBranch,
  GitFork,
  GitPullRequest,
  Loader2,
  Package,
  Search,
  Star,
} from "lucide-react";
import { GithubMark } from "@/components/developers/developer-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { GithubRepoIntel } from "@/lib/github/client";
import { formatTimeAgo } from "@/lib/i18n";

export function RepoLookup() {
  const { t, locale } = useI18n();
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intel, setIntel] = useState<GithubRepoIntel | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = value.trim();
    if (!clean) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/github/repo?repo=${encodeURIComponent(clean)}`);
      const data = (await res.json().catch(() => null)) as
        | GithubRepoIntel
        | { error?: string }
        | null;
      setLoading(false);
      if (!res.ok || !data || "error" in data) {
        setError(
          data && "error" in data && data.error
            ? data.error
            : t("projects.repoLookupError"),
        );
        return;
      }
      setIntel(data as GithubRepoIntel);
    } catch {
      setLoading(false);
      setError(t("projects.repoLookupError"));
    }
  }

  return (
    <>
      <form onSubmit={onSubmit} className="w-full max-w-md" noValidate>
        <Label htmlFor="gh-repo-lookup">{t("projects.repoLookupLabel")}</Label>
        <div className="mt-1.5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="gh-repo-lookup"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="coral-xyz/anchor"
              className="pl-9 font-mono text-xs"
              disabled={loading}
            />
          </div>
          <Button type="submit" variant="secondary" disabled={loading}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <GithubMark className="size-3.5" />}
            {t("developers.lookupButton")}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-1.5 text-xs text-danger">
            {error}
          </p>
        )}
      </form>

      <Modal
        open={!!intel}
        onClose={() => setIntel(null)}
        title={intel ? intel.fullName : ""}
        description={intel?.description ?? undefined}
        className="max-w-2xl"
      >
        {intel && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <DataSourceBadge source="github" syncedAt={intel.fetchedAt} />
                <Badge variant="outline">
                  <GitBranch className="size-3" /> {intel.defaultBranch}
                </Badge>
                {intel.licenseName && <Badge variant="outline">{intel.licenseName}</Badge>}
              </div>
              <Button asChild variant="outline" size="sm">
                <a href={intel.htmlUrl} target="_blank" rel="noopener noreferrer">
                  GitHub <ExternalLink className="size-3" />
                </a>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
              <div className="rounded-sm border border-border bg-surface p-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">Stars</span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-foreground">
                  <Star className="size-3.5 text-warning" /> {intel.stars.toLocaleString()}
                </span>
              </div>
              <div className="rounded-sm border border-border bg-surface p-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">Forks</span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-foreground">
                  <GitFork className="size-3.5 text-brand" /> {intel.forks.toLocaleString()}
                </span>
              </div>
              <div className="rounded-sm border border-border bg-surface p-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">Open Issues</span>
                <span className="mt-0.5 block text-sm font-semibold text-foreground">
                  {intel.openIssues}
                </span>
              </div>
              <div className="rounded-sm border border-border bg-surface p-2.5">
                <span className="block text-[10px] uppercase text-muted-foreground">Open PRs</span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-foreground">
                  <GitPullRequest className="size-3.5 text-violet" /> {intel.openPullRequests}
                </span>
              </div>
            </div>

            {/* Health Indicators */}
            <div className="space-y-2 rounded-sm border border-border bg-card-elevated/60 p-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t("projects.repoHealthTitle")}
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant={intel.health.maintenanceActive ? "success" : "outline"}>
                  {intel.health.maintenanceActive
                    ? t("projects.healthActive")
                    : t("projects.healthQuiet")}
                </Badge>
                <Badge variant={intel.health.hasDocumentationSignal ? "brand" : "outline"}>
                  <BookOpen className="size-3" />
                  {intel.health.hasDocumentationSignal
                    ? t("projects.healthDocsPresent")
                    : t("projects.healthDocsMissing")}
                </Badge>
                <Badge variant="outline">
                  <Package className="size-3" /> {intel.health.recentReleasesCount} releases
                </Badge>
                {intel.pushedAt && (
                  <Badge variant="outline">
                    Updated {formatTimeAgo(intel.pushedAt, locale)}
                  </Badge>
                )}
              </div>
              <p className="flex items-start gap-1.5 text-[11px] text-warning">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{intel.health.disclaimer}</span>
              </p>
            </div>

            {intel.technologies.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {intel.technologies.map((tech) => (
                  <Badge key={tech} variant="outline">
                    {tech}
                  </Badge>
                ))}
              </div>
            )}

            <div className="flex justify-end border-t border-border pt-3">
              <Button type="button" variant="secondary" size="sm" onClick={() => setIntel(null)}>
                {t("common.close")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
