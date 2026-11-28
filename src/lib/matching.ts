import type { Developer, Project } from "@/lib/types";

/** Skills offered in the matching UI and Explorer filters. */
export const SKILL_OPTIONS = [
  "Rust",
  "Anchor",
  "TypeScript",
  "Solana",
  "DeFi",
  "Smart Contract Security",
  "Backend Development",
  "React",
  "Next.js",
  "Go",
  "Cryptography",
  "Wallet Integration",
  "Payments",
  "Governance",
  "Game Development",
  "DevOps",
] as const;

export const PROJECT_CATEGORIES = [
  "DeFi",
  "Infrastructure",
  "Wallet",
  "Security",
  "Payments",
  "Governance",
  "Gaming",
  "NFT",
  "Developer Tools",
] as const;

export const MATCH_WEIGHTS = {
  skills: 50,
  language: 15,
  ecosystemAndCategory: 20,
  activityAndExperience: 15,
} as const;

const norm = (s: string) => s.trim().toLowerCase();

export type SkillEvidence = "evidenced" | "declared" | "none";

export function skillEvidence(dev: Developer, skill: string): { level: SkillEvidence; detail?: string } {
  const s = norm(skill);
  const inferred = dev.inferredSkills.find((i) => norm(i.name) === s);
  if (inferred) return { level: "evidenced", detail: inferred.evidence };
  const lang = dev.languages.find((l) => norm(l.name) === s && l.percent >= 10);
  if (lang) return { level: "evidenced", detail: `${lang.percent}% of analyzed code bytes` };
  if (dev.declaredSkills.some((d) => norm(d) === s)) {
    return { level: "declared", detail: "Self-declared, not verified" };
  }
  return { level: "none" };
}

export function developerSkillNames(dev: Developer): string[] {
  return [...new Set([...dev.declaredSkills, ...dev.inferredSkills.map((i) => i.name)])];
}

export type ExperienceLevel = "any" | "1_project" | "2_projects";

export interface MatchRequest {
  skills: string[];
  ecosystem?: string;
  language?: string;
  category?: string;
  experience?: ExperienceLevel;
  activityDays?: number;
}

export interface MatchBreakdown {
  skills: {
    points: number;
    max: number;
    perSkill: { skill: string; level: SkillEvidence; detail?: string }[];
  };
  language: { points: number; max: number; note: string };
  ecosystemAndCategory: { points: number; max: number; note: string };
  activityAndExperience: { points: number; max: number; note: string };
}

export interface MatchResult {
  developer: Developer;
  score: number;
  breakdown: MatchBreakdown;
  reasons: string[];
  missing: string[];
}

const DAY = 86_400_000;
const round = (n: number) => Math.round(n * 10) / 10;

export function scoreDeveloper(
  dev: Developer,
  req: MatchRequest,
  projectCategoryBySlug: Record<string, string> = {},
  now: number = Date.now(),
): MatchResult {
  const reasons: string[] = [];

  // 1. Technical skills (50 pts)
  const perSkill = req.skills.map((skill) => ({ skill, ...skillEvidence(dev, skill) }));
  const skillRatio =
    perSkill.length === 0
      ? 1
      : perSkill.reduce(
          (sum, p) => sum + (p.level === "evidenced" ? 1 : p.level === "declared" ? 0.6 : 0),
          0,
        ) / perSkill.length;
  const skillPoints = round(skillRatio * MATCH_WEIGHTS.skills);
  const evidencedNames = perSkill.filter((p) => p.level === "evidenced").map((p) => p.skill);
  if (evidencedNames.length > 0) {
    reasons.push(`GitHub-backed skills: ${evidencedNames.join(", ")}`);
  }

  // 2. Programming language (15 pts)
  let langPoints: number = MATCH_WEIGHTS.language;
  let langNote = "No specific language filter";
  if (req.language) {
    const langMatch = dev.languages.find((l) => norm(l.name) === norm(req.language!));
    if (langMatch) {
      langPoints = langMatch.percent >= 25 ? 15 : 10;
      langNote = `${langMatch.name} (${langMatch.percent}% of analyzed code)`;
      reasons.push(langNote);
    } else if (dev.declaredSkills.some((s) => norm(s) === norm(req.language!))) {
      langPoints = 7.5;
      langNote = `${req.language} (self-declared)`;
    } else {
      langPoints = 0;
      langNote = `No ${req.language} repositories found`;
    }
  }

  // 3. Ecosystem + Category (20 pts)
  let ecoCatPoints = 0;
  const ecoNotes: string[] = [];
  if (req.ecosystem) {
    if (dev.ecosystems.includes(req.ecosystem)) {
      ecoCatPoints += 12;
      ecoNotes.push(`${req.ecosystem} ecosystem`);
      reasons.push(`Active in ${req.ecosystem}`);
    } else {
      ecoNotes.push(`No ${req.ecosystem} tag`);
    }
  } else {
    ecoCatPoints += 12;
  }

  if (req.category) {
    const hasCat = dev.contributions.some(
      (c) => c.projectSlug && norm(projectCategoryBySlug[c.projectSlug] ?? "") === norm(req.category!),
    );
    if (hasCat) {
      ecoCatPoints += 8;
      ecoNotes.push(`Contributed to ${req.category} projects`);
      reasons.push(`Prior ${req.category} project contributions`);
    } else if (developerSkillNames(dev).some((s) => norm(s) === norm(req.category!))) {
      ecoCatPoints += 5;
      ecoNotes.push(`${req.category} domain familiarity`);
    } else {
      ecoNotes.push(`No prior ${req.category} project linked`);
    }
  } else {
    ecoCatPoints += 8;
  }

  // 4. Activity & Experience indicators (15 pts)
  const ageDays = dev.lastActiveAt ? (now - new Date(dev.lastActiveAt).getTime()) / DAY : Infinity;
  const recencyPts = ageDays <= 14 ? 8 : ageDays <= 30 ? 6.5 : ageDays <= 90 ? 4 : 0;
  const expPts =
    dev.contributions.length >= 2 || dev.publicRepos >= 20
      ? 7
      : dev.contributions.length >= 1 || dev.publicRepos >= 5
        ? 4.5
        : 1.5;
  const actExpPoints = round(recencyPts + expPts);
  const actNote = `${dev.contributions.length} linked projects · ${dev.publicRepos} public repos`;
  if (ageDays <= 30) reasons.push("Active within the last 30 days");

  const breakdown: MatchBreakdown = {
    skills: { points: skillPoints, max: MATCH_WEIGHTS.skills, perSkill },
    language: { points: round(langPoints), max: MATCH_WEIGHTS.language, note: langNote },
    ecosystemAndCategory: {
      points: round(ecoCatPoints),
      max: MATCH_WEIGHTS.ecosystemAndCategory,
      note: ecoNotes.join(" · ") || "General fit",
    },
    activityAndExperience: {
      points: actExpPoints,
      max: MATCH_WEIGHTS.activityAndExperience,
      note: actNote,
    },
  };

  const score = Math.round(
    breakdown.skills.points +
      breakdown.language.points +
      breakdown.ecosystemAndCategory.points +
      breakdown.activityAndExperience.points,
  );

  return {
    developer: dev,
    score,
    breakdown,
    reasons,
    missing: perSkill.filter((p) => p.level === "none").map((p) => p.skill),
  };
}

export function matchDevelopers(
  devs: Developer[],
  req: MatchRequest,
  projects: Project[] = [],
  now: number = Date.now(),
): MatchResult[] {
  if (req.skills.length === 0 && !req.language) return [];
  const catMap = Object.fromEntries(projects.map((p) => [p.slug, p.category]));

  return devs
    .filter((d) => {
      if (req.activityDays && req.activityDays > 0) {
        if (!d.lastActiveAt) return false;
        const age = (now - new Date(d.lastActiveAt).getTime()) / DAY;
        if (age > req.activityDays) return false;
      }
      if (req.experience === "1_project") {
        if (d.contributions.length < 1 && d.publicRepos < 5) return false;
      }
      if (req.experience === "2_projects") {
        if (d.contributions.length < 2 && d.publicRepos < 15) return false;
      }
      return true;
    })
    .map((d) => scoreDeveloper(d, req, catMap, now))
    .filter((r) => {
      if (req.skills.length > 0 && r.missing.length === req.skills.length) return false;
      if (req.language && r.breakdown.language.points === 0 && req.skills.length === 0) return false;
      return r.score >= 15;
    })
    .sort((a, b) => b.score - a.score);
}
