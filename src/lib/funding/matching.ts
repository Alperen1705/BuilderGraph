import type { FundingOpportunity, Project } from "@/lib/types";

export interface FundingFitResult {
  opportunity: FundingOpportunity;
  score: number;
  isExpired: boolean;
  matchedCriteria: string[];
  missingCriteria: string[];
  notes: string[];
}

/**
 * Computes explainable eligibility & fit between a Project and a FundingOpportunity.
 * Expired opportunities are flagged and never ranked as active matches.
 */
export function evaluateFundingFit(
  project: Project,
  opportunity: FundingOpportunity,
  nowMs: number = Date.now(),
): FundingFitResult {
  const isExpired = Boolean(
    opportunity.status === "closed" ||
      (opportunity.deadline && new Date(opportunity.deadline).getTime() < nowMs),
  );

  const matchedCriteria: string[] = [];
  const missingCriteria: string[] = [];
  const notes: string[] = [];
  let score = 0;

  // 1. Ecosystem match (40 pts)
  if (opportunity.ecosystems.includes(project.ecosystem)) {
    score += 40;
    matchedCriteria.push(`Ecosystem: ${project.ecosystem.toUpperCase()}`);
  } else {
    missingCriteria.push(
      `Ecosystem (${opportunity.ecosystems.map((e) => e.toUpperCase()).join(", ")})`,
    );
  }

  // 2. Category match (30 pts)
  if (
    opportunity.categories.some(
      (c) => c.toLowerCase() === project.category.toLowerCase(),
    )
  ) {
    score += 30;
    matchedCriteria.push(`Category: ${project.category}`);
  } else {
    missingCriteria.push(`Category (${opportunity.categories.join(", ")})`);
  }

  // 3. Stage alignment (20 pts)
  if (
    opportunity.requiredStage === "any" ||
    !project.stage ||
    opportunity.requiredStage === project.stage
  ) {
    score += 20;
    matchedCriteria.push(`Stage: ${opportunity.requiredStage}`);
  } else {
    score += 8;
    notes.push(
      `Program targets ${opportunity.requiredStage}; project is ${project.stage}.`,
    );
  }

  // 4. Open-source / Repo signal (10 pts)
  if (project.repoUrl) {
    score += 10;
    matchedCriteria.push("Public repository linked");
  } else {
    notes.push("Link a public GitHub repository to strengthen eligibility.");
  }

  if (!opportunity.isVerified || !opportunity.providerVerified) {
    notes.push("Unverified listing — verify official terms before applying.");
  }

  if (isExpired) {
    score = 0;
    notes.push("Deadline has passed or program is closed.");
  }

  return {
    opportunity,
    score: Math.min(100, score),
    isExpired,
    matchedCriteria,
    missingCriteria,
    notes,
  };
}
