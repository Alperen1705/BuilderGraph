#!/usr/bin/env node
/**
 * BuilderGraph — Automated Demo & Sample Ecosystem Seed Script
 *
 * Usage:
 *   npm run seed          -> Idempotently upserts demo profiles, sample projects & sample grants
 *                            into `.local-data/db.json` without duplicating records or touching real user data.
 *   npm run seed:reset    -> Safely removes ONLY `source === "demo"` records while preserving
 *                            100% of real users, real profiles, real projects & applications.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, ".local-data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const DAY = 86_400_000;
const NOW = Date.now();
const ago = (days) => new Date(NOW - days * DAY).toISOString();
const fromNow = (days) => new Date(NOW + days * DAY).toISOString();
const agoDate = (days) => new Date(NOW - days * DAY).toISOString().slice(0, 10);
const MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];

function emptyDb() {
  return {
    users: [],
    developers: [],
    projects: [],
    fundingProviders: [],
    fundingOpportunities: [],
    fundingApplications: [],
    fundingRecords: [],
    moderationReports: [],
  };
}

function loadDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) return emptyDb();
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    return { ...emptyDb(), ...parsed };
  } catch {
    return emptyDb();
  }
}

function saveDb(db) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

const DEV_SPECS = [
  {
    username: "ada-anchor",
    name: "Ada Okonkwo",
    primaryRole: "Solana Developer",
    bio: "Automated demo Solana Developer focused on Anchor program architecture, CPI composability and concentrated-liquidity AMMs.",
    ecosystems: ["solana", "ethereum"],
    declared: ["Solana", "Rust", "Anchor", "DeFi", "Smart Contract Security"],
    inferred: [
      ["Solana", "Sample Anchor CPI & SPL token program modules"],
      ["Rust", "62% of sample repository codebase"],
      ["Anchor", "anchor-lang workspace across 3 sample protocols"],
    ],
    languages: [["Rust", 62], ["TypeScript", 24], ["Solidity", 9], ["Shell", 5]],
    location: "Lagos, Nigeria",
    lastActiveDays: 1,
    followers: 842,
    publicRepos: 38,
    contributions: [
      ["orbit-swap", "Core maintainer", 412, 96, 640, 1],
      ["kiln-lend", "Contributor", 138, 31, 380, 6],
      ["sentinel-audit", "Contributor", 44, 12, 200, 20],
    ],
    own: [["anchor-amm-notes", "Sample worked examples of constant-product AMMs in Anchor.", "Rust", 214, 12]],
  },
  {
    username: "zk-tomas",
    name: "Tomás Ferreira",
    primaryRole: "Rust Developer",
    bio: "Automated demo Rust Developer building zero-knowledge state compression, concurrent Merkle trees and light-client verifiers.",
    ecosystems: ["solana", "ethereum", "aptos"],
    declared: ["Rust", "Cryptography", "Zero Knowledge", "Solana"],
    inferred: [
      ["Rust", "74% of sample repository codebase"],
      ["Cryptography", "Curve arithmetic and concurrent Merkle proof crates"],
    ],
    languages: [["Rust", 74], ["C", 12], ["TypeScript", 8], ["Python", 6]],
    location: "Lisbon, Portugal",
    lastActiveDays: 4,
    followers: 655,
    publicRepos: 26,
    contributions: [
      ["pulse-oracle", "Core maintainer", 244, 40, 520, 4],
      ["lattice-rpc", "Contributor", 61, 13, 280, 18],
      ["aptos-telemetry", "Contributor", 39, 9, 190, 22],
    ],
    own: [["merkle-lab", "Sample benchmarks for concurrent sparse Merkle trees in Rust.", "Rust", 143, 14]],
  },
  {
    username: "mira-dao",
    name: "Mira Kovač",
    primaryRole: "Smart Contract Developer",
    bio: "Automated demo Smart Contract Developer designing on-chain governance, timelock execution and multi-chain vault contracts.",
    ecosystems: ["solana", "ethereum", "sui"],
    declared: ["Rust", "Anchor", "Solidity", "Move", "Governance"],
    inferred: [
      ["Anchor", "Composable vote-weight & timelock smart contracts"],
      ["Solidity", "Cross-chain governance executor modules"],
      ["Move", "Object-capability vault modules on Sui"],
    ],
    languages: [["Rust", 44], ["Solidity", 28], ["Move", 16], ["TypeScript", 12]],
    location: "Zagreb, Croatia",
    lastActiveDays: 5,
    followers: 276,
    publicRepos: 24,
    contributions: [
      ["civic-dao", "Core maintainer", 334, 71, 430, 5],
      ["move-vault", "Core maintainer", 148, 32, 260, 8],
      ["kiln-lend", "Contributor", 29, 8, 140, 35],
    ],
    own: [["vote-weight-lib", "Sample composable vote-weight plugins for governance realms.", "Rust", 89, 11]],
  },
  {
    username: "sol-sam",
    name: "Samira Haddad",
    primaryRole: "Frontend Developer",
    bio: "Automated demo Frontend Developer crafting high-density telemetry interfaces, wallet flows and accessible Web3 design systems.",
    ecosystems: ["solana", "sui"],
    declared: ["TypeScript", "React", "Next.js", "Tailwind CSS", "Design Systems"],
    inferred: [
      ["TypeScript", "80% of sample repository codebase"],
      ["React", "Interactive orderbook & analytics UI kits"],
      ["Next.js", "App Router frontends across 4 sample projects"],
    ],
    languages: [["TypeScript", 80], ["CSS", 14], ["JavaScript", 6]],
    location: "Amman, Jordan",
    lastActiveDays: 1,
    followers: 298,
    publicRepos: 41,
    contributions: [
      ["mintlane", "Core maintainer", 311, 83, 400, 1],
      ["halo-wallet", "Contributor", 63, 19, 190, 6],
      ["civic-dao", "Contributor", 94, 21, 220, 10],
    ],
    own: [["chart-kit", "Sample technical chart primitives for on-chain telemetry.", "TypeScript", 112, 5]],
  },
  {
    username: "grace-pay",
    name: "Grace Mwangi",
    primaryRole: "Backend Developer",
    bio: "Automated demo Backend Developer engineering stablecoin settlement pipelines, idempotent webhook relays and merchant APIs.",
    ecosystems: ["solana", "ethereum"],
    declared: ["TypeScript", "Backend Development", "Go", "PostgreSQL", "Payments"],
    inferred: [
      ["Backend Development", "Distributed settlement & webhook worker services"],
      ["TypeScript", "64% of sample repository codebase"],
      ["Go", "High-throughput ledger reconciliation daemons"],
    ],
    languages: [["TypeScript", 64], ["Go", 25], ["Rust", 11]],
    location: "Nairobi, Kenya",
    lastActiveDays: 3,
    followers: 254,
    publicRepos: 36,
    contributions: [
      ["drift-pay", "Core maintainer", 398, 87, 480, 3],
      ["halo-wallet", "Contributor", 76, 19, 260, 14],
    ],
    own: [["checkout-sdk", "Sample merchant settlement webhook engine for USDC rails.", "TypeScript", 121, 6]],
  },
  {
    username: "kestrel-labs",
    name: "Ingrid Solberg",
    primaryRole: "Security Researcher",
    bio: "Automated demo Security Researcher specializing in Anchor static analysis, stateful fuzzing harnesses and formal invariant checks.",
    ecosystems: ["solana", "ethereum", "sui"],
    declared: ["Smart Contract Security", "Rust", "Anchor", "Auditing", "Fuzzing"],
    inferred: [
      ["Smart Contract Security", "AST lint rules and stateful fuzzing suites"],
      ["Rust", "61% of sample repository codebase"],
    ],
    languages: [["Rust", 61], ["Python", 19], ["Solidity", 12], ["Move", 8]],
    location: "Bergen, Norway",
    lastActiveDays: 2,
    followers: 1204,
    publicRepos: 29,
    contributions: [
      ["sentinel-audit", "Core maintainer", 301, 58, 500, 2],
      ["orbit-swap", "Security reviewer", 36, 22, 410, 15],
      ["move-vault", "Reviewer", 24, 9, 160, 21],
    ],
    own: [["anchor-lint-rules", "Sample static analysis rules for signer pitfalls.", "Rust", 390, 4]],
  },
  {
    username: "borkdev",
    name: "Mateo Ruiz",
    primaryRole: "Full-Stack Developer",
    bio: "Automated demo Full-Stack Developer shipping Solana Wallet Standard adapters, TypeScript SDKs and end-to-end dApp stacks.",
    ecosystems: ["solana"],
    declared: ["TypeScript", "React", "Rust", "Solana", "Wallet Integration", "Backend Development"],
    inferred: [
      ["TypeScript", "68% of sample repository codebase"],
      ["Wallet Integration", "Maintains sample Wallet Standard adapter bindings"],
      ["React", "Full-stack dApp templates and hooks"],
    ],
    languages: [["TypeScript", 68], ["Rust", 18], ["CSS", 8], ["Go", 6]],
    location: "Madrid, Spain",
    lastActiveDays: 0,
    followers: 521,
    publicRepos: 54,
    contributions: [
      ["halo-wallet", "Core maintainer", 689, 144, 720, 0],
      ["drift-pay", "Contributor", 102, 28, 300, 4],
      ["cortex-agent", "Contributor", 64, 17, 150, 5],
    ],
    own: [["wallet-kit-lite", "Sample lightweight Solana Wallet Standard hooks for React 19.", "TypeScript", 186, 2]],
  },
  {
    username: "nova-chen",
    name: "Wei Chen",
    primaryRole: "DeFi Developer",
    bio: "Automated demo DeFi Developer building isolated lending markets, oracle staleness guards and liquidation simulation models.",
    ecosystems: ["solana", "ethereum"],
    declared: ["DeFi", "Rust", "Anchor", "Solana", "Python"],
    inferred: [
      ["DeFi", "Core lending pool & liquidation engine modules"],
      ["Rust", "51% of sample repository codebase"],
      ["Python", "Monte Carlo risk simulation scripts"],
    ],
    languages: [["Rust", 51], ["Python", 31], ["TypeScript", 18]],
    location: "Singapore",
    lastActiveDays: 4,
    followers: 389,
    publicRepos: 23,
    contributions: [
      ["kiln-lend", "Core maintainer", 356, 64, 450, 4],
      ["orbit-swap", "Contributor", 71, 15, 300, 19],
      ["pulse-oracle", "Contributor", 42, 11, 210, 24],
    ],
    own: [["liquidation-sim", "Sample agent-based simulator for DeFi lending market stress tests.", "Python", 107, 9]],
  },
  {
    username: "lumen-rs",
    name: "Priya Raman",
    primaryRole: "Infrastructure Developer",
    bio: "Automated demo Infrastructure Developer working on Solana Geyser plugins, low-latency gRPC indexers and validator observability.",
    ecosystems: ["solana", "aptos"],
    declared: ["Rust", "Go", "Backend Development", "Indexing", "PostgreSQL", "DevOps"],
    inferred: [
      ["Rust", "66% of sample repository codebase"],
      ["Indexing", "Geyser account-diff streaming pipeline"],
      ["Go", "Prometheus RPC telemetry exporters"],
    ],
    languages: [["Rust", 66], ["Go", 18], ["SQL", 10], ["TypeScript", 6]],
    location: "Bengaluru, India",
    lastActiveDays: 2,
    followers: 477,
    publicRepos: 35,
    contributions: [
      ["lattice-rpc", "Core maintainer", 523, 77, 560, 2],
      ["pulse-oracle", "Contributor", 120, 26, 330, 8],
      ["aptos-telemetry", "Core maintainer", 164, 34, 240, 6],
      ["cortex-agent", "Contributor", 53, 12, 140, 7],
    ],
    own: [["geyser-pg-sink", "Sample account-update streaming sink into PostgreSQL.", "Rust", 198, 5]],
  },
  {
    username: "arin-ai",
    name: "Arin Yılmaz",
    primaryRole: "AI Developer",
    bio: "Automated demo AI Developer building verifiable inference relays, autonomous DeFi risk agents and structured on-chain telemetry pipelines.",
    ecosystems: ["solana", "ethereum"],
    declared: ["Python", "Rust", "TypeScript", "AI Agents", "Solana", "Backend Development"],
    inferred: [
      ["Python", "48% of sample codebase; model evaluation & agent toolchains"],
      ["Rust", "Verifiable attestation & oracle relay programs"],
      ["TypeScript", "MCP & structured telemetry SDKs"],
    ],
    languages: [["Python", 48], ["Rust", 30], ["TypeScript", 22]],
    location: "Istanbul, Türkiye",
    lastActiveDays: 1,
    followers: 612,
    publicRepos: 28,
    contributions: [
      ["cortex-agent", "Core maintainer", 342, 69, 290, 1],
      ["pulse-oracle", "Contributor", 68, 16, 210, 9],
      ["sentinel-audit", "Contributor", 39, 10, 150, 14],
    ],
    own: [["solana-agent-eval", "Sample deterministic benchmark harness for on-chain AI copilot actions.", "Python", 264, 3]],
  },
];

const PROJECT_SPECS = [
  {
    slug: "orbit-swap",
    name: "Orbit Swap",
    ecosystem: "solana",
    stage: "mainnet",
    category: "DeFi",
    status: "active",
    description: "Sample concentrated-liquidity AMM protocol with composable CPI hooks.",
    about: "Orbit Swap is a clearly labeled Sample Project illustrating protocol contributors, commit cadence and DeFi stack dependencies.",
    technologies: ["Rust", "Anchor", "TypeScript", "Solana"],
    stars: 1840,
    activity: [88, 102, 97, 131, 118, 142],
    updates: [[2, "v2.4 CPI hooks interface", "Sample release note modeling pre- and post-swap liquidity hooks."]],
  },
  {
    slug: "kiln-lend",
    name: "Kiln Lend",
    ecosystem: "solana",
    stage: "testnet",
    category: "DeFi",
    status: "active",
    description: "Sample isolated-market lending protocol with automated risk circuit breakers.",
    about: "Kiln Lend is a fictional Sample Project demonstrating DeFi contributor overlap.",
    technologies: ["Rust", "Anchor", "Python", "Solana"],
    stars: 960,
    activity: [64, 71, 80, 66, 92, 98],
    updates: [[4, "Isolated collateral tiers", "Configurable LTV and liquidation thresholds on Devnet."]],
  },
  {
    slug: "halo-wallet",
    name: "Halo Wallet Kit",
    ecosystem: "solana",
    stage: "mainnet",
    category: "Wallet",
    status: "active",
    description: "Sample Wallet Standard client adapter and human-readable transaction simulator.",
    about: "Halo Wallet Kit is a Sample Project modeling a TypeScript-heavy client SDK.",
    technologies: ["TypeScript", "React", "Rust", "Solana"],
    stars: 2310,
    activity: [140, 152, 160, 149, 171, 186],
    updates: [[1, "Transaction simulation preview", "Decodes SPL & Anchor instruction accounts before user approval."]],
  },
  {
    slug: "cortex-agent",
    name: "Cortex Agent Mesh",
    ecosystem: "solana",
    stage: "mvp",
    category: "AI & Agents",
    status: "building",
    description: "Sample verifiable AI agent telemetry and oracle attestation pipeline for Solana.",
    about: "Cortex Agent Mesh showcases AI, Infrastructure and Full-Stack developer collaboration.",
    technologies: ["Python", "Rust", "TypeScript", "AI Agents", "Solana"],
    stars: 1290,
    activity: [35, 52, 68, 84, 109, 134],
    updates: [[1, "Deterministic inference receipts", "Sample attestation schema for reproducible off-chain model evaluations."]],
  },
  {
    slug: "lattice-rpc",
    name: "Lattice RPC & Indexer",
    ecosystem: "solana",
    stage: "mainnet",
    category: "Infrastructure",
    status: "active",
    description: "Sample Geyser account-streaming indexer and low-latency gRPC query layer.",
    about: "Lattice RPC demonstrates Solana infrastructure engineering across Rust, Go and PostgreSQL.",
    technologies: ["Rust", "Go", "PostgreSQL", "Solana"],
    stars: 1350,
    activity: [92, 99, 105, 111, 108, 126],
    updates: [[5, "Filtered account-diff gRPC stream", "Sub-second slot subscription filters for DeFi indexers."]],
  },
  {
    slug: "sentinel-audit",
    name: "Sentinel Audit Suite",
    ecosystem: "solana",
    stage: "mainnet",
    category: "Security",
    status: "active",
    description: "Sample open static analysis rules and stateful fuzzer for Anchor programs.",
    about: "Sentinel Audit Suite models security research tooling and cross-project code reviews.",
    technologies: ["Rust", "Python", "Smart Contract Security", "Solana"],
    stars: 880,
    activity: [39, 44, 51, 47, 55, 64],
    updates: [[3, "Stateful CPI fuzz runner", "Multi-instruction invariant runner for Anchor workspaces."]],
  },
  {
    slug: "pulse-oracle",
    name: "Pulse Oracle",
    ecosystem: "solana",
    stage: "testnet",
    category: "Infrastructure",
    status: "active",
    description: "Sample pull-based low-latency price & volatility feed network.",
    about: "Pulse Oracle connects Rust cryptography, infrastructure and AI data-feed contributors.",
    technologies: ["Rust", "Go", "Cryptography", "Solana"],
    stars: 1120,
    activity: [52, 49, 61, 58, 73, 79],
    updates: [[8, "Confidence interval bands", "Feeds include volatility-weighted confidence intervals."]],
  },
  {
    slug: "drift-pay",
    name: "Drift Pay Rails",
    ecosystem: "solana",
    stage: "testnet",
    category: "Payments",
    status: "building",
    description: "Sample stablecoin merchant settlement API and non-custodial checkout SDK.",
    about: "Drift Pay Rails demonstrates payments backend and SDK collaboration.",
    technologies: ["TypeScript", "Go", "PostgreSQL", "Solana"],
    stars: 540,
    activity: [33, 41, 55, 62, 70, 82],
    updates: [[4, "Webhook reconciliation worker", "Idempotent USDC settlement confirmation pipeline."]],
  },
  {
    slug: "mintlane",
    name: "Mintlane Studio",
    ecosystem: "solana",
    stage: "mainnet",
    category: "NFT",
    status: "maintenance",
    description: "Sample compressed digital asset toolkit and creator storefront.",
    about: "Mintlane Studio models frontend design-system and state-compression usage.",
    technologies: ["TypeScript", "Next.js", "React", "Solana"],
    stars: 640,
    activity: [71, 60, 52, 48, 44, 41],
    updates: [[14, "Merkle tree batch mint UI", "Updated batch mint estimator for state-compressed assets."]],
  },
  {
    slug: "civic-dao",
    name: "Civic Governance Kit",
    ecosystem: "ethereum",
    stage: "mainnet",
    category: "Governance",
    status: "active",
    description: "Sample modular governance and cross-chain timelock execution framework.",
    about: "Civic Governance Kit demonstrates multi-chain Ethereum & Solana contributor links.",
    technologies: ["Solidity", "Rust", "TypeScript", "Governance"],
    stars: 730,
    activity: [34, 38, 42, 44, 49, 53],
    updates: [[7, "Time-bound vote delegation", "Sub-delegation expiry enforcement in Solidity & Anchor."]],
  },
  {
    slug: "move-vault",
    name: "Move Object Vault",
    ecosystem: "sui",
    stage: "testnet",
    category: "DeFi",
    status: "building",
    description: "Sample capability-secured treasury and milestone vault built with Move.",
    about: "Move Object Vault illustrates multi-chain architecture support on Sui.",
    technologies: ["Move", "Rust", "TypeScript"],
    stars: 410,
    activity: [22, 29, 34, 41, 46, 54],
    updates: [[6, "Capability rotation guard", "Added auditable guardian rotation policies on Sui Testnet."]],
  },
  {
    slug: "aptos-telemetry",
    name: "Aptos Node Telemetry",
    ecosystem: "aptos",
    stage: "mvp",
    category: "Infrastructure",
    status: "active",
    description: "Sample validator metrics exporter and consensus latency dashboard for Aptos.",
    about: "Aptos Node Telemetry illustrates multi-chain infrastructure tracking on Aptos.",
    technologies: ["Rust", "Go", "DevOps"],
    stars: 365,
    activity: [18, 24, 27, 33, 39, 45],
    updates: [[9, "Consensus round histogram", "Added Prometheus collector for round latency percentiles."]],
  },
];

const SAMPLE_OPPORTUNITIES = [
  {
    id: "demo-opp-1",
    providerId: "demo-prov-solana-eco",
    providerName: "Solana Open Infrastructure Grants (Demo)",
    providerSlug: "solana-open-grants-demo",
    providerType: "foundation",
    providerVerified: false,
    slug: "solana-developer-tooling-grants",
    title: "Solana Developer Tooling & Indexing Grants",
    summary: "Sample milestone-based grants for open-source SDKs, indexers and security tools on Solana.",
    description: "Sample program modeling milestone-based grants for open-source developer tools, Anchor testing frameworks and indexing pipelines.",
    fundingType: "grant",
    ecosystems: ["solana"],
    categories: ["Infrastructure", "Security", "AI & Agents"],
    minAmount: 15000,
    maxAmount: 75000,
    currency: "USDC",
    deadline: fromNow(45),
    requiredStage: "mvp",
    eligibility: "Open-source MIT/Apache-2.0 repository and public technical architecture.",
    officialUrl: "https://solana.org/grants",
    status: "open",
    isVerified: false,
    createdBy: null,
    createdAt: agoDate(40),
    source: "demo",
  },
  {
    id: "demo-opp-2",
    providerId: "demo-prov-defi-dao",
    providerName: "Orbit DeFi Ecosystem DAO (Demo)",
    providerSlug: "orbit-ecosystem-dao-demo",
    providerType: "dao",
    providerVerified: false,
    slug: "composable-defi-hooks-ecosystem-fund",
    title: "Composable DeFi & Liquidity Ecosystem Fund",
    summary: "Sample ecosystem capital call for DeFi protocols, risk engines and payment rails.",
    description: "Sample program modeling early-to-testnet DeFi liquidity and stablecoin rail grants.",
    fundingType: "ecosystem_fund",
    ecosystems: ["solana", "ethereum"],
    categories: ["DeFi", "Payments"],
    minAmount: 25000,
    maxAmount: 150000,
    currency: "USDC",
    deadline: fromNow(22),
    requiredStage: "testnet",
    eligibility: "Working prototype or devnet/testnet deployment.",
    officialUrl: "https://solana.org",
    status: "open",
    isVerified: false,
    createdBy: null,
    createdAt: agoDate(25),
    source: "demo",
  },
];

function buildSeedPayload() {
  const developers = DEV_SPECS.map((spec) => {
    const contributions = spec.contributions.map(([slug, role, commits, prs, since, last]) => ({
      repo: `demo-sample/${slug}`,
      repoUrl: `/projects/${slug}`,
      projectSlug: slug,
      role,
      commits,
      pullRequests: prs,
      since: ago(since),
      lastAt: ago(last),
    }));
    const contributed = spec.contributions.map(([slug, , commits, , , last]) => ({
      name: slug,
      fullName: `demo-sample/${slug}`,
      description: `Sample repository for ${PROJECT_SPECS.find((p) => p.slug === slug)?.name ?? slug} (Demo).`,
      url: `/projects/${slug}`,
      language: spec.languages[0]?.[0] ?? null,
      stars: Math.round((PROJECT_SPECS.find((p) => p.slug === slug)?.stars ?? 0) * 0.9),
      forks: Math.round(commits / 6),
      pushedAt: ago(last),
      isFork: false,
      relation: "contributor",
      projectSlug: slug,
    }));
    const owned = spec.own.map(([name, description, language, stars, pushed]) => ({
      name,
      fullName: `${spec.username}/${name}`,
      description: `[Sample Repo] ${description}`,
      url: `/developers/${spec.username}`,
      language,
      stars,
      forks: Math.round(stars / 7),
      pushedAt: ago(pushed),
      isFork: false,
      relation: "owner",
    }));
    return {
      id: `demo-dev-${spec.username}`,
      userId: null,
      username: spec.username,
      githubUsername: null,
      name: spec.name,
      primaryRole: spec.primaryRole,
      walletAddress: null,
      avatarUrl: null,
      bio: spec.bio,
      githubUrl: "",
      ecosystems: spec.ecosystems,
      declaredSkills: spec.declared,
      inferredSkills: spec.inferred.map(([name, evidence]) => ({ name, evidence })),
      languages: spec.languages.map(([name, percent]) => ({ name, percent })),
      repositories: [...owned, ...contributed],
      contributions,
      location: spec.location,
      showLocation: Boolean(spec.location),
      isPublic: true,
      lastActiveAt: ago(spec.lastActiveDays),
      githubSyncedAt: null,
      createdAt: ago(180 + spec.lastActiveDays),
      followers: spec.followers,
      publicRepos: spec.publicRepos,
      source: "demo",
    };
  });

  const projects = PROJECT_SPECS.map((spec) => ({
    id: `demo-proj-${spec.slug}`,
    ownerUserId: null,
    slug: spec.slug,
    name: spec.name,
    description: spec.description,
    about: spec.about,
    ecosystem: spec.ecosystem,
    category: spec.category,
    status: spec.status,
    stage: spec.stage,
    repoUrl: "",
    website: "",
    technologies: spec.technologies,
    activity: spec.activity.map((commits, i) => ({ month: MONTHS[i], commits })),
    updates: spec.updates.map(([d, title, summary]) => ({ date: ago(d), title, summary })),
    contributors: developers
      .filter((d) => d.contributions.some((c) => c.projectSlug === spec.slug))
      .map((d) => d.username),
    stars: spec.stars,
    createdAt: ago(200),
    updatedAt: ago(spec.updates[0]?.[0] ?? 10),
    source: "demo",
  }));

  return { developers, projects, opportunities: SAMPLE_OPPORTUNITIES };
}

function run() {
  const isReset = process.argv.includes("--reset");
  const db = loadDb();

  const realDevs = db.developers.filter((d) => d.source !== "demo");
  const realProjs = db.projects.filter((p) => p.source !== "demo");
  const realOpps = db.fundingOpportunities.filter((o) => o.source !== "demo");
  const realProviders = db.fundingProviders.filter((p) => p.source !== "demo");
  const realRecords = db.fundingRecords.filter((r) => r.source !== "demo");

  if (isReset) {
    const removedDevs = db.developers.length - realDevs.length;
    const removedProjs = db.projects.length - realProjs.length;
    const removedOpps = db.fundingOpportunities.length - realOpps.length;

    db.developers = realDevs;
    db.projects = realProjs;
    db.fundingOpportunities = realOpps;
    db.fundingProviders = realProviders;
    db.fundingRecords = realRecords;
    saveDb(db);

    console.log(
      `[seed:reset] Removed ${removedDevs} demo profiles, ${removedProjs} sample projects, and ${removedOpps} sample opportunities.`,
    );
    console.log(
      `[seed:reset] Preserved ${db.users.length} real users, ${realDevs.length} real profiles, ${realProjs.length} real projects, and ${db.fundingApplications.length} real applications.`,
    );
    return;
  }

  const { developers, projects, opportunities } = buildSeedPayload();
  const realDevHandles = new Set(realDevs.map((d) => d.username.toLowerCase()));
  const realProjSlugs = new Set(realProjs.map((p) => p.slug.toLowerCase()));
  const realOppSlugs = new Set(realOpps.map((o) => o.slug.toLowerCase()));

  // Replace demo items cleanly (idempotent upsert, never colliding with real user handles/slugs)
  db.developers = [
    ...realDevs,
    ...developers.filter((d) => !realDevHandles.has(d.username.toLowerCase())),
  ];
  db.projects = [
    ...realProjs,
    ...projects.filter((p) => !realProjSlugs.has(p.slug.toLowerCase())),
  ];
  db.fundingOpportunities = [
    ...realOpps,
    ...opportunities.filter((o) => !realOppSlugs.has(o.slug.toLowerCase())),
  ];

  saveDb(db);
  console.log(
    `[seed] Seeded ${db.developers.length - realDevs.length} automated demo profiles (10 roles), ${db.projects.length - realProjs.length} sample projects, and ${db.fundingOpportunities.length - realOpps.length} sample opportunities into .local-data/db.json.`,
  );
  console.log(
    `[seed] Real records untouched: ${db.users.length} users, ${realDevs.length} profiles, ${realProjs.length} projects.`,
  );
}

run();
