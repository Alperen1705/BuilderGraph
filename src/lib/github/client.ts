import "server-only";

import type { Contribution, Developer, InferredSkill, LanguageShare, Repository } from "@/lib/types";
import { usernameSchema } from "./schema";

export { usernameSchema };

/**
 * Server-only GitHub client.
 * - The token lives in GITHUB_TOKEN and is never exposed to the browser.
 * - Responses are cached with Next's fetch cache to protect the rate limit.
 * - Every failure is returned as a value (never thrown) so pages degrade gracefully.
 */

const API = "https://api.github.com";
const REVALIDATE_SECONDS = 3600;

export type GithubFailure =
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "rate_limited"; resetAt: string | null }
  | { ok: false; reason: "error"; message: string };

export type GithubResult<T> = { ok: true; data: T } | GithubFailure;

async function ghFetch<T>(path: string, revalidate = REVALIDATE_SECONDS): Promise<GithubResult<T>> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "BuilderGraph",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const res = await fetch(`${API}${path}`, { headers, next: { revalidate } });
    if (res.status === 404) return { ok: false, reason: "not_found" };
    if (res.status === 403 || res.status === 429) {
      if (res.headers.get("x-ratelimit-remaining") === "0" || res.status === 429) {
        const reset = res.headers.get("x-ratelimit-reset");
        return {
          ok: false,
          reason: "rate_limited",
          resetAt: reset ? new Date(Number(reset) * 1000).toISOString() : null,
        };
      }
    }
    if (!res.ok) return { ok: false, reason: "error", message: `GitHub responded with ${res.status}` };
    return { ok: true, data: (await res.json()) as T };
  } catch (e) {
    return { ok: false, reason: "error", message: e instanceof Error ? e.message : "Network error" };
  }
}

interface GhUser {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  followers: number;
  public_repos: number;
  location: string | null;
}

interface GhRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  default_branch?: string;
  stargazers_count: number;
  forks_count: number;
  open_issues_count?: number;
  pushed_at: string | null;
  updated_at?: string | null;
  fork: boolean;
  has_wiki?: boolean;
  license?: { spdx_id?: string | null; name?: string | null } | null;
  topics?: string[];
  owner: { login: string };
}

interface GhEvent {
  type: string;
  created_at: string;
  repo: { name: string };
  payload: { size?: number; action?: string; pull_request?: { merged?: boolean } };
}

interface GhContributor {
  login: string;
  contributions: number;
  avatar_url: string;
}

interface GhCommit {
  commit: { author?: { date?: string } };
}

const ECOSYSTEM_KEYWORDS: Record<string, string[]> = {
  solana: ["solana", "anchor", "spl", "metaplex"],
  ethereum: ["ethereum", "solidity", "evm", "hardhat", "foundry"],
  sui: ["sui", "move-sui"],
  aptos: ["aptos"],
};

const SKILL_KEYWORDS: Record<string, string[]> = {
  Anchor: ["anchor", "anchor-lang"],
  Solana: ["solana"],
  DeFi: ["defi", "amm", "dex", "lending", "swap"],
  "Smart Contract Security": ["audit", "security", "fuzzing", "fuzz"],
  "Wallet Integration": ["wallet", "wallet-adapter"],
  React: ["react"],
  "Next.js": ["nextjs", "next-js"],
  "Backend Development": ["backend", "api", "server", "indexer"],
  NFT: ["nft", "metaplex"],
};

function wordMatch(haystack: string, keyword: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${keyword.replace(/[-]/g, "[-_ ]?")}($|[^a-z0-9])`, "i").test(haystack);
}

function repoText(r: GhRepo): string {
  return [r.name, r.description ?? "", ...(r.topics ?? [])].join(" ");
}

export function deriveEcosystems(repos: GhRepo[]): string[] {
  const found = new Set<string>();
  for (const r of repos) {
    const text = repoText(r);
    for (const [slug, words] of Object.entries(ECOSYSTEM_KEYWORDS)) {
      if (words.some((w) => wordMatch(text, w))) found.add(slug);
    }
  }
  return [...found];
}

export function deriveSkills(repos: GhRepo[], languages: LanguageShare[]): InferredSkill[] {
  const skills: InferredSkill[] = [];
  for (const l of languages.filter((l) => l.percent >= 10).slice(0, 4)) {
    skills.push({ name: l.name, evidence: `${l.percent}% of code bytes in analyzed public repositories` });
  }
  for (const [skill, words] of Object.entries(SKILL_KEYWORDS)) {
    const matching = repos.filter((r) => words.some((w) => wordMatch(repoText(r), w)));
    if (matching.length > 0) {
      skills.push({
        name: skill,
        evidence: `Referenced in ${matching.length} public repositor${matching.length === 1 ? "y" : "ies"}`,
      });
    }
  }
  return skills;
}

async function fetchLanguages(owned: GhRepo[]): Promise<LanguageShare[]> {
  const top = owned.filter((r) => !r.fork).slice(0, 5);
  const results = await Promise.all(top.map((r) => ghFetch<Record<string, number>>(`/repos/${r.full_name}/languages`)));
  const totals = new Map<string, number>();
  for (const res of results) {
    if (!res.ok) continue;
    for (const [lang, bytes] of Object.entries(res.data)) totals.set(lang, (totals.get(lang) ?? 0) + bytes);
  }
  if (totals.size === 0) {
    for (const r of owned) if (r.language) totals.set(r.language, (totals.get(r.language) ?? 0) + 1);
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  if (sum === 0) return [];
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, v]) => ({ name, percent: Math.round((v / sum) * 100) }));
}

function buildContributions(events: GhEvent[], login: string): Contribution[] {
  const byRepo = new Map<string, Contribution>();
  for (const e of events) {
    if (e.repo.name.toLowerCase().startsWith(`${login.toLowerCase()}/`)) continue;
    const isPush = e.type === "PushEvent";
    const isPr = e.type === "PullRequestEvent" && e.payload.action === "opened";
    if (!isPush && !isPr) continue;
    const entry =
      byRepo.get(e.repo.name) ??
      ({
        repo: e.repo.name,
        repoUrl: `https://github.com/${e.repo.name}`,
        role: "Contributor",
        commits: 0,
        pullRequests: 0,
        since: e.created_at,
        lastAt: e.created_at,
      } satisfies Contribution);
    if (isPush) entry.commits += e.payload.size ?? 1;
    if (isPr) entry.pullRequests += 1;
    if (e.created_at < entry.since) entry.since = e.created_at;
    if (e.created_at > entry.lastAt) entry.lastAt = e.created_at;
    byRepo.set(e.repo.name, entry);
  }
  return [...byRepo.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export async function fetchGithubDeveloper(rawUsername: string): Promise<GithubResult<Developer>> {
  const parsed = usernameSchema.safeParse(rawUsername);
  if (!parsed.success) return { ok: false, reason: "not_found" };
  const username = parsed.data;

  const userRes = await ghFetch<GhUser>(`/users/${username}`);
  if (!userRes.ok) return userRes;
  const user = userRes.data;

  const [reposRes, eventsRes] = await Promise.all([
    ghFetch<GhRepo[]>(`/users/${user.login}/repos?per_page=100&sort=pushed&type=owner`),
    ghFetch<GhEvent[]>(`/users/${user.login}/events/public?per_page=100`),
  ]);

  const ghRepos = reposRes.ok ? reposRes.data : [];
  const events = eventsRes.ok ? eventsRes.data : [];

  const languages = await fetchLanguages(ghRepos);
  const contributions = buildContributions(events, user.login);

  const ownedRepositories: Repository[] = ghRepos.slice(0, 25).map((r) => ({
    name: r.name,
    fullName: r.full_name,
    description: r.description,
    url: r.html_url,
    language: r.language,
    stars: r.stargazers_count,
    forks: r.forks_count,
    pushedAt: r.pushed_at,
    isFork: r.fork,
    relation: "owner",
  }));

  const contributedRepositories: Repository[] = contributions.slice(0, 10).map((c) => ({
    name: c.repo.split("/")[1] ?? c.repo,
    fullName: c.repo,
    description: null,
    url: c.repoUrl,
    language: null,
    stars: 0,
    forks: 0,
    pushedAt: c.lastAt,
    isFork: false,
    relation: "contributor",
  }));

  const lastRepoPush = ghRepos.map((r) => r.pushed_at).filter((d): d is string => !!d).sort().at(-1) ?? null;
  const lastEvent = events[0]?.created_at ?? null;
  const lastActiveAt = [lastRepoPush, lastEvent].filter((d): d is string => !!d).sort().at(-1) ?? null;

  return {
    ok: true,
    data: {
      username: user.login,
      githubUsername: user.login,
      name: user.name ?? user.login,
      avatarUrl: user.avatar_url,
      bio: user.bio ?? "",
      githubUrl: user.html_url,
      ecosystems: deriveEcosystems(ghRepos),
      declaredSkills: [],
      inferredSkills: deriveSkills(ghRepos, languages),
      languages,
      repositories: [...ownedRepositories, ...contributedRepositories],
      contributions,
      location: user.location ?? undefined,
      lastActiveAt,
      githubSyncedAt: new Date().toISOString(),
      followers: user.followers,
      publicRepos: user.public_repos,
      source: "github",
    },
  };
}

export function parseGithubRepoFullName(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const u = new URL(trimmed);
      if (u.hostname.toLowerCase() !== "github.com") return null;
      const parts = u.pathname.replace(/\.git$/i, "").split("/").filter(Boolean);
      if (parts.length < 2) return null;
      return `${parts[0]}/${parts[1]}`;
    }
  } catch {
    return null;
  }
  const parts = trimmed.split("/").filter(Boolean);
  if (parts.length === 2 && /^[a-zA-Z0-9._-]+$/.test(parts[0]!) && /^[a-zA-Z0-9._-]+$/.test(parts[1]!)) {
    return `${parts[0]}/${parts[1]}`;
  }
  return null;
}

export interface GithubRepoHealth {
  maintenanceActive: boolean;
  hasDocumentationSignal: boolean;
  openIssuesCount: number;
  recentReleasesCount: number;
  contributorCount: number;
  disclaimer: string;
}

export interface GithubRepoIntel {
  githubId: number;
  fullName: string;
  ownerLogin: string;
  name: string;
  description: string | null;
  htmlUrl: string;
  defaultBranch: string;
  primaryLanguage: string | null;
  languages: Record<string, number>;
  technologies: string[];
  stars: number;
  forks: number;
  openIssues: number;
  openPullRequests: number;
  isFork: boolean;
  pushedAt: string | null;
  updatedAt: string | null;
  licenseName: string | null;
  contributors: { login: string; commits: number }[];
  activity: { month: string; commits: number }[];
  health: GithubRepoHealth;
  fetchedAt: string;
}

export async function fetchGithubRepoIntel(repoUrlOrName: string): Promise<GithubResult<GithubRepoIntel>> {
  const fullName = parseGithubRepoFullName(repoUrlOrName);
  if (!fullName) return { ok: false, reason: "not_found" };

  const repoRes = await ghFetch<GhRepo>(`/repos/${fullName}`);
  if (!repoRes.ok) return repoRes;
  const repo = repoRes.data;

  const [langRes, contribRes, commitsRes, pullsRes, releasesRes, readmeRes] = await Promise.all([
    ghFetch<Record<string, number>>(`/repos/${repo.full_name}/languages`),
    ghFetch<GhContributor[]>(`/repos/${repo.full_name}/contributors?per_page=30`),
    ghFetch<GhCommit[]>(`/repos/${repo.full_name}/commits?per_page=80`),
    ghFetch<unknown[]>(`/repos/${repo.full_name}/pulls?state=open&per_page=30`),
    ghFetch<unknown[]>(`/repos/${repo.full_name}/releases?per_page=5`),
    ghFetch<{ name?: string }>(`/repos/${repo.full_name}/readme`),
  ]);

  const languages = langRes.ok ? langRes.data : {};
  const contributors = contribRes.ok
    ? contribRes.data.filter((c) => !!c.login).map((c) => ({ login: c.login, commits: c.contributions }))
    : [];

  const monthCounts = new Map<string, number>();
  if (commitsRes.ok) {
    for (const c of commitsRes.data) {
      const iso = c.commit?.author?.date;
      if (!iso) continue;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      monthCounts.set(key, (monthCounts.get(key) ?? 0) + 1);
    }
  }
  const activity = [...monthCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([ym, commits]) => {
      const [y, m] = ym.split("-").map(Number);
      const label = new Date(Date.UTC(y!, (m ?? 1) - 1, 1)).toLocaleString("en-US", { month: "short" });
      return { month: label, commits };
    });

  const topLangs = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([l]) => l);
  const technologies = [...new Set([...topLangs, ...(repo.topics ?? []).slice(0, 4)])];

  const openPullRequests = pullsRes.ok && Array.isArray(pullsRes.data) ? pullsRes.data.length : 0;
  const recentReleasesCount =
    releasesRes.ok && Array.isArray(releasesRes.data) ? releasesRes.data.length : 0;
  const hasReadme = readmeRes.ok;
  const lastTouchIso = repo.pushed_at ?? repo.updated_at ?? null;
  const maintenanceActive = Boolean(
    lastTouchIso && Date.now() - new Date(lastTouchIso).getTime() <= 45 * 86_400_000,
  );

  return {
    ok: true,
    data: {
      githubId: repo.id,
      fullName: repo.full_name,
      ownerLogin: repo.owner.login,
      name: repo.name,
      description: repo.description,
      htmlUrl: repo.html_url,
      defaultBranch: repo.default_branch ?? "main",
      primaryLanguage: repo.language,
      languages,
      technologies,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      openIssues: repo.open_issues_count ?? 0,
      openPullRequests,
      isFork: repo.fork,
      pushedAt: repo.pushed_at,
      updatedAt: repo.updated_at ?? repo.pushed_at,
      licenseName: repo.license?.spdx_id ?? repo.license?.name ?? null,
      contributors,
      activity,
      health: {
        maintenanceActive,
        hasDocumentationSignal: hasReadme || Boolean(repo.has_wiki),
        openIssuesCount: repo.open_issues_count ?? 0,
        recentReleasesCount,
        contributorCount: contributors.length,
        disclaimer:
          "Contextual public repository indicators only — not a formal security audit or guarantee of code safety.",
      },
      fetchedAt: new Date().toISOString(),
    },
  };
}

/**
 * Verifies whether `githubUsername` actually owns or contributed to `repoUrlOrName`.
 * Prevents claiming uncontributed repositories as one's own project.
 */
export async function verifyGithubRepoContribution(
  githubUsername: string,
  repoUrlOrName: string,
): Promise<{ verified: boolean; commits: number; role: "owner" | "contributor" | null }> {
  const fullName = parseGithubRepoFullName(repoUrlOrName);
  if (!fullName) return { verified: false, commits: 0, role: null };

  const loginLower = githubUsername.trim().toLowerCase();
  const [ownerPart] = fullName.split("/");
  if (ownerPart?.toLowerCase() === loginLower) {
    return { verified: true, commits: 1, role: "owner" };
  }

  const contribRes = await ghFetch<GhContributor[]>(`/repos/${fullName}/contributors?per_page=100`);
  if (contribRes.ok) {
    const hit = contribRes.data.find((c) => c.login?.toLowerCase() === loginLower);
    if (hit && hit.contributions > 0) {
      return { verified: true, commits: hit.contributions, role: "contributor" };
    }
  }

  const authorCommits = await ghFetch<GhCommit[]>(
    `/repos/${fullName}/commits?author=${encodeURIComponent(githubUsername)}&per_page=5`,
  );
  if (authorCommits.ok && authorCommits.data.length > 0) {
    return { verified: true, commits: authorCommits.data.length, role: "contributor" };
  }

  return { verified: false, commits: 0, role: null };
}

export function describeFailure(f: GithubFailure, locale: "en" | "tr" = "en"): string {
  if (locale === "tr") {
    switch (f.reason) {
      case "not_found":
        return "Bu ada sahip bir GitHub kullanıcısı veya kod deposu bulunamadı.";
      case "rate_limited":
        return f.resetAt
          ? `GitHub API istek sınırına ulaşıldı. ${new Date(f.resetAt).toLocaleTimeString("tr-TR")} sonrasında tekrar deneyin.`
          : "GitHub API istek sınırına ulaşıldı. Lütfen daha sonra tekrar deneyin.";
      default:
        return "GitHub servisine şu anda ulaşılamıyor. Lütfen tekrar deneyin.";
    }
  }
  switch (f.reason) {
    case "not_found":
      return "No GitHub user or repository with that identifier was found.";
    case "rate_limited":
      return f.resetAt
        ? `GitHub rate limit reached. Try again after ${new Date(f.resetAt).toLocaleTimeString("en-US")}.`
        : "GitHub rate limit reached. Try again later.";
    default:
      return "GitHub is temporarily unavailable. Please try again.";
  }
}
