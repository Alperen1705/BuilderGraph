import type { MetadataRoute } from "next";
import { getDevelopers, getFundingOpportunities, getProjects } from "@/lib/data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const [{ developers }, { projects }, { opportunities }] = await Promise.all([
    getDevelopers({ includeDemo: true }),
    getProjects({ includeDemo: true }),
    getFundingOpportunities({ includeDemo: true }),
  ]);

  const staticRoutes = [
    "",
    "/dashboard",
    "/developers",
    "/projects",
    "/teams",
    "/graph",
    "/matching",
    "/funding",
    "/funding/supported",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  const devRoutes = developers.map((d) => ({
    url: `${baseUrl}/developers/${d.username}`,
    lastModified: d.lastActiveAt ? new Date(d.lastActiveAt) : new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const projRoutes = projects.map((p) => ({
    url: `${baseUrl}/projects/${p.slug}`,
    lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const oppRoutes = opportunities.map((o) => ({
    url: `${baseUrl}/funding/${o.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [...staticRoutes, ...devRoutes, ...projRoutes, ...oppRoutes];
}
