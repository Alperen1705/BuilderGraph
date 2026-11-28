import type { Developer } from "@/lib/types";

export type ReputationCategory =
  | "emerging"
  | "active_builder"
  | "core_contributor"
  | "ecosystem_pillar";

export interface ReputationFactor {
  key:
    | "repositories"
    | "maintenance"
    | "contributions"
    | "projectDiversity"
    | "technologies"
    | "ecosystems";
  points: number;
  maxPoints: number;
  detail: string;
  source: "github" | "user_provided" | "demo" | "estimated";
}

export interface ReputationReport {
  /** 0–100 transparent heuristic score */
  score: number;
  category: ReputationCategory;
  /** True when the score is derived from demo or unverified self-reported data */
  isEstimated: boolean;
  isDemo: boolean;
  /** Confidence level based on how many public signals are present */
  dataCompleteness: "high" | "moderate" | "limited";
  factors: ReputationFactor[];
  /** Only populated when >= 2 historical data points exist */
  history: { period: string; score: number }[] | null;
}

/**
 * Transparent, deterministic Developer Reputation calculation.
 *
 * Design principles:
 * - Does NOT equate raw commit count with engineering quality (uses logarithmic / capped curves).
 * - Does NOT give excessive weight to GitHub stars.
 * - Handles missing data fairly without penalizing developers who haven't linked GitHub.
 * - Clearly marks demo/self-reported profiles as Estimated / Demo Data.
 */
export function calculateDeveloperReputation(
  dev: Developer,
  nowMs: number = Date.now(),
): ReputationReport {
  const isDemo = dev.source === "demo";
  const hasGithub = Boolean(dev.githubSyncedAt || dev.source === "github");
  const primarySource: ReputationFactor["source"] = isDemo
    ? "demo"
    : hasGithub
      ? "github"
      : "estimated";

  // 1. Public Repositories (max 15 pts) — capped so repo spam doesn't inflate score
  const repoCount = Math.max(dev.publicRepos, dev.repositories.length);
  const repoPoints = Math.min(15, Math.round(Math.log2(repoCount + 1) * 3));

  // 2. Maintenance & Recency Activity (max 20 pts)
  let maintenancePoints = 0;
  let maintenanceDetail = "No recent activity timestamp";
  if (dev.lastActiveAt) {
    const daysAgo = Math.max(0, (nowMs - new Date(dev.lastActiveAt).getTime()) / 86_400_000);
    if (daysAgo <= 7) {
      maintenancePoints = 20;
      maintenanceDetail = "Active within last 7 days";
    } else if (daysAgo <= 30) {
      maintenancePoints = 16;
      maintenanceDetail = "Active within last 30 days";
    } else if (daysAgo <= 90) {
      maintenancePoints = 10;
      maintenanceDetail = "Active within last 90 days";
    } else {
      maintenancePoints = 4;
      maintenanceDetail = "Last active > 90 days ago";
    }
  }

  // 3. Public Commits & PRs (max 20 pts) — logarithmic cap so high-commit bots don't dominate
  const totalCommits = dev.contributions.reduce((s, c) => s + c.commits, 0);
  const totalPrs = dev.contributions.reduce((s, c) => s + c.pullRequests, 0);
  const commitPart = Math.min(12, Math.round(Math.log10(totalCommits + 1) * 4.5));
  const prPart = Math.min(8, Math.round(Math.log2(totalPrs + 1) * 1.5));
  const contribPoints = commitPart + prPart;

  // 4. Project Participation & Diversity (max 20 pts)
  const trackedProjects = new Set(
    dev.contributions.map((c) => c.projectSlug).filter(Boolean),
  ).size;
  const totalContributedRepos = dev.contributions.length;
  const diversityPoints = Math.min(20, trackedProjects * 5 + Math.min(5, totalContributedRepos * 2));

  // 5. Technologies & Evidenced Skills (max 15 pts)
  const evidencedCount = dev.inferredSkills.length + dev.languages.length;
  const declaredCount = dev.declaredSkills.length;
  const techPoints = Math.min(
    15,
    Math.min(11, evidencedCount * 2) + Math.min(4, declaredCount),
  );

  // 6. Ecosystem Affiliations (max 10 pts)
  const ecoCount = dev.ecosystems.length;
  const ecoPoints = Math.min(10, ecoCount * 4);

  const score = Math.min(
    100,
    repoPoints +
      maintenancePoints +
      contribPoints +
      diversityPoints +
      techPoints +
      ecoPoints,
  );

  let category: ReputationCategory = "emerging";
  if (score >= 80) category = "ecosystem_pillar";
  else if (score >= 60) category = "core_contributor";
  else if (score >= 35) category = "active_builder";

  const factors: ReputationFactor[] = [
    {
      key: "repositories",
      points: repoPoints,
      maxPoints: 15,
      detail: `${repoCount} public repositories`,
      source: primarySource,
    },
    {
      key: "maintenance",
      points: maintenancePoints,
      maxPoints: 20,
      detail: maintenanceDetail,
      source: primarySource,
    },
    {
      key: "contributions",
      points: contribPoints,
      maxPoints: 20,
      detail: `${totalCommits} commits · ${totalPrs} PRs (capped curve)`,
      source: primarySource,
    },
    {
      key: "projectDiversity",
      points: diversityPoints,
      maxPoints: 20,
      detail: `${trackedProjects} tracked projects · ${totalContributedRepos} repos`,
      source: primarySource,
    },
    {
      key: "technologies",
      points: techPoints,
      maxPoints: 15,
      detail: `${dev.inferredSkills.length} evidenced · ${declaredCount} self-reported`,
      source: dev.inferredSkills.length > 0 ? primarySource : "user_provided",
    },
    {
      key: "ecosystems",
      points: ecoPoints,
      maxPoints: 10,
      detail: dev.ecosystems.length > 0 ? dev.ecosystems.join(", ") : "None specified",
      source: dev.ecosystems.length > 0 ? primarySource : "user_provided",
    },
  ];

  const signalsPresent = [
    repoCount > 0,
    Boolean(dev.lastActiveAt),
    totalCommits > 0,
    dev.inferredSkills.length > 0,
    dev.ecosystems.length > 0,
  ].filter(Boolean).length;

  const dataCompleteness =
    signalsPresent >= 4 ? "high" : signalsPresent >= 2 ? "moderate" : "limited";

  return {
    score,
    category,
    isEstimated: isDemo || !hasGithub,
    isDemo,
    dataCompleteness,
    factors,
    // Only include history if we have multiple dated contribution snapshots
    history: null,
  };
}
