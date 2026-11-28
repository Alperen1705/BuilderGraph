import type { Developer, DevelopmentStage, Project } from "@/lib/types";

export interface ProjectDiscoveryCriteria {
  ecosystem?: string;
  category?: string;
  stage?: DevelopmentStage | "any";
  technology?: string;
}

export interface DiscoveredProjectMatch {
  project: Project;
  teamDevelopers: Developer[];
  recentCommits: number;
  score: number;
  rationale: string[];
}

export function discoverGrantReadyProjects(
  projects: Project[],
  developers: Developer[],
  criteria: ProjectDiscoveryCriteria,
): DiscoveredProjectMatch[] {
  const devByUsername = new Map(developers.map((d) => [d.username.toLowerCase(), d]));
  const techNeedle = criteria.technology?.trim().toLowerCase() ?? "";

  return projects
    .map((project) => {
      let score = 0;
      const rationale: string[] = [];

      // 1. Ecosystem fit (35 pts)
      if (!criteria.ecosystem || project.ecosystem === criteria.ecosystem) {
        score += 35;
        rationale.push(`Builds on ${project.ecosystem}`);
      } else {
        return null; // Strict ecosystem filter when specified
      }

      // 2. Category fit (25 pts)
      if (!criteria.category) {
        score += 25;
      } else if (project.category.toLowerCase() === criteria.category.toLowerCase()) {
        score += 25;
        rationale.push(`${project.category} category match`);
      } else {
        score += 5;
      }

      // 3. Stage alignment (20 pts)
      const projStage = project.stage ?? "mvp";
      if (!criteria.stage || criteria.stage === "any" || projStage === criteria.stage) {
        score += 20;
        rationale.push(`Stage: ${projStage.toUpperCase()}`);
      } else {
        score += 8;
      }

      // 4. Technology & contextual contributor signals (20 pts)
      if (techNeedle) {
        const hasTech = project.technologies.some((t) => t.toLowerCase().includes(techNeedle));
        if (hasTech) {
          score += 10;
          rationale.push(`Uses ${criteria.technology}`);
        }
      } else {
        score += 8;
      }

      const teamDevelopers = project.contributors
        .map((u) => devByUsername.get(u.toLowerCase()))
        .filter((d): d is Developer => !!d);
      const recentCommits = project.activity.slice(-3).reduce((s, a) => s + a.commits, 0);

      if (teamDevelopers.length > 0) {
        score += Math.min(6, teamDevelopers.length * 2);
        rationale.push(`${teamDevelopers.length} tracked builder${teamDevelopers.length > 1 ? "s" : ""}`);
      }
      if (project.repoUrl) {
        score += 4;
        if (recentCommits > 0) {
          rationale.push(`${recentCommits} recent commits (contextual cadence signal)`);
        } else {
          rationale.push("Public GitHub repository linked");
        }
      }

      return {
        project,
        teamDevelopers,
        recentCommits,
        score: Math.min(100, Math.round(score)),
        rationale,
      };
    })
    .filter((x): x is DiscoveredProjectMatch => x !== null)
    .sort((a, b) => b.score - a.score);
}
