import { calculateProjectHealth } from "@/lib/project-health";
import type { Developer, Project } from "@/lib/types";

export interface ProjectRecommendation {
  project: Project;
  matchScore: number;
  skillMatchPercent: number;
  healthScore: number;
  reasons: string[];
  matchedTechnologies: string[];
}

/**
 * Rule-based Smart Project Recommendation engine for developers.
 * Never invents opaque scores; every point is backed by observable overlap.
 */
export function recommendProjectsForDeveloper(
  developer: Developer,
  projects: Project[],
  nowMs: number = Date.now(),
): ProjectRecommendation[] {
  const devLangs = new Set(developer.languages.map((l) => l.name.toLowerCase()));
  const devSkills = new Set([
    ...developer.declaredSkills.map((s) => s.toLowerCase()),
    ...developer.inferredSkills.map((s) => s.name.toLowerCase()),
  ]);
  const devAllTech = new Set([...devLangs, ...devSkills]);
  const devEcos = new Set(developer.ecosystems.map((e) => e.toLowerCase()));
  const alreadyContributed = new Set(
    developer.contributions.map((c) => c.projectSlug).filter(Boolean),
  );

  return projects
    .filter((p) => p.status !== "archived")
    .map((project) => {
      const reasons: string[] = [];
      let score = 0;

      // 1. Ecosystem alignment (35 pts)
      if (devEcos.has(project.ecosystem.toLowerCase())) {
        score += 35;
        reasons.push(`Matches your ${project.ecosystem.toUpperCase()} ecosystem`);
      }

      // 2. Technology & language overlap (45 pts)
      const projTechs = project.technologies;
      const matchedTechnologies = projTechs.filter((t) =>
        devAllTech.has(t.toLowerCase()),
      );
      const skillMatchPercent =
        projTechs.length > 0
          ? Math.round((matchedTechnologies.length / projTechs.length) * 100)
          : 0;

      if (matchedTechnologies.length > 0) {
        score += Math.min(45, matchedTechnologies.length * 15);
        reasons.push(`Tech match: ${matchedTechnologies.join(", ")}`);
      }

      // 3. Project activity & openness (20 pts)
      const health = calculateProjectHealth(project, nowMs);
      score += Math.round((health.score / 100) * 20);
      if (health.score >= 60) {
        reasons.push(`Active codebase (Health ${health.score}/100)`);
      }

      if (alreadyContributed.has(project.slug)) {
        reasons.push("You already contribute to this project");
      }

      return {
        project,
        matchScore: Math.min(100, score),
        skillMatchPercent,
        healthScore: health.score,
        reasons,
        matchedTechnologies,
      };
    })
    .filter((r) => r.matchScore > 15)
    .sort((a, b) => b.matchScore - a.matchScore || b.healthScore - a.healthScore);
}
