"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  HardDrive,
  Info,
  Trash2,
} from "lucide-react";
import { ApplicationStatusBadge } from "@/components/funding/funding-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  deleteLocalFundingDraft,
  readLocalFundingDrafts,
  type LocalFundingDraft,
} from "@/lib/funding/local-drafts";
import { formatLocaleAmount, formatLocaleDate } from "@/lib/i18n";
import type { ApplicationStatus, FundingApplication, MilestoneStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_FLOW: ApplicationStatus[] = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "funded",
];

export function MyApplicationsClient({
  applications,
  signedIn = true,
}: {
  applications: FundingApplication[];
  signedIn?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [localDrafts, setLocalDrafts] = useState<LocalFundingDraft[]>([]);
  const [deleteLocalId, setDeleteLocalId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalDrafts(readLocalFundingDrafts());
  }, []);

  async function onDeleteDraft() {
    if (!deleteId) return;
    setBusy(true);
    const res = await fetch(`/api/funding/applications?id=${encodeURIComponent(deleteId)}`, {
      method: "DELETE",
    });
    setBusy(false);
    setDeleteId(null);
    if (!res.ok) {
      pushToast(t("common.errorDescription"), "error");
      return;
    }
    pushToast(t("common.deletedSuccess"), "success");
    router.refresh();
  }

  function onDeleteLocalDraftConfirm() {
    if (!deleteLocalId) return;
    const next = deleteLocalFundingDraft(deleteLocalId);
    setLocalDrafts(next);
    setDeleteLocalId(null);
    pushToast(t("common.deletedSuccess"), "success");
  }

  function exportLocalDraftJson(draft: LocalFundingDraft) {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.opportunitySlug}-${draft.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onToggleTransparency(
    appId: string,
    publicOptIn: boolean,
    discloseExactAmount: boolean,
  ) {
    const res = await fetch("/api/funding/applications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "applicant_transparency",
        applicationId: appId,
        publicOptIn,
        discloseExactAmount,
      }),
    });
    if (res.ok) {
      pushToast(t("common.savedSuccess"), "success");
      router.refresh();
    }
  }

  async function onMilestoneStatus(appId: string, milestoneId: string, status: MilestoneStatus) {
    const res = await fetch("/api/funding/applications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_milestone",
        applicationId: appId,
        milestoneId,
        status,
      }),
    });
    if (res.ok) {
      pushToast(t("common.savedSuccess"), "success");
      router.refresh();
    }
  }

  const hasAny = applications.length > 0 || localDrafts.length > 0;

  return (
    <div className="space-y-5">
      {!signedIn && (
        <div className="flex flex-col gap-2 rounded-md border border-border bg-surface/70 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-brand" />
            <p>{t("funding.application.guestAppsNotice")}</p>
          </div>
          <Button asChild variant="secondary" size="sm" className="shrink-0">
            <Link href="/login?next=/funding/applications">{t("nav.optionalSignIn")}</Link>
          </Button>
        </div>
      )}

      {!hasAny ? (
        <EmptyState
          title={t("funding.application.noAppsTitle")}
          description={t("funding.application.noAppsDesc")}
          action={
            <Button asChild>
              <Link href="/funding">
                {t("nav.fundingExplorer")} <ArrowRight />
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* Local Browser Drafts Section */}
          {localDrafts.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <HardDrive className="size-3.5 text-brand" />
                <span>{t("funding.application.localDraftsSectionTitle")}</span>
              </div>
              {localDrafts.map((draft) => (
                <Card key={draft.id} className="space-y-3 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">{draft.projectName}</h3>
                        <Badge variant="warning">
                          {t("funding.application.localBrowserDraftBadge")}
                        </Badge>
                        <EcosystemBadge slug={draft.ecosystem} />
                        <Badge variant="outline">{draft.category}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {draft.opportunityTitle} · {draft.providerName} ·{" "}
                        <span className="font-mono font-medium tabular-nums text-foreground">
                          {formatLocaleAmount(draft.requestedAmount, locale)} {draft.currency}
                        </span>{" "}
                        · {formatLocaleDate(draft.updatedAt, locale)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button asChild variant="secondary" size="sm">
                        <Link
                          href={`/funding/${draft.opportunitySlug}/apply?localDraft=${encodeURIComponent(draft.id)}`}
                        >
                          <Edit3 /> {t("common.edit")}
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => exportLocalDraftJson(draft)}
                      >
                        <Download /> JSON
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteLocalId(draft.id)}
                      >
                        <Trash2 /> {t("common.delete")}
                      </Button>
                    </div>
                  </div>
                  {draft.projectDescription && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {draft.projectDescription}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}

          {/* Authenticated Server Applications */}
          {applications.map((app) => {
            const currentIdx = STATUS_FLOW.indexOf(app.status);
            return (
              <Card key={app.id} className="space-y-4 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{app.projectName}</h3>
                      <ApplicationStatusBadge status={app.status} />
                      <EcosystemBadge slug={app.ecosystem} />
                      <Badge variant="outline">{app.category}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {app.opportunityTitle ?? app.opportunityId} · {app.providerName} ·{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {formatLocaleAmount(app.requestedAmount, locale)} {app.currency}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(app.status === "draft" || app.status === "submitted") &&
                      app.opportunitySlug && (
                        <Button asChild variant="secondary" size="sm">
                          <Link href={`/funding/${app.opportunitySlug}/apply?edit=${app.id}`}>
                            <Edit3 /> {t("common.edit")}
                          </Link>
                        </Button>
                      )}
                    {app.status === "draft" && (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteId(app.id)}
                      >
                        <Trash2 /> {t("common.delete")}
                      </Button>
                    )}
                  </div>
                </div>

                {app.status !== "rejected" && (
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {STATUS_FLOW.map((step, i) => {
                      const reached = currentIdx >= i;
                      return (
                        <div key={step} className="space-y-1">
                          <div
                            className={cn(
                              "h-1.5 rounded-xs",
                              reached ? "bg-brand" : "bg-muted",
                            )}
                          />
                          <p
                            className={cn(
                              "truncate text-[11px]",
                              reached
                                ? "font-medium text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            {t(`funding.appStatus.${step}`)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {app.decisionNote && (
                  <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-foreground">
                    {app.decisionNote}
                  </p>
                )}

                {app.documents.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {app.documents.map((d) => (
                      <a
                        key={d.id}
                        href={d.storagePath ?? d.externalUrl ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-accent/40 px-2.5 py-1 text-xs hover:bg-accent"
                      >
                        <FileText className="size-3 text-brand" /> {d.fileName}
                      </a>
                    ))}
                  </div>
                )}

                {app.milestones.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t("funding.application.milestonesTitle")}
                    </p>
                    {app.milestones.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-col gap-2 rounded-md border border-border/70 px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2
                            className={cn(
                              "size-3.5 shrink-0",
                              m.status === "completed" || m.status === "verified"
                                ? "text-success"
                                : "text-muted-foreground",
                            )}
                          />
                          <span className="font-medium text-foreground">{m.title}</span>
                          {m.targetDate && (
                            <span className="text-muted-foreground">
                              · {formatLocaleDate(m.targetDate, locale)}
                            </span>
                          )}
                        </div>
                        <Select
                          value={m.status}
                          onChange={(e) =>
                            onMilestoneStatus(
                              app.id,
                              m.id,
                              e.target.value as MilestoneStatus,
                            )
                          }
                          className="h-8 text-xs sm:w-48"
                          aria-label={m.title}
                        >
                          <option value="pending">{t("funding.milestoneStatus.pending")}</option>
                          <option value="in_progress">
                            {t("funding.milestoneStatus.in_progress")}
                          </option>
                          <option value="submitted">
                            {t("funding.milestoneStatus.submitted")}
                          </option>
                          <option value="completed">
                            {t("funding.milestoneStatus.completed")}
                          </option>
                        </Select>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={app.publicOptIn}
                      onChange={(e) =>
                        onToggleTransparency(app.id, e.target.checked, app.discloseExactAmount)
                      }
                      className="size-4 accent-brand"
                    />
                    {t("funding.application.publicOptInLabel")}
                  </label>
                  {app.publicOptIn && (
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={app.discloseExactAmount}
                        onChange={(e) =>
                          onToggleTransparency(app.id, app.publicOptIn, e.target.checked)
                        }
                        className="size-4 accent-brand"
                      />
                      {t("funding.application.discloseExactLabel")}
                    </label>
                  )}
                </div>
              </Card>
            );
          })}
        </>
      )}

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={onDeleteDraft}
        title={t("common.delete")}
        description={t("projects.deleteConfirmBody", { name: "draft" })}
        confirmLabel={t("common.delete")}
        danger
        busy={busy}
      />

      <ConfirmDialog
        open={!!deleteLocalId}
        onClose={() => setDeleteLocalId(null)}
        onConfirm={onDeleteLocalDraftConfirm}
        title={t("common.delete")}
        description={t("projects.deleteConfirmBody", { name: "local draft" })}
        confirmLabel={t("common.delete")}
        danger
      />
    </div>
  );
}
