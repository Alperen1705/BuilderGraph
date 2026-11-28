import { ECOSYSTEMS } from "@/lib/ecosystems";
import type { Developer, Project } from "@/lib/types";

/** Slim, serializable graph model derived strictly from real developer & project relationships. */

export interface GraphDev {
  username: string;
  name: string;
  avatarUrl: string | null;
  ecosystems: string[];
  projectCount: number;
}

export interface GraphProject {
  slug: string;
  name: string;
  category: string;
  ecosystem: string;
  contributorCount: number;
}

export interface GraphEcosystemHub {
  slug: string;
  name: string;
  color: string;
  projectCount: number;
}

export interface GraphLink {
  developer: string;
  project: string;
  commits: number;
  role: string;
}

export interface SharedLink {
  a: string;
  b: string;
  developers: string[];
}

export interface DevCollabLink {
  devA: string;
  devB: string;
  sharedProjects: string[];
}

export interface GraphModel {
  ecosystems: GraphEcosystemHub[];
  developers: GraphDev[];
  projects: GraphProject[];
  links: GraphLink[];
  shared: SharedLink[];
  collaborations: DevCollabLink[];
}

export function buildGraphModel(developers: Developer[], projects: Project[]): GraphModel {
  const slugs = new Set(projects.map((p) => p.slug));
  const links: GraphLink[] = [];
  const seenPairs = new Set<string>();

  for (const d of developers) {
    for (const c of d.contributions) {
      if (c.projectSlug && slugs.has(c.projectSlug)) {
        const key = `${d.username}:${c.projectSlug}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          links.push({
            developer: d.username,
            project: c.projectSlug,
            commits: c.commits,
            role: c.role,
          });
        }
      }
    }
  }

  // Also include contributor links stored on projects if not yet in developer.contributions
  const devSet = new Set(developers.map((d) => d.username));
  for (const p of projects) {
    for (const handle of p.contributors) {
      const key = `${handle}:${p.slug}`;
      if (devSet.has(handle) && !seenPairs.has(key)) {
        seenPairs.add(key);
        links.push({ developer: handle, project: p.slug, commits: 1, role: "Contributor" });
      }
    }
  }

  const byProject = new Map<string, string[]>();
  for (const l of links) {
    byProject.set(l.project, [...(byProject.get(l.project) ?? []), l.developer]);
  }

  const shared: SharedLink[] = [];
  const slugList = [...byProject.keys()];
  for (let i = 0; i < slugList.length; i++) {
    for (let j = i + 1; j < slugList.length; j++) {
      const a = slugList[i]!;
      const b = slugList[j]!;
      const common = byProject.get(a)!.filter((u) => byProject.get(b)!.includes(u));
      if (common.length > 0) shared.push({ a, b, developers: common });
    }
  }

  // Pairwise developer collaborations derived strictly from shared tracked projects
  const byDev = new Map<string, string[]>();
  for (const l of links) {
    byDev.set(l.developer, [...(byDev.get(l.developer) ?? []), l.project]);
  }
  const collaborations: DevCollabLink[] = [];
  const devHandles = [...byDev.keys()].sort();
  for (let i = 0; i < devHandles.length; i++) {
    for (let j = i + 1; j < devHandles.length; j++) {
      const devA = devHandles[i]!;
      const devB = devHandles[j]!;
      const sharedProjects = byDev.get(devA)!.filter((s) => byDev.get(devB)!.includes(s));
      if (sharedProjects.length > 0) {
        collaborations.push({ devA, devB, sharedProjects });
      }
    }
  }

  const linkedDevs = new Set(links.map((l) => l.developer));
  const linkedProjs = projects.filter((p) => (byProject.get(p.slug)?.length ?? 0) > 0 || links.length === 0);

  const ecoCounts = new Map<string, number>();
  for (const p of linkedProjs) {
    ecoCounts.set(p.ecosystem, (ecoCounts.get(p.ecosystem) ?? 0) + 1);
  }
  const ecosystems: GraphEcosystemHub[] = [...ecoCounts.entries()].map(([slug, count]) => {
    const meta = ECOSYSTEMS.find((e) => e.slug === slug);
    return {
      slug,
      name: meta?.name ?? slug,
      color: meta?.color ?? "#38bdf8",
      projectCount: count,
    };
  });

  return {
    ecosystems,
    developers: developers
      .filter((d) => linkedDevs.has(d.username))
      .map((d) => ({
        username: d.username,
        name: d.name,
        avatarUrl: d.avatarUrl,
        ecosystems: d.ecosystems,
        projectCount: links.filter((l) => l.developer === d.username).length,
      })),
    projects: linkedProjs.map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      ecosystem: p.ecosystem,
      contributorCount: byProject.get(p.slug)?.length ?? 0,
    })),
    links,
    shared,
    collaborations,
  };
}
