"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Edit3, Plus, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { PROJECT_CATEGORIES } from "@/lib/matching";
import type { DevelopmentStage, Project, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AddProjectButton({ signedIn }: { signedIn: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [authNoticeOpen, setAuthNoticeOpen] = useState(false);

  function handleClick() {
    if (!signedIn) {
      setAuthNoticeOpen(true);
      return;
    }
    setOpen(true);
  }

  return (
    <>
      <Button type="button" onClick={handleClick}>
        <Plus /> {t("projects.addProject")}
      </Button>
      <ProjectFormModal open={open} onClose={() => setOpen(false)} />
      <ConfirmDialog
        open={authNoticeOpen}
        onClose={() => setAuthNoticeOpen(false)}
        onConfirm={() => {
          setAuthNoticeOpen(false);
          router.push("/login?next=/projects");
        }}
        title={t("common.optionalAccountTitle")}
        description={t("common.optionalAccountProjectDesc")}
        confirmLabel={t("nav.signIn")}
      />
    </>
  );
}

export function ProjectFormModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project?: Project;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();

  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [about, setAbout] = useState(project?.about ?? "");
  const [ecosystem, setEcosystem] = useState(project?.ecosystem ?? "solana");
  const [category, setCategory] = useState(project?.category ?? "DeFi");
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? "active");
  const [stage, setStage] = useState<DevelopmentStage>(project?.stage ?? "mvp");
  const [repoUrl, setRepoUrl] = useState(project?.repoUrl ?? "");
  const [website, setWebsite] = useState(project?.website ?? "");
  const [techCsv, setTechCsv] = useState((project?.technologies ?? []).join(", "));
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const technologies = techCsv
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

    const url = project ? `/api/projects/${encodeURIComponent(project.slug)}` : "/api/projects";
    const method = project ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        about,
        ecosystem,
        category,
        status,
        stage,
        repoUrl,
        website,
        technologies,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { slug?: string; error?: string };
    setBusy(false);

    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }

    pushToast(t("common.savedSuccess"), "success");
    onClose();
    if (!project && data.slug) {
      router.push(`/projects/${data.slug}`);
    }
    router.refresh();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? t("projects.editProject") : t("projects.addProject")}
      className="max-w-2xl"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pf-name">{t("projects.form.name")}</Label>
            <Input
              id="pf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-eco">{t("projects.form.ecosystem")}</Label>
            <Select id="pf-eco" value={ecosystem} onChange={(e) => setEcosystem(e.target.value)}>
              {ECOSYSTEMS.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="pf-cat">{t("projects.form.category")}</Label>
            <Select id="pf-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-status">{t("projects.form.status")}</Label>
            <Select
              id="pf-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              <option value="active">{t("projects.status.active")}</option>
              <option value="building">{t("projects.status.building")}</option>
              <option value="maintenance">{t("projects.status.maintenance")}</option>
              <option value="archived">{t("projects.status.archived")}</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-stage">{t("projects.form.stage")}</Label>
            <Select
              id="pf-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as DevelopmentStage)}
            >
              <option value="idea">{t("projects.stage.idea")}</option>
              <option value="mvp">{t("projects.stage.mvp")}</option>
              <option value="testnet">{t("projects.stage.testnet")}</option>
              <option value="mainnet">{t("projects.stage.mainnet")}</option>
              <option value="growth">{t("projects.stage.growth")}</option>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pf-desc">{t("projects.form.description")}</Label>
          <Input
            id="pf-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={4}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pf-about">{t("projects.form.about")}</Label>
          <Textarea
            id="pf-about"
            rows={3}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pf-repo">{t("projects.form.repoUrl")}</Label>
            <Input
              id="pf-repo"
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-web">{t("projects.form.website")}</Label>
            <Input
              id="pf-web"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://…"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pf-tech">{t("projects.form.technologies")}</Label>
          <Input
            id="pf-tech"
            value={techCsv}
            onChange={(e) => setTechCsv(e.target.value)}
            placeholder="Rust, Anchor, TypeScript, Solana"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ProjectDetailOwnerControls({
  project,
  isOwner,
  signedIn,
}: {
  project: Project;
  isOwner: boolean;
  signedIn: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [contribOpen, setContribOpen] = useState(false);

  const [updTitle, setUpdTitle] = useState("");
  const [updSummary, setUpdSummary] = useState("");
  const [devHandle, setDevHandle] = useState("");
  const [devRole, setDevRole] = useState("Contributor");

  const [syncing, setSyncing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    setBusy(true);
    const res = await fetch(`/api/projects/${encodeURIComponent(project.slug)}`, {
      method: "DELETE",
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    setDeleteOpen(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    pushToast(t("common.deletedSuccess"), "success");
    router.push("/projects");
    router.refresh();
  }

  async function onSyncRepo() {
    setSyncing(true);
    const res = await fetch(`/api/projects/${encodeURIComponent(project.slug)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync_github" }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSyncing(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    pushToast(t("projects.repoSyncedSuccess"), "success");
    router.refresh();
  }

  async function onAddUpdate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/projects/${encodeURIComponent(project.slug)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_update", title: updTitle, summary: updSummary }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setUpdTitle("");
    setUpdSummary("");
    setUpdateOpen(false);
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  async function onLinkContributor(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/projects/${encodeURIComponent(project.slug)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link_contributor",
        developerUsername: devHandle || undefined,
        role: devRole,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setDevHandle("");
    setContribOpen(false);
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  if (project.source === "demo") return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {signedIn && (
        <Button type="button" variant="secondary" size="sm" onClick={() => setContribOpen(true)}>
          <UserPlus /> {t("projects.addContributor")}
        </Button>
      )}

      {isOwner && (
        <>
          {project.repoUrl && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={syncing}
              onClick={onSyncRepo}
            >
              <RefreshCw className={cn("size-3.5", syncing && "animate-spin")} />
              {syncing ? t("common.syncing") : t("projects.syncRepoButton")}
            </Button>
          )}
          <Button type="button" variant="secondary" size="sm" onClick={() => setUpdateOpen(true)}>
            <Plus /> {t("projects.addUpdate")}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Edit3 /> {t("projects.editProject")}
          </Button>
          <Button type="button" variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 /> {t("projects.deleteProject")}
          </Button>
        </>
      )}

      <ProjectFormModal open={editOpen} onClose={() => setEditOpen(false)} project={project} />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={onDelete}
        title={t("projects.deleteConfirmTitle")}
        description={t("projects.deleteConfirmBody", { name: project.name })}
        confirmLabel={t("projects.deleteProject")}
        danger
        busy={busy}
      />

      <Modal
        open={updateOpen}
        onClose={() => setUpdateOpen(false)}
        title={t("projects.addUpdate")}
      >
        <form onSubmit={onAddUpdate} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="up-title">{t("projects.updateTitleLabel")}</Label>
            <Input
              id="up-title"
              value={updTitle}
              onChange={(e) => setUpdTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="up-sum">{t("projects.updateSummaryLabel")}</Label>
            <Textarea
              id="up-sum"
              rows={3}
              value={updSummary}
              onChange={(e) => setUpdSummary(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setUpdateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={contribOpen}
        onClose={() => setContribOpen(false)}
        title={t("projects.addContributor")}
        description={t("projects.contributorsDesc")}
      >
        <form onSubmit={onLinkContributor} className="space-y-4">
          {isOwner && (
            <div className="space-y-1.5">
              <Label htmlFor="lc-user">{t("auth.username")}</Label>
              <Input
                id="lc-user"
                value={devHandle}
                onChange={(e) => setDevHandle(e.target.value)}
                placeholder={t("auth.usernamePlaceholder")}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="lc-role">{t("developers.colRole")}</Label>
            <Input
              id="lc-role"
              value={devRole}
              onChange={(e) => setDevRole(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setContribOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t("common.saving") : t("common.add")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
