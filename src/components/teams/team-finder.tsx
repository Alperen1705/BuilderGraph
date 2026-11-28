"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, CheckCircle2, Info, Search, Send, Users, X } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import type { Project } from "@/lib/types";

const COLLAB_TYPES = ["core_contributor", "bounty", "hackathon", "part_time", "open_source"] as const;

function deriveNeededRoles(p: Project): string[] {
  if (p.category === "DeFi") return ["Smart Contract Engineer", "Rust / Anchor Developer"];
  if (p.category === "Security") return ["Security Researcher", "Fuzzing Engineer"];
  if (p.category === "AI & Agents") return ["AI / ML Engineer", "Backend Engineer"];
  if (p.category === "Wallet" || p.category === "NFT") return ["Frontend Engineer", "TypeScript SDK"];
  if (p.category === "Infrastructure") return ["Systems / Rust Engineer", "DevOps"];
  return ["Full-Stack Builder", "Protocol Contributor"];
}

export function TeamFinder({
  projects,
  signedIn,
}: {
  projects: Project[];
  signedIn: boolean;
}) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const [q, setQ] = useState("");
  const [ecosystem, setEcosystem] = useState("");
  const [technology, setTechnology] = useState("");
  const [collabType, setCollabType] = useState("");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [roleInterest, setRoleInterest] = useState("");
  const [note, setNote] = useState("");
  const [contactHandle, setContactHandle] = useState("");

  const allTechs = useMemo(
    () => [...new Set(projects.flatMap((p) => p.technologies))].sort(),
    [projects],
  );

  const openProjects = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return projects.filter((p) => {
      if (p.status === "archived") return false;
      if (
        needle &&
        ![p.name, p.description, p.category, ...p.technologies, ...deriveNeededRoles(p)]
          .join(" ")
          .toLowerCase()
          .includes(needle)
      ) {
        return false;
      }
      if (ecosystem && p.ecosystem !== ecosystem) return false;
      if (
        technology &&
        !p.technologies.some((tech) => tech.toLowerCase() === technology.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [projects, q, ecosystem, technology]);

  function onExpressInterest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const key = "buildergraph_team_interests";
      const cur = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown[];
      cur.unshift({
        projectSlug: selectedProject.slug,
        projectName: selectedProject.name,
        role: roleInterest || deriveNeededRoles(selectedProject)[0],
        contactHandle: contactHandle.trim(),
        note: note.trim(),
        savedAt: new Date().toISOString(),
      });
      window.localStorage.setItem(key, JSON.stringify(cur.slice(0, 20)));
    } catch {
      // Ignore storage errors
    }
    pushToast(t("teams.interestSavedLocal"), "success");
    setSelectedProject(null);
    setRoleInterest("");
    setNote("");
    setContactHandle("");
  }

  return (
    <div className="space-y-5">
      <div className="surface-card space-y-3 rounded-md border border-border p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("teams.searchPlaceholder")}
              className="pl-9"
            />
          </div>
          <Select value={ecosystem} onChange={(e) => setEcosystem(e.target.value)}>
            <option value="">{t("graph.allEcosystems")}</option>
            {ECOSYSTEMS.map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.name}
              </option>
            ))}
          </Select>
          <Select value={technology} onChange={(e) => setTechnology(e.target.value)}>
            <option value="">{t("projects.filterTechnology")}: {t("common.all")}</option>
            {allTechs.map((tech) => (
              <option key={tech} value={tech}>
                {tech}
              </option>
            ))}
          </Select>
          <Select value={collabType} onChange={(e) => setCollabType(e.target.value)}>
            <option value="">{t("teams.collabTypeAll")}</option>
            {COLLAB_TYPES.map((ct) => (
              <option key={ct} value={ct}>
                {t(`teams.collabTypes.${ct}`)}
              </option>
            ))}
          </Select>
        </div>

        {(q || ecosystem || technology || collabType) && (
          <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
            <span className="font-mono text-muted-foreground">
              {t("common.showingCount", { shown: openProjects.length, total: projects.length })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ("");
                setEcosystem("");
                setTechnology("");
                setCollabType("");
              }}
            >
              <X className="size-3.5" /> {t("common.clearFilters")}
            </Button>
          </div>
        )}
      </div>

      {openProjects.length === 0 ? (
        <EmptyState title={t("teams.emptyTitle")} description={t("teams.emptyDesc")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {openProjects.map((p) => {
            const roles = deriveNeededRoles(p);
            return (
              <Card key={p.slug} className="flex flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/projects/${p.slug}`}
                        className="text-base font-semibold text-foreground hover:text-brand"
                      >
                        {p.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <EcosystemBadge slug={p.ecosystem} />
                        <Badge variant="violet">{p.category}</Badge>
                        {p.source === "demo" && <DataSourceBadge source="demo" />}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                      <Users className="size-3.5 text-brand" /> {p.contributors.length}
                    </span>
                  </div>

                  <p className="line-clamp-2 text-[13px] text-muted-foreground">{p.description}</p>

                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t("teams.neededRolesLabel")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {roles.map((r) => (
                        <Badge key={r} variant="brand">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {p.technologies.slice(0, 4).map((tech) => (
                      <span
                        key={tech}
                        className="rounded-xs border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setSelectedProject(p);
                      setRoleInterest(roles[0] ?? "");
                    }}
                  >
                    <Send className="size-3.5" /> {t("teams.expressInterest")}
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/projects/${p.slug}`}>
                      {t("common.details")} <ArrowUpRight className="size-3.5" />
                    </Link>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={!!selectedProject}
        onClose={() => setSelectedProject(null)}
        title={selectedProject ? t("teams.modalTitle", { name: selectedProject.name }) : ""}
        description={t("teams.modalDesc")}
      >
        {selectedProject && (
          <form onSubmit={onExpressInterest} className="space-y-4">
            {!signedIn && (
              <div className="flex items-start gap-2 rounded-sm border border-border bg-surface p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-brand" />
                <p>{t("teams.noLoginNotice")}</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="tf-role">{t("teams.roleLabel")}</Label>
              <Input
                id="tf-role"
                value={roleInterest}
                onChange={(e) => setRoleInterest(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-contact">{t("teams.contactLabel")}</Label>
              <Input
                id="tf-contact"
                value={contactHandle}
                onChange={(e) => setContactHandle(e.target.value)}
                placeholder="GitHub @handle or Discord/Telegram"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-note">{t("teams.noteLabel")}</Label>
              <Textarea
                id="tf-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("teams.notePlaceholder")}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSelectedProject(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit">
                <CheckCircle2 className="size-3.5" /> {t("teams.saveInterestBtn")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
