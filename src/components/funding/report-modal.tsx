"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Flag } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { ModerationReason, ModerationTargetType } from "@/lib/types";

export function ReportButton({
  targetType,
  targetId,
  signedIn,
  size = "sm",
}: {
  targetType: ModerationTargetType;
  targetId: string;
  signedIn: boolean;
  size?: "sm" | "default";
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [authNoticeOpen, setAuthNoticeOpen] = useState(false);
  const [reason, setReason] = useState<ModerationReason>("fake_listing");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  function handleClick() {
    if (!signedIn) {
      setAuthNoticeOpen(true);
      return;
    }
    setOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/moderation/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, reason, details }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setDetails("");
    setOpen(false);
    pushToast(t("funding.moderation.reportSubmitted"), "success");
  }

  return (
    <>
      <Button type="button" variant="ghost" size={size} onClick={handleClick}>
        <Flag className="size-3.5" /> {t("common.report")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("funding.moderation.reportTitle")}
        description={t("funding.moderation.reportDesc")}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rep-reason">{t("funding.moderation.reasonLabel")}</Label>
            <Select
              id="rep-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ModerationReason)}
            >
              <option value="fake_listing">{t("funding.moderation.reasons.fake_listing")}</option>
              <option value="misleading_promise">{t("funding.moderation.reasons.misleading_promise")}</option>
              <option value="unverified_claim">{t("funding.moderation.reasons.unverified_claim")}</option>
              <option value="impersonation">{t("funding.moderation.reasons.impersonation")}</option>
              <option value="spam">{t("funding.moderation.reasons.spam")}</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rep-details">{t("funding.moderation.detailsLabel")}</Label>
            <Textarea
              id="rep-details"
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={t("funding.moderation.detailsPlaceholder")}
              required
              minLength={5}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t("common.submitting") : t("funding.moderation.submitReport")}
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={authNoticeOpen}
        onClose={() => setAuthNoticeOpen(false)}
        onConfirm={() => {
          setAuthNoticeOpen(false);
          router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        }}
        title={t("common.optionalAccountTitle")}
        description={t("common.optionalAccountReportDesc")}
        confirmLabel={t("nav.signIn")}
      />
    </>
  );
}
