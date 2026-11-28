import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ApplicationDocument,
  Contribution,
  Developer,
  DevelopmentStage,
  FundingApplication,
  FundingMilestone,
  FundingOpportunity,
  FundingProvider,
  FundingReview,
  LanguageShare,
  ModerationReport,
  Project,
  ProjectFundingRecord,
  Repository,
  TeamMember,
} from "@/lib/types";

interface RepoRow {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  primary_language: string | null;
  languages: Record<string, number> | null;
  stars: number;
  forks: number;
  is_fork: boolean;
  pushed_at: string | null;
  owner_developer_id: string | null;
  fetched_at: string | null;
  projects: { slug: string } | null;
}

interface DeveloperRow {
  id: string;
  user_id: string | null;
  username: string;
  github_username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  location: string | null;
  show_location: boolean;
  is_public: boolean;
  followers: number;
  public_repos: number;
  languages: LanguageShare[] | null;
  last_active_at: string | null;
  github_synced_at: string | null;
  created_at?: string | null;
  developer_ecosystems: { ecosystems: { slug: string } | null }[];
  developer_skills: { skill: string; source: "self_declared" | "github_inferred"; evidence: unknown }[];
  developer_contributions: {
    commits: number;
    pull_requests: number;
    first_contributed_at: string | null;
    last_contributed_at: string | null;
    repositories: RepoRow | null;
  }[];
  project_contributors: {
    role: string;
    commits: number;
    since: string | null;
    projects: { slug: string; name: string } | null;
  }[];
  repositories: RepoRow[];
}

export const DEVELOPER_SELECT = `
  id, user_id, username, github_username, display_name, bio, avatar_url, location, show_location, is_public,
  followers, public_repos, languages, last_active_at, github_synced_at, created_at,
  developer_ecosystems ( ecosystems ( slug ) ),
  developer_skills ( skill, source, evidence ),
  developer_contributions ( commits, pull_requests, first_contributed_at, last_contributed_at,
    repositories ( full_name, name, description, html_url, primary_language, languages, stars, forks, is_fork, pushed_at, owner_developer_id, fetched_at, projects ( slug ) ) ),
  project_contributors ( role, commits, since, projects ( slug, name ) ),
  repositories:repositories!repositories_owner_developer_id_fkey ( full_name, name, description, html_url, primary_language, languages, stars, forks, is_fork, pushed_at, owner_developer_id, fetched_at, projects ( slug ) )
`;

function toRepository(r: RepoRow, relation: Repository["relation"]): Repository {
  return {
    name: r.name,
    fullName: r.full_name,
    description: r.description,
    url: r.html_url,
    language: r.primary_language,
    stars: r.stars,
    forks: r.forks,
    pushedAt: r.pushed_at,
    isFork: r.is_fork,
    relation,
    projectSlug: r.projects?.slug,
  };
}

function evidenceText(e: unknown): string {
  if (Array.isArray(e) && e.length > 0) return e.map(String).join("; ");
  if (typeof e === "string" && e.length > 0) return e;
  return "Derived from public GitHub data";
}

export function mapDeveloperRow(row: DeveloperRow, includePrivateLocation = false): Developer {
  const owned = row.repositories ?? [];
  let languages: LanguageShare[] = Array.isArray(row.languages) && row.languages.length > 0 ? row.languages : [];

  if (languages.length === 0 && owned.length > 0) {
    const bytes = new Map<string, number>();
    for (const r of owned) {
      for (const [lang, n] of Object.entries(r.languages ?? {})) {
        bytes.set(lang, (bytes.get(lang) ?? 0) + n);
      }
    }
    const total = [...bytes.values()].reduce((a, b) => a + b, 0);
    languages = [...bytes.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, v]) => ({ name, percent: total ? Math.round((v / total) * 100) : 0 }));
  }

  const repoContribs: Contribution[] = row.developer_contributions
    .filter((c) => c.repositories)
    .map((c) => {
      const repo = c.repositories!;
      const link = row.project_contributors.find((p) => p.projects?.slug === repo.projects?.slug);
      return {
        repo: repo.full_name,
        repoUrl: repo.html_url,
        projectSlug: repo.projects?.slug,
        role: link?.role ?? "Contributor",
        commits: c.commits,
        pullRequests: c.pull_requests,
        since: c.first_contributed_at ?? c.last_contributed_at ?? new Date().toISOString(),
        lastAt: c.last_contributed_at ?? new Date().toISOString(),
      };
    });

  // Also include project_contributors rows that were verified without a separate developer_contributions row
  for (const pc of row.project_contributors) {
    if (!pc.projects) continue;
    if (!repoContribs.some((rc) => rc.projectSlug === pc.projects!.slug)) {
      repoContribs.push({
        repo: pc.projects.name,
        repoUrl: `/projects/${pc.projects.slug}`,
        projectSlug: pc.projects.slug,
        role: pc.role,
        commits: pc.commits,
        pullRequests: 0,
        since: pc.since ?? new Date().toISOString(),
        lastAt: pc.since ?? new Date().toISOString(),
      });
    }
  }

  const ghHandle = row.github_username || row.username;

  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    githubUsername: row.github_username,
    name: row.display_name ?? row.username,
    avatarUrl: row.avatar_url,
    bio: row.bio ?? "",
    githubUrl: row.github_username ? `https://github.com/${row.github_username}` : `https://github.com/${ghHandle}`,
    ecosystems: row.developer_ecosystems.map((e) => e.ecosystems?.slug).filter((s): s is string => !!s),
    declaredSkills: row.developer_skills.filter((s) => s.source === "self_declared").map((s) => s.skill),
    inferredSkills: row.developer_skills
      .filter((s) => s.source === "github_inferred")
      .map((s) => ({ name: s.skill, evidence: evidenceText(s.evidence) })),
    languages,
    repositories: [
      ...owned.map((r) => toRepository(r, "owner")),
      ...row.developer_contributions
        .filter((c) => c.repositories)
        .map((c) => toRepository(c.repositories!, "contributor")),
    ],
    contributions: repoContribs,
    location: (includePrivateLocation || row.show_location) && row.location ? row.location : undefined,
    showLocation: row.show_location,
    isPublic: row.is_public,
    lastActiveAt: row.last_active_at,
    githubSyncedAt: row.github_synced_at,
    createdAt: row.created_at ?? null,
    followers: row.followers,
    publicRepos: row.public_repos,
    source: "supabase",
  };
}

export async function fetchDevelopersFromSupabase(sb: SupabaseClient): Promise<Developer[]> {
  const { data, error } = await sb
    .from("developer_profiles")
    .select(DEVELOPER_SELECT)
    .eq("is_public", true)
    .limit(500);
  if (error || !data) return [];
  return (data as unknown as DeveloperRow[]).map((r) => mapDeveloperRow(r, false));
}

export async function fetchOwnDeveloperFromSupabase(
  sb: SupabaseClient,
  userId: string,
): Promise<Developer | null> {
  const { data, error } = await sb
    .from("developer_profiles")
    .select(DEVELOPER_SELECT)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return mapDeveloperRow(data as unknown as DeveloperRow, true);
}

interface ProjectRow {
  id: string;
  owner_user_id: string | null;
  slug: string;
  name: string;
  description: string;
  category: string;
  status: Project["status"];
  development_stage?: DevelopmentStage;
  github_repo_url?: string | null;
  website_url: string | null;
  logo_url: string | null;
  technologies: string[];
  created_at?: string | null;
  updated_at?: string | null;
  ecosystems: { slug: string } | null;
  repositories: { html_url: string; stars: number; fetched_at: string | null }[];
  project_updates: { id: string; title: string; summary: string; created_at: string }[];
  project_activity: { week_start: string; commits: number }[];
  project_contributors: { developer_profiles: { username: string } | null }[];
}

export async function fetchProjectsFromSupabase(sb: SupabaseClient): Promise<Project[]> {
  const { data, error } = await sb
    .from("projects")
    .select(
      `id, owner_user_id, slug, name, description, category, status, development_stage, github_repo_url, website_url, logo_url, technologies, created_at, updated_at,
       ecosystems ( slug ),
       repositories ( html_url, stars, fetched_at ),
       project_updates ( id, title, summary, created_at ),
       project_activity ( week_start, commits ),
       project_contributors ( developer_profiles ( username ) )`,
    )
    .limit(500);
  if (error || !data) return [];

  return (data as unknown as ProjectRow[]).map((p) => {
    const monthly = new Map<string, number>();
    for (const a of p.project_activity ?? []) {
      const d = new Date(a.week_start);
      if (Number.isNaN(d.getTime())) continue;
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      monthly.set(ym, (monthly.get(ym) ?? 0) + a.commits);
    }
    const activity = [...monthly.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([ym, commits]) => {
        const [y, m] = ym.split("-").map(Number);
        const month = new Date(Date.UTC(y!, (m ?? 1) - 1, 1)).toLocaleString("en-US", { month: "short" });
        return { month, commits };
      });

    return {
      id: p.id,
      ownerUserId: p.owner_user_id,
      slug: p.slug,
      name: p.name,
      description: p.description.slice(0, 220),
      about: p.description,
      ecosystem: p.ecosystems?.slug ?? "solana",
      category: p.category,
      status: p.status,
      stage: p.development_stage ?? "mvp",
      repoUrl: p.github_repo_url ?? p.repositories[0]?.html_url ?? "",
      website: p.website_url ?? "",
      logoUrl: p.logo_url,
      technologies: p.technologies ?? [],
      activity,
      updates: (p.project_updates ?? [])
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((u) => ({ id: u.id, date: u.created_at, title: u.title, summary: u.summary })),
      contributors: (p.project_contributors ?? [])
        .map((c) => c.developer_profiles?.username)
        .filter((u): u is string => !!u),
      stars: (p.repositories ?? []).reduce((s, r) => s + r.stars, 0),
      lastRepoSyncAt: p.repositories[0]?.fetched_at ?? null,
      createdAt: p.created_at ?? null,
      updatedAt: p.updated_at ?? p.created_at ?? null,
      source: "supabase",
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Funding System Supabase Queries                                            */
/* -------------------------------------------------------------------------- */

interface OpportunityRow {
  id: string;
  provider_id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  funding_type: FundingOpportunity["fundingType"];
  ecosystem_slugs: string[];
  categories: string[];
  min_amount: number | null;
  max_amount: number | null;
  currency: FundingOpportunity["currency"];
  deadline: string | null;
  required_stage: FundingOpportunity["requiredStage"];
  eligibility: string;
  official_url: string | null;
  status: FundingOpportunity["status"];
  is_verified: boolean;
  created_by: string | null;
  created_at: string;
  funding_providers: {
    id: string;
    slug: string;
    name: string;
    provider_type: FundingProvider["providerType"];
    is_verified: boolean;
  } | null;
}

export async function fetchFundingOpportunitiesFromSupabase(sb: SupabaseClient): Promise<FundingOpportunity[]> {
  const { data, error } = await sb
    .from("funding_opportunities")
    .select(
      `id, provider_id, slug, title, summary, description, funding_type, ecosystem_slugs, categories,
       min_amount, max_amount, currency, deadline, required_stage, eligibility, official_url, status,
       is_verified, created_by, created_at,
       funding_providers ( id, slug, name, provider_type, is_verified )`,
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error || !data) return [];

  return (data as unknown as OpportunityRow[]).map((o) => ({
    id: o.id,
    providerId: o.provider_id,
    providerName: o.funding_providers?.name ?? "Provider",
    providerSlug: o.funding_providers?.slug ?? "provider",
    providerType: o.funding_providers?.provider_type ?? "foundation",
    providerVerified: o.funding_providers?.is_verified ?? false,
    slug: o.slug,
    title: o.title,
    summary: o.summary,
    description: o.description,
    fundingType: o.funding_type,
    ecosystems: o.ecosystem_slugs ?? [],
    categories: o.categories ?? [],
    minAmount: o.min_amount !== null ? Number(o.min_amount) : null,
    maxAmount: o.max_amount !== null ? Number(o.max_amount) : null,
    currency: o.currency,
    deadline: o.deadline,
    requiredStage: o.required_stage,
    eligibility: o.eligibility,
    officialUrl: o.official_url ?? "",
    status: o.status,
    isVerified: o.is_verified,
    createdBy: o.created_by,
    createdAt: o.created_at,
    source: "supabase",
  }));
}

export async function fetchOwnFundingProvidersFromSupabase(
  sb: SupabaseClient,
  userId: string,
): Promise<FundingProvider[]> {
  const { data, error } = await sb
    .from("funding_providers")
    .select("*")
    .eq("owner_user_id", userId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return data.map((p) => ({
    id: p.id as string,
    ownerUserId: p.owner_user_id as string,
    slug: p.slug as string,
    name: p.name as string,
    providerType: p.provider_type as FundingProvider["providerType"],
    description: (p.description as string) ?? "",
    websiteUrl: (p.website_url as string) ?? "",
    logoUrl: (p.logo_url as string | null) ?? null,
    ecosystems: (p.ecosystem_slugs as string[]) ?? [],
    isVerified: Boolean(p.is_verified),
    verificationNote: (p.verification_note as string | null) ?? null,
    createdAt: p.created_at as string,
    source: "supabase",
  }));
}

interface ApplicationRow {
  id: string;
  opportunity_id: string;
  applicant_user_id: string;
  project_id: string | null;
  project_name: string;
  project_description: string;
  ecosystem_slug: string;
  category: string;
  github_repo_url: string | null;
  website_url: string | null;
  team_members: TeamMember[] | null;
  development_stage: DevelopmentStage;
  requested_amount: number;
  currency: FundingApplication["currency"];
  funding_purpose: string;
  roadmap: string;
  status: FundingApplication["status"];
  public_opt_in: boolean;
  disclose_exact_amount: boolean;
  decision_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  funding_opportunities: { slug: string; title: string; funding_providers: { name: string } | null } | null;
  projects: { slug: string } | null;
  funding_application_documents: {
    id: string;
    application_id: string;
    uploaded_by: string;
    file_name: string;
    storage_path: string | null;
    external_url: string | null;
    doc_type: ApplicationDocument["docType"];
    mime_type: string | null;
    size_bytes: number | null;
    created_at: string;
  }[];
  funding_milestones: {
    id: string;
    application_id: string | null;
    funding_record_id: string | null;
    title: string;
    description: string;
    deliverable_url: string | null;
    target_date: string | null;
    amount: number | null;
    currency: FundingMilestone["currency"];
    status: FundingMilestone["status"];
    onchain_tx_signature: string | null;
    completed_at: string | null;
    created_at: string;
  }[];
  funding_reviews: {
    id: string;
    application_id: string;
    reviewer_user_id: string;
    technical_score: number;
    team_score: number;
    ecosystem_fit_score: number;
    notes: string;
    recommendation: FundingReview["recommendation"];
    created_at: string;
    updated_at: string;
  }[];
}

const APPLICATION_SELECT = `
  id, opportunity_id, applicant_user_id, project_id, project_name, project_description, ecosystem_slug, category,
  github_repo_url, website_url, team_members, development_stage, requested_amount, currency, funding_purpose, roadmap,
  status, public_opt_in, disclose_exact_amount, decision_note, submitted_at, reviewed_at, created_at, updated_at,
  funding_opportunities ( slug, title, funding_providers ( name ) ),
  projects ( slug ),
  funding_application_documents ( id, application_id, uploaded_by, file_name, storage_path, external_url, doc_type, mime_type, size_bytes, created_at ),
  funding_milestones ( id, application_id, funding_record_id, title, description, deliverable_url, target_date, amount, currency, status, onchain_tx_signature, completed_at, created_at ),
  funding_reviews ( id, application_id, reviewer_user_id, technical_score, team_score, ecosystem_fit_score, notes, recommendation, created_at, updated_at )
`;

function mapApplicationRow(a: ApplicationRow): FundingApplication {
  return {
    id: a.id,
    opportunityId: a.opportunity_id,
    opportunitySlug: a.funding_opportunities?.slug,
    opportunityTitle: a.funding_opportunities?.title,
    providerName: a.funding_opportunities?.funding_providers?.name,
    applicantUserId: a.applicant_user_id,
    projectId: a.project_id,
    projectSlug: a.projects?.slug ?? null,
    projectName: a.project_name,
    projectDescription: a.project_description,
    ecosystem: a.ecosystem_slug,
    category: a.category,
    githubRepoUrl: a.github_repo_url ?? "",
    websiteUrl: a.website_url ?? "",
    teamMembers: Array.isArray(a.team_members) ? a.team_members : [],
    developmentStage: a.development_stage,
    requestedAmount: Number(a.requested_amount),
    currency: a.currency,
    fundingPurpose: a.funding_purpose,
    roadmap: a.roadmap,
    status: a.status,
    publicOptIn: a.public_opt_in,
    discloseExactAmount: a.disclose_exact_amount,
    decisionNote: a.decision_note,
    documents: (a.funding_application_documents ?? []).map((d) => ({
      id: d.id,
      applicationId: d.application_id,
      uploadedBy: d.uploaded_by,
      fileName: d.file_name,
      storagePath: d.storage_path,
      externalUrl: d.external_url,
      docType: d.doc_type,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      createdAt: d.created_at,
    })),
    milestones: (a.funding_milestones ?? []).map((m) => ({
      id: m.id,
      applicationId: m.application_id,
      fundingRecordId: m.funding_record_id,
      title: m.title,
      description: m.description,
      deliverableUrl: m.deliverable_url,
      targetDate: m.target_date,
      amount: m.amount !== null ? Number(m.amount) : null,
      currency: m.currency,
      status: m.status,
      onchainTxSignature: m.onchain_tx_signature,
      completedAt: m.completed_at,
      createdAt: m.created_at,
    })),
    reviews: (a.funding_reviews ?? []).map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      reviewerUserId: r.reviewer_user_id,
      technicalScore: r.technical_score,
      teamScore: r.team_score,
      ecosystemFitScore: r.ecosystem_fit_score,
      notes: r.notes,
      recommendation: r.recommendation,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
    submittedAt: a.submitted_at,
    reviewedAt: a.reviewed_at,
    createdAt: a.created_at,
    updatedAt: a.updated_at,
  };
}

export async function fetchMyApplicationsFromSupabase(
  sb: SupabaseClient,
  userId: string,
): Promise<FundingApplication[]> {
  const { data, error } = await sb
    .from("funding_applications")
    .select(APPLICATION_SELECT)
    .eq("applicant_user_id", userId)
    .order("updated_at", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as ApplicationRow[]).map(mapApplicationRow);
}

export async function fetchProviderApplicationsFromSupabase(
  sb: SupabaseClient,
  opportunityIds: string[],
): Promise<FundingApplication[]> {
  if (opportunityIds.length === 0) return [];
  const { data, error } = await sb
    .from("funding_applications")
    .select(APPLICATION_SELECT)
    .in("opportunity_id", opportunityIds)
    .neq("status", "draft")
    .order("submitted_at", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as ApplicationRow[]).map(mapApplicationRow);
}

interface FundingRecordRow {
  id: string;
  project_id: string;
  provider_id: string | null;
  application_id: string | null;
  provider_name: string;
  funding_type: ProjectFundingRecord["fundingType"];
  exact_amount: number | null;
  amount_range_min: number | null;
  amount_range_max: number | null;
  currency: ProjectFundingRecord["currency"];
  disclose_exact_amount: boolean;
  owner_approved_public: boolean;
  funded_at: string;
  funding_purpose: string;
  funding_status: ProjectFundingRecord["fundingStatus"];
  is_verified_provider: boolean;
  onchain_network: string | null;
  onchain_tx_signature: string | null;
  projects: { slug: string; name: string; category: string; owner_user_id: string | null; ecosystems: { slug: string } | null } | null;
  funding_milestones: ApplicationRow["funding_milestones"];
}

export async function fetchFundingRecordsFromSupabase(
  sb: SupabaseClient,
  viewerUserId?: string | null,
): Promise<ProjectFundingRecord[]> {
  const { data, error } = await sb
    .from("project_funding_records")
    .select(
      `id, project_id, provider_id, application_id, provider_name, funding_type, exact_amount,
       amount_range_min, amount_range_max, currency, disclose_exact_amount, owner_approved_public,
       funded_at, funding_purpose, funding_status, is_verified_provider, onchain_network, onchain_tx_signature,
       projects ( slug, name, category, owner_user_id, ecosystems ( slug ) ),
       funding_milestones ( id, application_id, funding_record_id, title, description, deliverable_url, target_date, amount, currency, status, onchain_tx_signature, completed_at, created_at )`,
    )
    .order("funded_at", { ascending: false })
    .limit(200);
  if (error || !data) return [];

  return (data as unknown as FundingRecordRow[]).map((r) => {
    const isOwner = !!viewerUserId && r.projects?.owner_user_id === viewerUserId;
    const canSeeExact = isOwner || r.disclose_exact_amount;
    return {
      id: r.id,
      projectId: r.project_id,
      projectSlug: r.projects?.slug ?? "",
      projectName: r.projects?.name ?? "Project",
      projectCategory: r.projects?.category,
      projectEcosystem: r.projects?.ecosystems?.slug,
      providerId: r.provider_id,
      applicationId: r.application_id,
      providerName: r.provider_name,
      fundingType: r.funding_type,
      exactAmount: canSeeExact && r.exact_amount !== null ? Number(r.exact_amount) : null,
      amountRangeMin: r.amount_range_min !== null ? Number(r.amount_range_min) : null,
      amountRangeMax: r.amount_range_max !== null ? Number(r.amount_range_max) : null,
      currency: r.currency,
      discloseExactAmount: r.disclose_exact_amount,
      ownerApprovedPublic: r.owner_approved_public,
      fundedAt: r.funded_at,
      fundingPurpose: r.funding_purpose,
      fundingStatus: r.funding_status,
      isVerifiedProvider: r.is_verified_provider,
      milestones: (r.funding_milestones ?? []).map((m) => ({
        id: m.id,
        applicationId: m.application_id,
        fundingRecordId: m.funding_record_id,
        title: m.title,
        description: m.description,
        deliverableUrl: m.deliverable_url,
        targetDate: m.target_date,
        amount: canSeeExact && m.amount !== null ? Number(m.amount) : null,
        currency: m.currency,
        status: m.status,
        onchainTxSignature: m.onchain_tx_signature,
        completedAt: m.completed_at,
        createdAt: m.created_at,
      })),
      onchainNetwork: r.onchain_network,
      onchainTxSignature: r.onchain_tx_signature,
      source: "supabase",
    };
  });
}

export async function fetchModerationReportsFromSupabase(sb: SupabaseClient): Promise<ModerationReport[]> {
  const { data, error } = await sb
    .from("moderation_reports")
    .select("id, reporter_user_id, target_type, target_id, reason, details, status, resolution_note, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id as string,
    reporterUserId: r.reporter_user_id as string,
    targetType: r.target_type as ModerationReport["targetType"],
    targetId: r.target_id as string,
    reason: r.reason as ModerationReport["reason"],
    details: (r.details as string) ?? "",
    status: r.status as ModerationReport["status"],
    resolutionNote: (r.resolution_note as string | null) ?? null,
    createdAt: r.created_at as string,
  }));
}
