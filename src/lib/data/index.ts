import "server-only";

import { cache } from "react";
import { getCurrentUser, isDemoShowcaseEnabled } from "@/lib/auth/session";
import { DEMO_DEVELOPERS, DEMO_PROJECTS } from "@/lib/demo/data";
import {
  DEMO_FUNDING_OPPORTUNITIES,
  DEMO_FUNDING_RECORDS,
} from "@/lib/demo/funding-demo";
import { DEMO_HACKATHON_PROJECTS, DEMO_HACKATHONS } from "@/lib/demo/hackathons-demo";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { readLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityPoint,
  AuthUser,
  DataSource,
  Developer,
  Ecosystem,
  FundingApplication,
  FundingOpportunity,
  FundingProvider,
  Hackathon,
  HackathonProject,
  ModerationReport,
  Project,
  ProjectFundingRecord,
} from "@/lib/types";
import {
  fetchDevelopersFromSupabase,
  fetchFundingOpportunitiesFromSupabase,
  fetchFundingRecordsFromSupabase,
  fetchModerationReportsFromSupabase,
  fetchMyApplicationsFromSupabase,
  fetchOwnDeveloperFromSupabase,
  fetchOwnFundingProvidersFromSupabase,
  fetchProjectsFromSupabase,
  fetchProviderApplicationsFromSupabase,
} from "./supabase-source";

export const getEcosystems = cache(async (): Promise<Ecosystem[]> => {
  if (isSupabaseConfigured()) {
    try {
      const sb = await createClient();
      if (sb) {
        const { data } = await sb
          .from("ecosystems")
          .select("slug, name, color, is_active")
          .order("is_active", { ascending: false });
        if (data && data.length > 0) {
          return data.map((e) => ({
            slug: e.slug as string,
            name: e.name as string,
            color: (e.color as string | null) ?? "#7c8cff",
            active: Boolean(e.is_active),
          }));
        }
      }
    } catch {
      // Fall back to default chain registry
    }
  }
  return ECOSYSTEMS;
});

function sanitizePublicDeveloper(d: Developer): Developer {
  return {
    ...d,
    location: d.showLocation && d.location ? d.location : undefined,
  };
}

export async function getDevelopers(opts?: { includeDemo?: boolean }): Promise<{
  developers: Developer[];
  realCount: number;
  demoEnabled: boolean;
  source: DataSource;
}> {
  const demoEnabled = opts?.includeDemo ?? (await isDemoShowcaseEnabled());

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    const real = sb ? await fetchDevelopersFromSupabase(sb) : [];
    const list = demoEnabled
      ? [
          ...real,
          ...DEMO_DEVELOPERS.filter(
            (dm) => !real.some((r) => r.username.toLowerCase() === dm.username.toLowerCase()),
          ),
        ]
      : real;
    return { developers: list, realCount: real.length, demoEnabled, source: "supabase" };
  }

  const db = readLocalDb();
  const userCreatedMap = new Map(db.users.map((u) => [u.id, u.createdAt]));
  const real = db.developers
    .filter((d) => d.source !== "demo" && d.isPublic !== false)
    .map((d) =>
      sanitizePublicDeveloper({
        ...d,
        createdAt: d.createdAt ?? (d.userId ? userCreatedMap.get(d.userId) ?? null : null),
      }),
    );
  const seededDemo = db.developers
    .filter((d) => d.source === "demo" && d.isPublic !== false)
    .map(sanitizePublicDeveloper);
  const demoPool = [
    ...seededDemo,
    ...DEMO_DEVELOPERS.filter(
      (dm) => !seededDemo.some((sd) => sd.username.toLowerCase() === dm.username.toLowerCase()),
    ),
  ];
  const list = demoEnabled
    ? [
        ...real,
        ...demoPool.filter(
          (dm) => !real.some((r) => r.username.toLowerCase() === dm.username.toLowerCase()),
        ),
      ]
    : real;
  return { developers: list, realCount: real.length, demoEnabled, source: "local" };
}

export async function getOwnDeveloperProfile(userId: string): Promise<Developer | null> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return null;
    return fetchOwnDeveloperFromSupabase(sb, userId);
  }
  const db = readLocalDb();
  return db.developers.find((d) => d.userId === userId) ?? null;
}

export async function getDeveloper(username: string): Promise<Developer | null> {
  const viewer = await getCurrentUser();
  const needle = username.toLowerCase();

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (sb) {
      if (viewer) {
        const own = await fetchOwnDeveloperFromSupabase(sb, viewer.id);
        if (own && own.username.toLowerCase() === needle) return own;
      }
      const list = await fetchDevelopersFromSupabase(sb);
      const hit = list.find((d) => d.username.toLowerCase() === needle);
      if (hit) return hit;
    }
  } else {
    const db = readLocalDb();
    const hit = db.developers.find((d) => d.username.toLowerCase() === needle);
    if (hit) {
      if (hit.isPublic !== false || (viewer && hit.userId === viewer.id)) {
        return viewer && hit.userId === viewer.id ? hit : sanitizePublicDeveloper(hit);
      }
    }
  }

  // Allow inspecting explicit demo showcase profiles (always badged as Demo Showcase)
  const demoHit = DEMO_DEVELOPERS.find((d) => d.username.toLowerCase() === needle);
  if (demoHit) return demoHit;

  return null;
}

export async function getProjects(opts?: { includeDemo?: boolean }): Promise<{
  projects: Project[];
  realCount: number;
  demoEnabled: boolean;
  source: DataSource;
}> {
  const demoEnabled = opts?.includeDemo ?? (await isDemoShowcaseEnabled());

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    const real = sb ? await fetchProjectsFromSupabase(sb) : [];
    const list = demoEnabled
      ? [...real, ...DEMO_PROJECTS.filter((dm) => !real.some((r) => r.slug === dm.slug))]
      : real;
    return { projects: list, realCount: real.length, demoEnabled, source: "supabase" };
  }

  const db = readLocalDb();
  const real = db.projects.filter((p) => p.source !== "demo");
  const seededDemo = db.projects.filter((p) => p.source === "demo");
  const demoPool = [
    ...seededDemo,
    ...DEMO_PROJECTS.filter((dm) => !seededDemo.some((sp) => sp.slug === dm.slug)),
  ];
  const list = demoEnabled
    ? [...real, ...demoPool.filter((dm) => !real.some((r) => r.slug === dm.slug))]
    : real;
  return { projects: list, realCount: real.length, demoEnabled, source: "local" };
}

export async function getUserOwnedProjects(userId: string): Promise<Project[]> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return [];
    const all = await fetchProjectsFromSupabase(sb);
    return all.filter((p) => p.ownerUserId === userId);
  }
  const db = readLocalDb();
  return db.projects.filter((p) => p.ownerUserId === userId);
}

export async function getProject(slug: string): Promise<Project | null> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (sb) {
      const all = await fetchProjectsFromSupabase(sb);
      const hit = all.find((p) => p.slug === slug);
      if (hit) return hit;
    }
  } else {
    const db = readLocalDb();
    const hit = db.projects.find((p) => p.slug === slug);
    if (hit) return hit;
  }

  const demoHit = DEMO_PROJECTS.find((p) => p.slug === slug);
  return demoHit ?? null;
}

export async function getDashboardData() {
  const demoEnabled = await isDemoShowcaseEnabled();
  const viewer = await getCurrentUser();
  const [
    { developers, source: devSource },
    { projects },
    ecosystems,
    { opportunities },
    { records: fundingRecords },
  ] = await Promise.all([
    getDevelopers({ includeDemo: demoEnabled }),
    getProjects({ includeDemo: demoEnabled }),
    getEcosystems(),
    getFundingOpportunities({ includeDemo: demoEnabled }),
    getSupportedFundingRecords({ includeDemo: demoEnabled, viewerUserId: viewer?.id ?? null }),
  ]);

  let activeApplicationsCount = 0;
  if (isSupabaseConfigured()) {
    try {
      const sb = await createClient();
      if (sb) {
        const { count } = await sb
          .from("funding_applications")
          .select("id", { count: "exact", head: true })
          .in("status", ["submitted", "under_review", "approved", "funded"]);
        activeApplicationsCount = count ?? 0;
      }
    } catch {
      activeApplicationsCount = 0;
    }
  } else {
    const db = readLocalDb();
    activeApplicationsCount = db.fundingApplications.filter((a) =>
      ["submitted", "under_review", "approved", "funded"].includes(a.status),
    ).length;
  }

  const syncTimestamps: string[] = [];
  for (const d of developers) {
    if (d.githubSyncedAt) syncTimestamps.push(d.githubSyncedAt);
  }
  for (const p of projects) {
    if (p.lastRepoSyncAt) syncTimestamps.push(p.lastRepoSyncAt);
  }
  syncTimestamps.sort((a, b) => b.localeCompare(a));
  const lastSyncedAt = syncTimestamps[0] ?? null;

  const monthly = new Map<string, number>();
  for (const p of projects) {
    for (const a of p.activity) {
      monthly.set(a.month, (monthly.get(a.month) ?? 0) + a.commits);
    }
  }
  const activity: ActivityPoint[] = [...monthly.entries()].map(([month, commits]) => ({
    month,
    commits,
  }));

  const thirtyDays = 30 * 86_400_000;
  const now = Date.now();
  const activeContributors = developers.filter(
    (d) => d.lastActiveAt && now - new Date(d.lastActiveAt).getTime() < thirtyDays,
  );

  const distribution = ecosystems
    .map((e) => ({
      slug: e.slug,
      name: e.name,
      color: e.color,
      projects: projects.filter((p) => p.ecosystem === e.slug).length,
      developers: developers.filter((d) => d.ecosystems.includes(e.slug)).length,
    }))
    .filter((e) => e.projects > 0 || e.developers > 0);

  const openOpportunities = opportunities.filter((o) => o.status === "open");
  const openFundingCount = openOpportunities.length;

  return {
    source: devSource,
    demoEnabled,
    generatedAt: now,
    lastSyncedAt,
    developers,
    projects,
    ecosystems,
    opportunities,
    fundingRecords,
    activeApplicationsCount,
    totalDevelopers: developers.length,
    trackedProjects: projects.length,
    activeContributors: activeContributors.length,
    supportedEcosystems: ecosystems.filter((e) => e.active).length,
    totalEcosystems: ecosystems.length,
    openFundingCount,
    openOpportunities: openOpportunities.slice(0, 5),
    recentDevelopers: [...developers]
      .sort((a, b) => (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? ""))
      .slice(0, 5),
    trendingProjects: [...projects]
      .map((p) => ({ project: p, delta: trend(p) }))
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 5),
    activity,
    distribution,
  };
}

function trend(p: Project): number {
  const a = p.activity;
  if (a.length < 2) return 0;
  const prev = a[a.length - 2]!.commits;
  const last = a[a.length - 1]!.commits;
  return prev === 0 ? last : ((last - prev) / prev) * 100;
}

/* -------------------------------------------------------------------------- */
/* Funding Data Access                                                        */
/* -------------------------------------------------------------------------- */

export async function getFundingOpportunities(opts?: { includeDemo?: boolean }): Promise<{
  opportunities: FundingOpportunity[];
  realCount: number;
  demoEnabled: boolean;
  source: DataSource;
}> {
  const demoEnabled = opts?.includeDemo ?? (await isDemoShowcaseEnabled());

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    const real = sb ? await fetchFundingOpportunitiesFromSupabase(sb) : [];
    const list = demoEnabled
      ? [
          ...real,
          ...DEMO_FUNDING_OPPORTUNITIES.filter((dm) => !real.some((r) => r.slug === dm.slug)),
        ]
      : real;
    return { opportunities: list, realCount: real.length, demoEnabled, source: "supabase" };
  }

  const db = readLocalDb();
  const real = db.fundingOpportunities.filter((o) => o.source !== "demo");
  const seededDemo = db.fundingOpportunities.filter((o) => o.source === "demo");
  const demoPool = [
    ...seededDemo,
    ...DEMO_FUNDING_OPPORTUNITIES.filter((dm) => !seededDemo.some((so) => so.slug === dm.slug)),
  ];
  const list = demoEnabled
    ? [...real, ...demoPool.filter((dm) => !real.some((r) => r.slug === dm.slug))]
    : real;
  return { opportunities: list, realCount: real.length, demoEnabled, source: "local" };
}

export async function getFundingOpportunity(slug: string): Promise<FundingOpportunity | null> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (sb) {
      const all = await fetchFundingOpportunitiesFromSupabase(sb);
      const hit = all.find((o) => o.slug === slug || o.id === slug);
      if (hit) return hit;
    }
  } else {
    const db = readLocalDb();
    const hit = db.fundingOpportunities.find((o) => o.slug === slug || o.id === slug);
    if (hit) return hit;
  }

  return DEMO_FUNDING_OPPORTUNITIES.find((o) => o.slug === slug || o.id === slug) ?? null;
}

export async function getOwnFundingProviders(userId: string): Promise<FundingProvider[]> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return [];
    return fetchOwnFundingProvidersFromSupabase(sb, userId);
  }
  const db = readLocalDb();
  return db.fundingProviders.filter((p) => p.ownerUserId === userId);
}

export async function getMyFundingApplications(userId: string): Promise<FundingApplication[]> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return [];
    return fetchMyApplicationsFromSupabase(sb, userId);
  }
  const db = readLocalDb();
  return db.fundingApplications
    .filter((a) => a.applicantUserId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getFundingApplicationForViewer(
  appId: string,
  viewer: AuthUser,
): Promise<FundingApplication | null> {
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return null;
    const mine = await fetchMyApplicationsFromSupabase(sb, viewer.id);
    const ownHit = mine.find((a) => a.id === appId);
    if (ownHit) return ownHit;
    const providers = await fetchOwnFundingProvidersFromSupabase(sb, viewer.id);
    if (providers.length > 0 || viewer.role === "admin") {
      const opps = await fetchFundingOpportunitiesFromSupabase(sb);
      const myOppIds =
        viewer.role === "admin"
          ? opps.map((o) => o.id)
          : opps.filter((o) => providers.some((p) => p.id === o.providerId)).map((o) => o.id);
      const incoming = await fetchProviderApplicationsFromSupabase(sb, myOppIds);
      return incoming.find((a) => a.id === appId) ?? null;
    }
    return null;
  }

  const db = readLocalDb();
  const app = db.fundingApplications.find((a) => a.id === appId);
  if (!app) return null;
  if (app.applicantUserId === viewer.id || viewer.role === "admin") return app;
  if (app.status !== "draft") {
    const opp = db.fundingOpportunities.find((o) => o.id === app.opportunityId);
    const prov = opp ? db.fundingProviders.find((p) => p.id === opp.providerId) : null;
    if (prov && prov.ownerUserId === viewer.id) return app;
  }
  return null;
}

export async function getProviderWorkspace(user: AuthUser): Promise<{
  authorized: boolean;
  providers: FundingProvider[];
  opportunities: FundingOpportunity[];
  applications: FundingApplication[];
  fundedRecords: ProjectFundingRecord[];
  moderationReports: ModerationReport[];
}> {
  const providers = await getOwnFundingProviders(user.id);
  const authorized = user.role === "funding_provider" || user.role === "admin" || providers.length > 0;
  if (!authorized) {
    return {
      authorized: false,
      providers: [],
      opportunities: [],
      applications: [],
      fundedRecords: [],
      moderationReports: [],
    };
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) {
      return {
        authorized,
        providers,
        opportunities: [],
        applications: [],
        fundedRecords: [],
        moderationReports: [],
      };
    }
    const allOpps = await fetchFundingOpportunitiesFromSupabase(sb);
    const myOpps =
      user.role === "admin"
        ? allOpps
        : allOpps.filter((o) => providers.some((p) => p.id === o.providerId));
    const apps = await fetchProviderApplicationsFromSupabase(
      sb,
      myOpps.map((o) => o.id),
    );
    const allRecords = await fetchFundingRecordsFromSupabase(sb, user.id);
    const myRecords =
      user.role === "admin"
        ? allRecords
        : allRecords.filter((r) => providers.some((p) => p.id === r.providerId));
    const reports = user.role === "admin" ? await fetchModerationReportsFromSupabase(sb) : [];
    return {
      authorized,
      providers,
      opportunities: myOpps,
      applications: apps,
      fundedRecords: myRecords,
      moderationReports: reports,
    };
  }

  const db = readLocalDb();
  const myOpps =
    user.role === "admin"
      ? db.fundingOpportunities
      : db.fundingOpportunities.filter((o) => providers.some((p) => p.id === o.providerId));
  const oppIds = new Set(myOpps.map((o) => o.id));
  const apps = db.fundingApplications.filter(
    (a) => a.status !== "draft" && (user.role === "admin" || oppIds.has(a.opportunityId)),
  );
  const myRecords = db.fundingRecords.filter(
    (r) => user.role === "admin" || providers.some((p) => p.id === r.providerId),
  );
  const reports =
    user.role === "admin"
      ? db.moderationReports
      : db.moderationReports.filter((r) => r.reporterUserId === user.id);

  return {
    authorized,
    providers,
    opportunities: myOpps,
    applications: apps,
    fundedRecords: myRecords,
    moderationReports: reports,
  };
}

export async function getSupportedFundingRecords(opts?: {
  includeDemo?: boolean;
  projectSlug?: string;
  viewerUserId?: string | null;
  includeOwnerPrivate?: boolean;
}): Promise<{
  records: ProjectFundingRecord[];
  demoEnabled: boolean;
}> {
  const demoEnabled = opts?.includeDemo ?? (await isDemoShowcaseEnabled());
  const viewerId = opts?.viewerUserId ?? null;

  let real: ProjectFundingRecord[] = [];
  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (sb) {
      const rows = await fetchFundingRecordsFromSupabase(sb, viewerId);
      real = rows.filter((r) => r.ownerApprovedPublic || opts?.includeOwnerPrivate);
    }
  } else {
    const db = readLocalDb();
    real = db.fundingRecords
      .filter((r) => {
        if (r.ownerApprovedPublic) return true;
        if (!opts?.includeOwnerPrivate || !viewerId) return false;
        const proj = db.projects.find((p) => p.id === r.projectId || p.slug === r.projectSlug);
        return proj?.ownerUserId === viewerId;
      })
      .map((r) => {
        const proj = db.projects.find((p) => p.id === r.projectId || p.slug === r.projectSlug);
        const isOwner = !!viewerId && proj?.ownerUserId === viewerId;
        const canSeeExact = isOwner || r.discloseExactAmount;
        return {
          ...r,
          exactAmount: canSeeExact ? r.exactAmount : null,
          milestones: r.milestones.map((m) => ({
            ...m,
            amount: canSeeExact ? m.amount : null,
          })),
        };
      });
  }

  let combined = demoEnabled ? [...real, ...DEMO_FUNDING_RECORDS] : real;
  if (opts?.projectSlug) {
    combined = combined.filter((r) => r.projectSlug === opts.projectSlug);
  }
  return { records: combined, demoEnabled };
}

/* -------------------------------------------------------------------------- */
/* Hackathon Intelligence Data Access                                         */
/* -------------------------------------------------------------------------- */

export async function getHackathons(opts?: { includeDemo?: boolean }): Promise<{
  hackathons: Hackathon[];
  entries: HackathonProject[];
  demoEnabled: boolean;
}> {
  const demoEnabled = opts?.includeDemo ?? (await isDemoShowcaseEnabled());
  const db = readLocalDb();
  const realH = db.hackathons.filter((h) => h.source !== "demo");
  const realE = db.hackathonProjects.filter((e) => e.source !== "demo");

  const hackathons = demoEnabled
    ? [...realH, ...DEMO_HACKATHONS.filter((dm) => !realH.some((r) => r.slug === dm.slug))]
    : realH;
  const entries = demoEnabled
    ? [...realE, ...DEMO_HACKATHON_PROJECTS.filter((dm) => !realE.some((r) => r.id === dm.id))]
    : realE;

  return { hackathons, entries, demoEnabled };
}

export async function getHackathonBySlug(slug: string): Promise<{
  hackathon: Hackathon | null;
  entries: HackathonProject[];
}> {
  const { hackathons, entries } = await getHackathons({ includeDemo: true });
  const hackathon = hackathons.find((h) => h.slug === slug) ?? null;
  if (!hackathon) return { hackathon: null, entries: [] };
  return {
    hackathon,
    entries: entries.filter((e) => e.hackathonId === hackathon.id),
  };
}

export async function getHackathonsForProject(projectSlug: string): Promise<
  { hackathon: Hackathon; entry: HackathonProject }[]
> {
  const { hackathons, entries } = await getHackathons({ includeDemo: true });
  const byId = new Map(hackathons.map((h) => [h.id, h]));
  return entries
    .filter((e) => e.projectSlug === projectSlug && byId.has(e.hackathonId))
    .map((entry) => ({ hackathon: byId.get(entry.hackathonId)!, entry }));
}
