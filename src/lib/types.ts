export type DataSource = "demo" | "github" | "supabase" | "local";

export type AccountRole = "developer" | "project_owner" | "funding_provider" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: AccountRole;
  githubUsername: string | null;
  authMode: "supabase" | "local";
}

export interface Ecosystem {
  slug: string;
  name: string;
  color: string;
  /** Only active ecosystems count as "supported". */
  active: boolean;
}

export interface LanguageShare {
  name: string;
  /** 0-100 */
  percent: number;
}

export interface InferredSkill {
  name: string;
  /** Human-readable signals backing the inference. */
  evidence: string;
}

export interface Repository {
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string | null;
  isFork: boolean;
  /** Is the developer the owner of the repository, or a contributor to it? */
  relation: "owner" | "contributor";
  projectSlug?: string;
}

export interface Contribution {
  /** "owner/name" of the repository contributed to. */
  repo: string;
  repoUrl: string;
  /** Set when the repository belongs to a project tracked by BuilderGraph. */
  projectSlug?: string;
  role: string;
  commits: number;
  pullRequests: number;
  since: string;
  lastAt: string;
}

export interface Developer {
  id?: string;
  userId?: string | null;
  username: string;
  githubUsername?: string | null;
  name: string;
  primaryRole?: string;
  walletAddress?: string | null;
  avatarUrl: string | null;
  bio: string;
  githubUrl: string;
  ecosystems: string[];
  /** Skills the developer stated about themselves. NOT verified. */
  declaredSkills: string[];
  /** Skills inferred from public GitHub data, with evidence. */
  inferredSkills: InferredSkill[];
  languages: LanguageShare[];
  repositories: Repository[];
  contributions: Contribution[];
  /** Only present if the developer opted in to share it (or when owner views own settings). */
  location?: string;
  showLocation?: boolean;
  isPublic?: boolean;
  lastActiveAt: string | null;
  githubSyncedAt?: string | null;
  createdAt?: string | null;
  followers: number;
  publicRepos: number;
  source: DataSource;
}

export type ProjectStatus = "active" | "building" | "maintenance" | "archived";
export type DevelopmentStage = "idea" | "mvp" | "testnet" | "mainnet" | "growth";

export interface ProjectUpdate {
  id?: string;
  date: string;
  title: string;
  summary: string;
}

export interface Project {
  id?: string;
  ownerUserId?: string | null;
  slug: string;
  name: string;
  description: string;
  about: string;
  ecosystem: string;
  category: string;
  status: ProjectStatus;
  stage?: DevelopmentStage;
  repoUrl: string;
  website: string;
  logoUrl?: string | null;
  technologies: string[];
  /** Commits per month for recent months. */
  activity: { month: string; commits: number }[];
  updates: ProjectUpdate[];
  /** Developer usernames verified/linked to the project. */
  contributors: string[];
  stars: number;
  lastRepoSyncAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  source: DataSource;
}

export interface ActivityPoint {
  month: string;
  commits: number;
}

export interface GraphData {
  developers: Developer[];
  projects: Project[];
  source: DataSource;
}

/* -------------------------------------------------------------------------- */
/* Funding System Types (Section 15)                                          */
/* -------------------------------------------------------------------------- */

export type FundingProviderType = "dao" | "foundation" | "vc" | "corporate" | "accelerator" | "community";

export type FundingType =
  | "grant"
  | "hackathon"
  | "ecosystem_fund"
  | "sponsorship"
  | "bounty"
  | "accelerator";

export type OpportunityStatus = "open" | "upcoming" | "paused" | "closed";

export type FundingCurrency = "USD" | "USDC" | "SOL";

export type ApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "funded";

export type DocumentType = "pitch_deck" | "whitepaper" | "budget" | "technical_spec" | "other";

export type MilestoneStatus = "pending" | "in_progress" | "submitted" | "verified" | "completed";

export type FundingRecordStatus = "committed" | "in_progress" | "milestone_based" | "completed";

export type ModerationTargetType = "funding_opportunity" | "funding_provider" | "project" | "developer";

export type ModerationReason =
  | "fake_listing"
  | "misleading_promise"
  | "unverified_claim"
  | "impersonation"
  | "spam";

export type ModerationStatus = "open" | "investigating" | "resolved" | "dismissed";

export interface FundingProvider {
  id: string;
  ownerUserId: string | null;
  slug: string;
  name: string;
  providerType: FundingProviderType;
  description: string;
  websiteUrl: string;
  logoUrl: string | null;
  ecosystems: string[];
  isVerified: boolean;
  verificationNote?: string | null;
  createdAt: string;
  source: DataSource;
}

export interface FundingOpportunity {
  id: string;
  providerId: string;
  providerName: string;
  providerSlug: string;
  providerType: FundingProviderType;
  providerVerified: boolean;
  slug: string;
  title: string;
  summary: string;
  description: string;
  fundingType: FundingType;
  ecosystems: string[];
  categories: string[];
  minAmount: number | null;
  maxAmount: number | null;
  currency: FundingCurrency;
  deadline: string | null;
  requiredStage: DevelopmentStage | "any";
  eligibility: string;
  officialUrl: string;
  status: OpportunityStatus;
  isVerified: boolean;
  createdBy: string | null;
  createdAt: string;
  source: DataSource;
}

export interface TeamMember {
  name: string;
  role: string;
  github?: string;
}

export interface ApplicationDocument {
  id: string;
  applicationId: string;
  uploadedBy: string;
  fileName: string;
  storagePath?: string | null;
  externalUrl?: string | null;
  docType: DocumentType;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt: string;
}

export interface FundingMilestone {
  id: string;
  applicationId?: string | null;
  fundingRecordId?: string | null;
  title: string;
  description: string;
  deliverableUrl?: string | null;
  targetDate: string | null;
  amount: number | null;
  currency: FundingCurrency;
  status: MilestoneStatus;
  onchainTxSignature?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface FundingReview {
  id: string;
  applicationId: string;
  reviewerUserId: string;
  reviewerName?: string;
  technicalScore: number;
  teamScore: number;
  ecosystemFitScore: number;
  notes: string;
  recommendation: "approve" | "revise" | "reject";
  createdAt: string;
  updatedAt: string;
}

export interface FundingApplication {
  id: string;
  opportunityId: string;
  opportunitySlug?: string;
  opportunityTitle?: string;
  providerName?: string;
  applicantUserId: string;
  applicantUsername?: string;
  projectId?: string | null;
  projectSlug?: string | null;
  projectName: string;
  projectDescription: string;
  ecosystem: string;
  category: string;
  githubRepoUrl: string;
  websiteUrl: string;
  teamMembers: TeamMember[];
  developmentStage: DevelopmentStage;
  requestedAmount: number;
  currency: FundingCurrency;
  fundingPurpose: string;
  roadmap: string;
  status: ApplicationStatus;
  publicOptIn: boolean;
  discloseExactAmount: boolean;
  decisionNote?: string | null;
  documents: ApplicationDocument[];
  milestones: FundingMilestone[];
  reviews: FundingReview[];
  submittedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFundingRecord {
  id: string;
  projectId: string;
  projectSlug: string;
  projectName: string;
  projectCategory?: string;
  projectEcosystem?: string;
  providerId?: string | null;
  applicationId?: string | null;
  providerName: string;
  fundingType: FundingType;
  /** Only populated in public responses when `discloseExactAmount` is true (or viewed by project owner). */
  exactAmount: number | null;
  amountRangeMin: number | null;
  amountRangeMax: number | null;
  currency: FundingCurrency;
  discloseExactAmount: boolean;
  ownerApprovedPublic: boolean;
  fundedAt: string;
  fundingPurpose: string;
  fundingStatus: FundingRecordStatus;
  isVerifiedProvider: boolean;
  milestones: FundingMilestone[];
  onchainNetwork?: string | null;
  onchainTxSignature?: string | null;
  source: DataSource;
}

export interface ModerationReport {
  id: string;
  reporterUserId: string;
  targetType: ModerationTargetType;
  targetId: string;
  reason: ModerationReason;
  details: string;
  status: ModerationStatus;
  resolutionNote?: string | null;
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/* Hackathon Intelligence Types                                               */
/* -------------------------------------------------------------------------- */

export type HackathonStatus = "active" | "upcoming" | "completed";

export interface Hackathon {
  id: string;
  name: string;
  slug: string;
  organizer: string;
  description: string;
  ecosystem: string;
  startDate: string;
  endDate: string;
  status: HackathonStatus;
  officialUrl: string;
  submissionUrl: string;
  createdAt: string;
  source: DataSource;
}

export interface HackathonProject {
  id: string;
  hackathonId: string;
  projectId: string;
  projectSlug: string;
  projectName: string;
  projectDescription: string;
  teamName: string;
  category: string;
  ecosystem: string;
  technologies: string[];
  submissionUrl: string;
  demoUrl: string;
  githubRepoUrl: string;
  officialRank: number | null;
  award: string | null;
  officialScore: number | null;
  officialResultUrl: string | null;
  resultVerifiedAt: string | null;
  communityVotes: number;
  createdAt: string;
  source: DataSource;
}
