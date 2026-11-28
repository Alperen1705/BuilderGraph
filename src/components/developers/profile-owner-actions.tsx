"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Edit3, FolderPlus, RefreshCw } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProfileOwnerActions({
  username,
  githubUsername,
  allProjects,
}: {
  username: string;
  githubUsername?: string | null;
  allProjects: Project[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();

  const [syncing, setSyncing] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [projectSlug, setProjectSlug] = useState(allProjects[0]?.slug ?? "");
  const [role, setRole] = useState("Contributor");
  const [linking, setLinking] = useState(false);

  async function onSyncNow() {
    if (!githubUsername) {
      router.push("/settings");
      return;
    }
    setSyncing(true);
    const res = await fetch("/api/profile/sync-github", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ githubUsername }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSyncing(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    pushToast(t("settings.githubSyncedSuccess"), "success");
    router.refresh();
  }

  async function onLinkProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projectSlug) return;
    setLinking(true);
    const res = await fetch(`/api/projects/${encodeURIComponent(projectSlug)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link_contributor",
        developerUsername: username,
        role,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setLinking(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setLinkOpen(false);
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="secondary" size="sm">
        <Link href="/settings">
          <Edit3 /> {t("developers.editOwnProfile")}
        </Link>
      </Button>
      <Button type="button" variant="secondary" size="sm" disabled={syncing} onClick={onSyncNow}>
        <RefreshCw className={cn("size-3.5", syncing && "animate-spin")} />
        {syncing ? t("common.syncing") : t("developers.syncNow")}
      </Button>
      {allProjects.length > 0 && (
        <Button type="button" variant="secondary" size="sm" onClick={() => setLinkOpen(true)}>
          <FolderPlus /> {t("developers.linkProjectButton")}
        </Button>
      )}

      <Modal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title={t("developers.linkProjectButton")}
        description={t("developers.projectsDesc")}
      >
        <form onSubmit={onLinkProject} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="lp-proj">{t("projects.form.name")}</Label>
            <Select
              id="lp-proj"
              value={projectSlug}
              onChange={(e) => setProjectSlug(e.target.value)}
            >
              {allProjects
                .filter((p) => p.source !== "demo")
                .map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lp-role">{t("developers.colRole")}</Label>
            <Input id="lp-role" value={role} onChange={(e) => setRole(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setLinkOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={linking}>
              {linking ? t("common.saving") : t("common.add")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
