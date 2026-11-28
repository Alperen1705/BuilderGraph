import type { Project } from "@/lib/types";

export type HealthCategory = "excellent" | "healthy" | "moderate" | "low_activity";

export interface HealthFactor {
  key:
    | "commitVelocity"
    | "contributorBreadth"
    | "updateRecency"
    | "repoFreshness"
    | "documentation";
  points: number;
  maxPoints: number;
  detail: string;
}

export interface ProjectHealthReport {
  score: number;
  category: HealthCategory;
  confidence: "high" | "moderate" | "limited";
  isStale: boolean;
  factors: HealthFactor[];
  /** Historical monthly health trajectory derived only when >=2 activity points exist */
  history: { month: string; score: number }[] | null;
}

/**
 * Explainable Project Health Score (0–100).
 *
 * IMPORTANT: Measures observable technical activity only (commit cadence,
 * contributor breadth, update recency, repository freshness). High activity
 * does NOT automatically equal high software quality or security.
 */
export function calculateProjectHealth(
  project: Project,
  nowMs: number = Date.now(),
): ProjectHealthReport {
  const totalCommits = project.activity.reduce((s, a) => s + a.commits, 0);
  const recentCommits = project.activity.slice(-2).reduce((s, a) => s + a.commits, 0);

  // 1. Commit Velocity (max 30 pts) — logarithmic curve so spam commits don't dominate
  const commitPoints =
    project.activity.length === 0
      ? 0
      : Math.min(30, Math.round(Math.log10(recentCommits + 1) * 12));

  // 2. Contributor Breadth (max 25 pts)
  const contribCount = project.contributors.length;
  const contribPoints = Math.min(25, contribCount * 6);

  // 3. Update Recency (max 20 pts)
  const latestUpdateIso = project.updates[0]?.date ?? project.updatedAt ?? null;
  let updatePoints = 0;
  let updateAgeDays: number | null = null;
  if (latestUpdateIso) {
    updateAgeDays = Math.max(0, (nowMs - new Date(latestUpdateIso).getTime()) / 86_400_000);
    if (updateAgeDays <= 14) updatePoints = 20;
    else if (updateAgeDays <= 30) updatePoints = 15;
    else if (updateAgeDays <= 90) updatePoints = 9;
    else updatePoints = 3;
  }

  // 4. Repository Freshness (max 15 pts)
  const syncIso = project.lastRepoSyncAt ?? project.updatedAt ?? null;
  let freshnessPoints = 0;
  let syncAgeDays: number | null = null;
  if (syncIso) {
    syncAgeDays = Math.max(0, (nowMs - new Date(syncIso).getTime()) / 86_400_000);
    if (syncAgeDays <= 30) freshnessPoints = 15;
    else if (syncAgeDays <= 90) freshnessPoints = 10;
    else freshnessPoints = 4;
  } else if (project.source === "demo" && recentCommits > 0) {
    freshnessPoints = 10;
  }

  // 5. Documentation & Stack Completeness (max 10 pts)
  const docSignals = [
    Boolean(project.about && project.about.length > 40),
    project.technologies.length > 0,
    Boolean(project.repoUrl),
    Boolean(project.website),
  ].filter(Boolean).length;
  const docPoints = Math.min(10, docSignals * 3);

  const score = Math.min(
    100,
    commitPoints + contribPoints + updatePoints + freshnessPoints + docPoints,
  );

  let category: HealthCategory = "low_activity";
  if (score >= 80) category = "excellent";
  else if (score >= 60) category = "healthy";
  else if (score >= 35) category = "moderate";

  const isStale =
    (updateAgeDays !== null && updateAgeDays > 90) ||
    (updateAgeDays === null && syncAgeDays !== null && syncAgeDays > 90) ||
    (project.activity.length === 0 && !latestUpdateIso);

  const signalCount = [
    project.activity.length >= 2,
    contribCount > 0,
    Boolean(latestUpdateIso),
    Boolean(project.repoUrl),
  ].filter(Boolean).length;

  const confidence =
    signalCount >= 3 ? "high" : signalCount >= 2 ? "moderate" : "limited";

  const history =
    project.activity.length >= 2
      ? project.activity.map((pt) => ({
          month: pt.month,
          score: Math.min(
            100,
            Math.round(Math.log10(pt.commits + 1) * 14) + contribPoints + docPoints,
          ),
        }))
      : null;

  return {
    score,
    category,
    confidence,
    isStale,
    factors: [
      {
        key: "commitVelocity",
        points: commitPoints,
        maxPoints: 30,
        detail: `${totalCommits} total · ${recentCommits} recent commits`,
      },
      {
        key: "contributorBreadth",
        points: contribPoints,
        maxPoints: 25,
        detail: `${contribCount} linked contributors`,
      },
      {
        key: "updateRecency",
        points: updatePoints,
        maxPoints: 20,
        detail:
          updateAgeDays !== null
            ? `Updated ${Math.round(updateAgeDays)}d ago`
            : "No update log",
      },
      {
        key: "repoFreshness",
        points: freshnessPoints,
        maxPoints: 15,
        detail:
          syncAgeDays !== null
            ? `Synced ${Math.round(syncAgeDays)}d ago`
            : "Not synced",
      },
      {
        key: "documentation",
        points: docPoints,
        maxPoints: 10,
        detail: `${docSignals}/4 metadata signals`,
      },
    ],
    history,
  };
}
