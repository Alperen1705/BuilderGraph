import { NextResponse } from "next/server";
import { isDemoShowcaseEnabled } from "@/lib/auth/session";
import {
  getDevelopers,
  getFundingOpportunities,
  getHackathons,
  getProjects,
} from "@/lib/data";
import { ECOSYSTEMS } from "@/lib/ecosystems";

export async function GET() {
  const demoCookie = await isDemoShowcaseEnabled();
  const [devsRes, projsRes, oppsRes, hackathonsRes] = await Promise.all([
    getDevelopers({ includeDemo: true }),
    getProjects({ includeDemo: true }),
    getFundingOpportunities({ includeDemo: true }),
    getHackathons({ includeDemo: true }),
  ]);

  // Prefer real DB items; include demo showcase items when demo is toggled OR when real DB is empty so discovery works immediately.
  const showDemo =
    demoCookie ||
    (devsRes.realCount === 0 && projsRes.realCount === 0 && oppsRes.realCount === 0);

  const developers = devsRes.developers
    .filter((d) => showDemo || d.source !== "demo")
    .slice(0, 40)
    .map((d) => ({
      username: d.username,
      name: d.name,
      avatarUrl: d.avatarUrl,
      ecosystems: d.ecosystems,
      skills: d.inferredSkills.slice(0, 3).map((s) => s.name),
      isDemo: d.source === "demo",
    }));

  const projects = projsRes.projects
    .filter((p) => showDemo || p.source !== "demo")
    .slice(0, 40)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      ecosystem: p.ecosystem,
      isDemo: p.source === "demo",
    }));

  const opportunities = oppsRes.opportunities
    .filter((o) => showDemo || o.source !== "demo")
    .slice(0, 40)
    .map((o) => ({
      slug: o.slug,
      title: o.title,
      providerName: o.providerName,
      fundingType: o.fundingType,
      currency: o.currency,
      maxAmount: o.maxAmount,
      isDemo: o.source === "demo",
    }));

  const hackathons = hackathonsRes.hackathons
    .filter((h) => showDemo || h.source !== "demo")
    .slice(0, 30)
    .map((h) => ({
      slug: h.slug,
      name: h.name,
      ecosystem: h.ecosystem,
      organizer: h.organizer,
      status: h.status,
      isDemo: h.source === "demo",
    }));

  const ecosystems = ECOSYSTEMS.map((e) => ({
    slug: e.slug,
    name: e.name,
    short: e.slug.toUpperCase(),
    description: e.active ? "Active" : "Indexed",
  }));

  return NextResponse.json({ developers, projects, opportunities, hackathons, ecosystems });
}
