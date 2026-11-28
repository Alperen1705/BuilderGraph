"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, CircleHelp, Info, Minus } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { DemoBadge, EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { formatTimeAgo } from "@/lib/i18n";
import {
  type ExperienceLevel,
  matchDevelopers,
  type MatchResult,
  PROJECT_CATEGORIES,
  SKILL_OPTIONS,
} from "@/lib/matching";
import type { Developer, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

const LANGUAGES = ["Rust", "TypeScript", "Solidity", "Go", "Python", "Move", "C#"];

export function MatchingTool({
  developers,
  projects,
}: {
  developers: Developer[];
  projects: Project[];
}) {
  const { t } = useI18n();

  const [selectedProjectSlug, setSelectedProjectSlug] = useState("");
  const [projectName, setProjectName] = useState("");
  const [ecosystem, setEcosystem] = useState("solana");
  const [language, setLanguage] = useState("");
  const [category, setCategory] = useState("");
  const [experience, setExperience] = useState<ExperienceLevel>("any");
  const [activityDays, setActivityDays] = useState("0");
  const [skills, setSkills] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ name: string; results: MatchResult[] } | null>(null);

  const toggle = (s: string) =>
    setSkills((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  function applyProjectPreset(slug: string) {
    setSelectedProjectSlug(slug);
    const p = projects.find((x) => x.slug === slug);
    if (!p) return;
    setProjectName(p.name);
    setEcosystem(p.ecosystem);
    setCategory(p.category);
    const matchedLang = LANGUAGES.find((l) =>
      p.technologies.some((tech) => tech.toLowerCase() === l.toLowerCase()),
    );
    setLanguage(matchedLang ?? "");
    const matchedSkills = SKILL_OPTIONS.filter(
      (sk) =>
        p.technologies.some((tech) => tech.toLowerCase() === sk.toLowerCase()) ||
        sk.toLowerCase() === p.category.toLowerCase(),
    );
    const nextSkills =
      matchedSkills.length > 0 ? matchedSkills : p.technologies.slice(0, 4);
    setSkills(nextSkills);
    setError(null);
    const results = matchDevelopers(
      developers,
      {
        skills: nextSkills,
        ecosystem: p.ecosystem || undefined,
        language: matchedLang || undefined,
        category: p.category || undefined,
        experience,
        activityDays: Number(activityDays) || undefined,
      },
      projects,
    );
    setSubmitted({ name: p.name, results });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (skills.length === 0 && !language) {
      setError(t("matching.initialEmptyDesc"));
      return;
    }
    setError(null);
    const title = projectName.trim() || t("matching.title");
    const results = matchDevelopers(
      developers,
      {
        skills,
        ecosystem: ecosystem || undefined,
        language: language || undefined,
        category: category || undefined,
        experience,
        activityDays: Number(activityDays) || undefined,
      },
      projects,
    );
    setSubmitted({ name: title, results });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <form
        onSubmit={onSubmit}
        noValidate
        className="surface-card h-fit space-y-4 rounded-md border border-border p-5 lg:sticky lg:top-8"
      >
        {projects.length > 0 && (
          <div className="space-y-1.5 border-b border-border pb-3.5">
            <Label htmlFor="m-proj-preset">{t("matching.prefillProjectLabel")}</Label>
            <Select
              id="m-proj-preset"
              value={selectedProjectSlug}
              onChange={(e) => applyProjectPreset(e.target.value)}
            >
              <option value="">{t("matching.prefillProjectPlaceholder")}</option>
              {projects.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name} ({p.ecosystem.toUpperCase()} · {p.category})
                </option>
              ))}
            </Select>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="m-name">{t("matching.projectName")}</Label>
          <Input
            id="m-name"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder={t("matching.projectNamePlaceholder")}
            maxLength={80}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="m-eco">{t("matching.ecosystem")}</Label>
            <Select id="m-eco" value={ecosystem} onChange={(e) => setEcosystem(e.target.value)}>
              <option value="">{t("matching.noPreference")}</option>
              {ECOSYSTEMS.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="m-lang">{t("matching.language")}</Label>
            <Select id="m-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="">{t("matching.noPreference")}</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="m-cat">{t("matching.category")}</Label>
            <Select id="m-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{t("matching.noPreference")}</option>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="m-act">{t("matching.activityWindow")}</Label>
            <Select
              id="m-act"
              value={activityDays}
              onChange={(e) => setActivityDays(e.target.value)}
            >
              <option value="0">{t("common.any")}</option>
              <option value="7">{t("developers.activity7")}</option>
              <option value="30">{t("developers.activity30")}</option>
              <option value="90">{t("developers.activity90")}</option>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="m-exp">{t("matching.minExperience")}</Label>
          <Select
            id="m-exp"
            value={experience}
            onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
          >
            <option value="any">{t("matching.expAny")}</option>
            <option value="1_project">{t("matching.exp1Project")}</option>
            <option value="2_projects">{t("matching.exp2Projects")}</option>
          </Select>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-muted-foreground">
            {t("matching.requiredSkills", { n: skills.length })}
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {SKILL_OPTIONS.map((s) => {
              const on = skills.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggle(s)}
                  aria-pressed={on}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
                    on
                      ? "border-brand/50 bg-brand/15 text-brand"
                      : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
          {error && (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          )}
        </fieldset>

        <Button type="submit" className="w-full">
          {t("matching.findButton")}
        </Button>

        <div className="space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <Info className="size-3.5" /> {t("matching.howItWorksTitle")}
          </p>
          <ul className="space-y-1">
            <li>• {t("matching.ruleSkills")}</li>
            <li>• {t("matching.ruleLang")}</li>
            <li>• {t("matching.ruleEco")}</li>
            <li>• {t("matching.ruleActivity")}</li>
          </ul>
          <p>{t("matching.disclaimer")}</p>
        </div>
      </form>

      <div className="min-w-0 space-y-3">
        {!submitted ? (
          <EmptyState
            title={t("matching.initialEmptyTitle")}
            description={t("matching.initialEmptyDesc")}
          />
        ) : submitted.results.length === 0 ? (
          <EmptyState
            title={t("matching.noMatchesTitle")}
            description={t("matching.noMatchesDesc")}
          />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t("matching.candidatesFor", {
                n: submitted.results.length,
                name: submitted.name,
              })}
            </p>
            {submitted.results.map((r) => (
              <ResultCard key={r.developer.username} result={r} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function ResultCard({ result: r }: { result: MatchResult }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const d = r.developer;
  const tone = r.score >= 75 ? "success" : r.score >= 50 ? "brand" : "outline";

  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <Avatar name={d.name} src={d.avatarUrl} className="size-10" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/developers/${d.username}`} className="truncate font-medium hover:underline">
              {d.name}
            </Link>
            {d.source === "demo" && <DemoBadge />}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            @{d.username} · {formatTimeAgo(d.lastActiveAt, locale)}
          </p>
        </div>
        <Badge variant={tone} className="px-2.5 py-1 text-sm tabular-nums">
          {r.score}/100
        </Badge>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={t("matching.toggleBreakdown")}
        >
          <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>

      {r.reasons.length > 0 && (
        <p className="mt-2.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{t("matching.whyRecommended")}:</span>{" "}
          {r.reasons.join(" · ")}
        </p>
      )}

      {r.breakdown.skills.perSkill.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {r.breakdown.skills.perSkill.map((s) => (
            <Badge
              key={s.skill}
              variant={
                s.level === "evidenced"
                  ? "success"
                  : s.level === "declared"
                    ? "warning"
                    : "outline"
              }
              className={s.level === "none" ? "opacity-60" : ""}
              title={s.detail}
            >
              {s.level === "evidenced" ? (
                <Check className="size-3" />
              ) : s.level === "declared" ? (
                <CircleHelp className="size-3" />
              ) : (
                <Minus className="size-3" />
              )}
              {s.skill}
            </Badge>
          ))}
        </div>
      )}

      {open && (
        <div className="mt-4 space-y-3 border-t border-border pt-4 text-[13px]">
          <ScoreRow
            label={t("developers.filterSkill")}
            points={r.breakdown.skills.points}
            max={r.breakdown.skills.max}
          >
            <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              {r.breakdown.skills.perSkill.map((s) => (
                <li key={s.skill}>
                  <span className="text-foreground">{s.skill}</span> —{" "}
                  {s.level === "evidenced"
                    ? t("matching.evidencedLabel", { detail: s.detail ?? "" })
                    : s.level === "declared"
                      ? t("matching.declaredOnlyLabel")
                      : t("matching.missingSkillLabel")}
                </li>
              ))}
            </ul>
          </ScoreRow>
          <ScoreRow
            label={t("matching.language")}
            points={r.breakdown.language.points}
            max={r.breakdown.language.max}
          >
            <p className="mt-1 text-xs text-muted-foreground">{r.breakdown.language.note}</p>
          </ScoreRow>
          <ScoreRow
            label={t("matching.ecosystem")}
            points={r.breakdown.ecosystemAndCategory.points}
            max={r.breakdown.ecosystemAndCategory.max}
          >
            <p className="mt-1 text-xs text-muted-foreground">
              {r.breakdown.ecosystemAndCategory.note}
            </p>
          </ScoreRow>
          <ScoreRow
            label={t("matching.activityWindow")}
            points={r.breakdown.activityAndExperience.points}
            max={r.breakdown.activityAndExperience.max}
          >
            <p className="mt-1 text-xs text-muted-foreground">
              {r.breakdown.activityAndExperience.note}
            </p>
          </ScoreRow>
        </div>
      )}
    </Card>
  );
}

function ScoreRow({
  label,
  points,
  max,
  children,
}: {
  label: string;
  points: number;
  max: number;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {points} / {max}
        </span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-brand/80"
          style={{ width: `${(points / max) * 100}%` }}
        />
      </div>
      {children}
    </div>
  );
}
