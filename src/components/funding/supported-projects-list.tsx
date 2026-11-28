"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Plus, ShieldCheck } from "lucide-react";
import { formatFundingRange } from "@/components/funding/funding-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { EcosystemBadge } from "@/components/shared/ecosystem-badge";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatLocaleAmount, formatLocaleDate } from "@/lib/i18n";
import type { FundingCurrency, FundingType, ProjectFundingRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

export function FundingRecordCard({
  record: r,
  showProjectHeader = true,
  isProjectOwner = false,
}: {
  record: ProjectFundingRecord;
  showProjectHeader?: boolean;
  isProjectOwner?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();

  const amountLabel =
    r.discloseExactAmount && r.exactAmount !== null
      ? `${formatLocaleAmount(r.exactAmount, locale)} ${r.currency}`
      : formatFundingRange(r.amountRangeMin, r.amountRangeMax, r.currency, locale, t);

  const completedCount = r.milestones.filter(
    (m) => m.status === "completed" || m.status === "verified",
  ).length;

  async function toggleRecordPrivacy(publicNext: boolean, exactNext: boolean) {
    const res = await fetch("/api/funding/records", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: r.id,
        ownerApprovedPublic: publicNext,
        discloseExactAmount: exactNext,
      }),
    });
    if (res.ok) {
      pushToast(t("common.savedSuccess"), "success");
      router.refresh();
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          {showProjectHeader ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/projects/${r.projectSlug}`}
                className="text-base font-semibold hover:underline"
              >
                {r.projectName}
              </Link>
              {r.projectEcosystem && <EcosystemBadge slug={r.projectEcosystem} />}
              {r.projectCategory && <Badge variant="outline">{r.projectCategory}</Badge>}
            </div>
          ) : null}
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>{t("funding.supported.fundedBy", { provider: r.providerName })}</span>
            {r.isVerifiedProvider && <ShieldCheck className="size-3.5 text-success" />}
            <span>· {formatLocaleDate(r.fundedAt, locale)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {r.source === "demo" && <DemoBadge />}
          <Badge variant="brand">{t(`funding.types.${r.fundingType}`)}</Badge>
          <Badge variant="success">{t(`funding.recordStatus.${r.fundingStatus}`)}</Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
        <span className="text-sm font-semibold tabular-nums">{amountLabel}</span>
        {r.milestones.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {t("funding.supported.milestonesProgress", {
              done: completedCount,
              total: r.milestones.length,
            })}
          </span>
        )}
      </div>

      {r.fundingPurpose && (
        <p className="text-[13px] leading-5 text-muted-foreground">{r.fundingPurpose}</p>
      )}

      {r.milestones.length > 0 && (
        <ul className="space-y-1.5 border-t border-border pt-3 text-xs">
          {r.milestones.map((m) => {
            const done = m.status === "completed" || m.status === "verified";
            return (
              <li key={m.id} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className={cn("size-3.5 shrink-0", done ? "text-success" : "text-muted-foreground")}
                  />
                  <span className={done ? "text-foreground" : "text-muted-foreground"}>
                    {m.title}
                  </span>
                </span>
                <Badge variant={done ? "success" : "outline"}>
                  {t(`funding.milestoneStatus.${m.status}`)}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}

      {isProjectOwner && r.source !== "demo" && (
        <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={r.ownerApprovedPublic}
              onChange={(e) => toggleRecordPrivacy(e.target.checked, r.discloseExactAmount)}
              className="size-4 accent-brand"
            />
            {t("funding.application.publicOptInLabel")}
          </label>
          {r.ownerApprovedPublic && (
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={r.discloseExactAmount}
                onChange={(e) => toggleRecordPrivacy(r.ownerApprovedPublic, e.target.checked)}
                className="size-4 accent-brand"
              />
              {t("funding.application.discloseExactLabel")}
            </label>
          )}
        </div>
      )}

      {showProjectHeader && (
        <div className="flex justify-end border-t border-border pt-3 text-xs">
          <Link
            href={`/projects/${r.projectSlug}`}
            className="inline-flex items-center gap-1 text-foreground hover:underline"
          >
            {t("common.details")} <ArrowUpRight className="size-3" />
          </Link>
        </div>
      )}
    </Card>
  );
}

export function SupportedProjectsList({ records }: { records: ProjectFundingRecord[] }) {
  const { t } = useI18n();
  if (records.length === 0) {
    return (
      <EmptyState
        title={t("funding.supported.emptyTitle")}
        description={t("funding.supported.emptyDesc")}
      />
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {records.map((r) => (
        <FundingRecordCard key={r.id} record={r} showProjectHeader />
      ))}
    </div>
  );
}

export function ProjectFundingDisclosureSection({
  projectSlug,
  records,
  isOwner,
}: {
  projectSlug: string;
  records: ProjectFundingRecord[];
  isOwner: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [providerName, setProviderName] = useState("");
  const [fundingType, setFundingType] = useState<FundingType>("grant");
  const [exactAmount, setExactAmount] = useState("");
  const [rangeMin, setRangeMin] = useState("");
  const [rangeMax, setRangeMax] = useState("");
  const [currency, setCurrency] = useState<FundingCurrency>("USDC");
  const [purpose, setPurpose] = useState("");
  const [publicApproved, setPublicApproved] = useState(true);
  const [discloseExact, setDiscloseExact] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onAddRecord(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/funding/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectSlug,
        providerName,
        fundingType,
        exactAmount: exactAmount ? Number(exactAmount) : null,
        amountRangeMin: rangeMin ? Number(rangeMin) : null,
        amountRangeMax: rangeMax ? Number(rangeMax) : null,
        currency,
        fundingPurpose: purpose,
        ownerApprovedPublic: publicApproved,
        discloseExactAmount: discloseExact,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setOpen(false);
    setProviderName("");
    setExactAmount("");
    setRangeMin("");
    setRangeMax("");
    setPurpose("");
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{t("projects.transparencyTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("projects.transparencyDesc")}</p>
        </div>
        {isOwner && (
          <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
            <Plus /> {t("projects.manageDisclosure")}
          </Button>
        )}
      </div>

      {records.length === 0 ? (
        <EmptyState title={t("projects.noPublicFunding")} className="py-8" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {records.map((r) => (
            <FundingRecordCard
              key={r.id}
              record={r}
              showProjectHeader={false}
              isProjectOwner={isOwner}
            />
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("projects.manageDisclosure")}
        description={t("projects.transparencyDesc")}
      >
        <form onSubmit={onAddRecord} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rec-prov">{t("funding.aboutProviderTitle")}</Label>
              <Input
                id="rec-prov"
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-type">{t("funding.filters.type")}</Label>
              <Select
                id="rec-type"
                value={fundingType}
                onChange={(e) => setFundingType(e.target.value as FundingType)}
              >
                <option value="grant">{t("funding.types.grant")}</option>
                <option value="ecosystem_fund">{t("funding.types.ecosystem_fund")}</option>
                <option value="hackathon">{t("funding.types.hackathon")}</option>
                <option value="bounty">{t("funding.types.bounty")}</option>
                <option value="sponsorship">{t("funding.types.sponsorship")}</option>
                <option value="accelerator">{t("funding.types.accelerator")}</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="rec-exact">{t("funding.application.requestedAmount")}</Label>
              <Input
                id="rec-exact"
                type="number"
                min={0}
                value={exactAmount}
                onChange={(e) => setExactAmount(e.target.value)}
                placeholder="50000"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-min">{t("funding.provider.oppMinAmount")}</Label>
              <Input
                id="rec-min"
                type="number"
                min={0}
                value={rangeMin}
                onChange={(e) => setRangeMin(e.target.value)}
                placeholder="25000"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-max">{t("funding.provider.oppMaxAmount")}</Label>
              <Input
                id="rec-max"
                type="number"
                min={0}
                value={rangeMax}
                onChange={(e) => setRangeMax(e.target.value)}
                placeholder="75000"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-cur">{t("funding.application.currency")}</Label>
              <Select
                id="rec-cur"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as FundingCurrency)}
              >
                <option value="USDC">USDC</option>
                <option value="USD">USD</option>
                <option value="SOL">SOL</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rec-purp">{t("funding.supported.purpose")}</Label>
            <Textarea
              id="rec-purp"
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
          </div>

          <div className="space-y-2 text-xs text-muted-foreground">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={publicApproved}
                onChange={(e) => setPublicApproved(e.target.checked)}
                className="size-4 accent-brand"
              />
              {t("funding.application.publicOptInLabel")}
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={discloseExact}
                disabled={!publicApproved}
                onChange={(e) => setDiscloseExact(e.target.checked)}
                className="size-4 accent-brand"
              />
              {t("funding.application.discloseExactLabel")}
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
