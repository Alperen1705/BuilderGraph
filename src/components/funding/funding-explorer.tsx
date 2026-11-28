"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search, ShieldCheck, X } from "lucide-react";
import {
  formatFundingRange,
  FundingOpportunityCard,
} from "@/components/funding/funding-card";
import { useI18n } from "@/components/providers/i18n-provider";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { PROJECT_CATEGORIES } from "@/lib/matching";
import type { FundingOpportunity, FundingType } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 6;
const DAY = 86_400_000;

const FUNDING_TYPES: FundingType[] = [
  "grant",
  "ecosystem_fund",
  "hackathon",
  "bounty",
  "accelerator",
  "sponsorship",
];

export function FundingExplorer({
  opportunities,
  initialQuery = "",
  initialEcosystem = "",
  initialType = "",
}: {
  opportunities: FundingOpportunity[];
  initialQuery?: string;
  initialEcosystem?: string;
  initialType?: string;
}) {
  const { t, locale } = useI18n();
  const [now] = useState(() => Date.now());

  const [q, setQ] = useState(initialQuery);
  const [type, setType] = useState(initialType);
  const [ecosystem, setEcosystem] = useState(initialEcosystem);
  const [category, setCategory] = useState("");
  const [amountBracket, setAmountBracket] = useState("");
  const [deadlineFilter, setDeadlineFilter] = useState("");
  const [stage, setStage] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [page, setPage] = useState(1);

  const resetPage = () => setPage(1);

  const featuredVerified = useMemo(
    () =>
      opportunities
        .filter((o) => o.status === "open" && o.isVerified && o.providerVerified)
        .slice(0, 2),
    [opportunities],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const eligNeedle = eligibility.trim().toLowerCase();

    return opportunities.filter((o) => {
      if (needle) {
        const hay = [
          o.title,
          o.summary,
          o.description,
          o.providerName,
          o.eligibility,
          ...o.categories,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (type && o.fundingType !== type) return false;
      if (ecosystem && !o.ecosystems.includes(ecosystem)) return false;
      if (category && !o.categories.some((c) => c.toLowerCase() === category.toLowerCase())) {
        return false;
      }
      if (stage && o.requiredStage !== "any" && o.requiredStage !== stage) return false;
      if (eligNeedle && !o.eligibility.toLowerCase().includes(eligNeedle)) return false;

      if (amountBracket) {
        const top = o.maxAmount ?? o.minAmount ?? 0;
        if (amountBracket === "under10k" && top > 10_000) return false;
        if (amountBracket === "10k-50k" && (top < 10_000 || (o.minAmount ?? 0) > 50_000)) {
          return false;
        }
        if (amountBracket === "50k-150k" && (top < 50_000 || (o.minAmount ?? 0) > 150_000)) {
          return false;
        }
        if (amountBracket === "over150k" && top < 150_000) return false;
      }

      if (deadlineFilter === "open") {
        if (o.status !== "open") return false;
        if (o.deadline && new Date(o.deadline).getTime() < now) return false;
      } else if (deadlineFilter === "closing30") {
        if (!o.deadline) return false;
        const diff = new Date(o.deadline).getTime() - now;
        if (diff < 0 || diff > 30 * DAY) return false;
      } else if (deadlineFilter === "rolling") {
        if (o.deadline !== null) return false;
      }

      return true;
    });
  }, [
    opportunities,
    q,
    type,
    ecosystem,
    category,
    amountBracket,
    deadlineFilter,
    stage,
    eligibility,
    now,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const dirty = Boolean(
    q || type || ecosystem || category || amountBracket || deadlineFilter || stage || eligibility,
  );

  function clearAll() {
    setQ("");
    setType("");
    setEcosystem("");
    setCategory("");
    setAmountBracket("");
    setDeadlineFilter("");
    setStage("");
    setEligibility("");
    setPage(1);
  }

  return (
    <div className="space-y-5">
      {/* Featured Verified Grants Spotlight */}
      {!dirty && featuredVerified.length > 0 && (
        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-success">
            <ShieldCheck className="size-3.5" /> {t("funding.featuredTitle")}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {featuredVerified.map((o) => (
              <Link
                key={`spot-${o.id}`}
                href={`/funding/${o.slug}`}
                className="surface-card group flex flex-col justify-between gap-2 rounded-md border border-success/25 p-4 transition-colors hover:border-success/55"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] uppercase text-brand">
                        {t(`funding.types.${o.fundingType}`)}
                      </span>
                      {o.source === "demo" && <DemoBadge />}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-foreground group-hover:text-brand">
                      {o.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{o.providerName}</p>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-brand" />
                </div>
                <div className="flex items-center justify-between pt-1 font-mono text-xs">
                  <span className="font-semibold text-success">
                    {formatFundingRange(o.minAmount, o.maxAmount, o.currency, locale, t)}
                  </span>
                  <span className="text-muted-foreground">{o.ecosystems.join(", ")}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Marketplace Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setType("");
            resetPage();
          }}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
            type === ""
              ? "border-brand/45 bg-brand/15 text-brand"
              : "border-border bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {t("funding.allTypesTab")}
        </button>
        {FUNDING_TYPES.map((ft) => {
          const active = type === ft;
          return (
            <button
              key={ft}
              type="button"
              onClick={() => {
                setType(active ? "" : ft);
                resetPage();
              }}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-brand/45 bg-brand/15 text-brand"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`funding.types.${ft}`)}
            </button>
          );
        })}
      </div>

      {/* 7-Filter Precision Control Deck */}
      <div className="surface-card space-y-3 rounded-md border border-border p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              resetPage();
            }}
            placeholder={t("funding.filters.searchPlaceholder")}
            className="pl-9"
            aria-label={t("funding.filters.searchPlaceholder")}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="f-type">{t("funding.filters.type")}</Label>
            <Select
              id="f-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                resetPage();
              }}
            >
              <option value="">{t("common.any")}</option>
              {FUNDING_TYPES.map((ft) => (
                <option key={ft} value={ft}>
                  {t(`funding.types.${ft}`)}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-eco">{t("funding.filters.ecosystem")}</Label>
            <Select
              id="f-eco"
              value={ecosystem}
              onChange={(e) => {
                setEcosystem(e.target.value);
                resetPage();
              }}
            >
              <option value="">{t("common.any")}</option>
              {ECOSYSTEMS.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-cat">{t("funding.filters.category")}</Label>
            <Select
              id="f-cat"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                resetPage();
              }}
            >
              <option value="">{t("common.any")}</option>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-amt">{t("funding.filters.amount")}</Label>
            <Select
              id="f-amt"
              value={amountBracket}
              onChange={(e) => {
                setAmountBracket(e.target.value);
                resetPage();
              }}
            >
              <option value="">{t("funding.filters.amountAny")}</option>
              <option value="under10k">{t("funding.filters.amountUnder10k")}</option>
              <option value="10k-50k">{t("funding.filters.amount10kTo50k")}</option>
              <option value="50k-150k">{t("funding.filters.amount50kTo150k")}</option>
              <option value="over150k">{t("funding.filters.amountOver150k")}</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-dl">{t("funding.filters.deadline")}</Label>
            <Select
              id="f-dl"
              value={deadlineFilter}
              onChange={(e) => {
                setDeadlineFilter(e.target.value);
                resetPage();
              }}
            >
              <option value="">{t("common.any")}</option>
              <option value="open">{t("funding.filters.deadlineOpen")}</option>
              <option value="closing30">{t("funding.filters.deadlineClosing30")}</option>
              <option value="rolling">{t("funding.filters.deadlineRolling")}</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-stage">{t("funding.filters.stage")}</Label>
            <Select
              id="f-stage"
              value={stage}
              onChange={(e) => {
                setStage(e.target.value);
                resetPage();
              }}
            >
              <option value="">{t("projects.stage.any")}</option>
              <option value="idea">{t("projects.stage.idea")}</option>
              <option value="mvp">{t("projects.stage.mvp")}</option>
              <option value="testnet">{t("projects.stage.testnet")}</option>
              <option value="mainnet">{t("projects.stage.mainnet")}</option>
              <option value="growth">{t("projects.stage.growth")}</option>
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="f-elig">{t("funding.filters.eligibility")}</Label>
            <Input
              id="f-elig"
              value={eligibility}
              onChange={(e) => {
                setEligibility(e.target.value);
                resetPage();
              }}
              placeholder={t("funding.filters.eligibilityPlaceholder")}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="font-mono">
            {t("common.showingCount", { shown: paged.length, total: filtered.length })}
          </span>
          {dirty && (
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={clearAll}>
              <X /> {t("common.clearFilters")}
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("funding.emptyOpportunities")}
          action={
            dirty ? (
              <Button type="button" variant="secondary" onClick={clearAll}>
                {t("common.resetFilters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paged.map((o) => (
              <FundingOpportunityCard key={o.id} opportunity={o} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span className="font-mono">
                {t("common.pageOf", { page: safePage, total: totalPages })}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t("common.previous")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {t("common.next")}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
