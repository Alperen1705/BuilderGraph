# BuilderGraph

**Blockchain Developer, Project, Network & Funding Intelligence Platform**

BuilderGraph is an open, bilingual (**English / Türkçe**) Web3 intelligence MVP built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Solana Web3.js & Wallet Standard**, **Supabase (Postgres + RLS + Auth + Storage)**, **React Flow**, **Recharts**, and the **GitHub REST API**.

All public discovery, analytics, network mapping, developer matching, GitHub lookup, local grant drafting, and optional Solana wallet features work **immediately without mandatory account creation or login**.

---

## Table of Contents

1. [Feature List](#1-feature-list)
2. [Installation](#2-installation)
3. [Local Development](#3-local-development)
4. [Demo Data & Seed Script](#4-demo-data--seed-script)
5. [Solana Wallet Setup & Security](#5-solana-wallet-setup--security)
6. [GitHub API & Optional OAuth Configuration](#6-github-api--optional-oauth-configuration)
7. [Database Architecture & Supabase Setup](#7-database-architecture--supabase-setup)
8. [Deployment Instructions](#8-deployment-instructions)
9. [Known Limitations & Roadmap](#9-known-limitations--roadmap)

---

## 1. Feature List

- **Zero-Barrier Public Access (No Mandatory Login):** Visitors can explore the General Overview dashboard, Developer Explorer, Project Explorer, Network Graph, Developer Matching, Funding Marketplace, public GitHub lookups, and local browser grant drafts without creating an account.
- **Dark & Light Technical Grid Design System:** High-contrast black/charcoal (`Dark Mode`) and white/off-white (`Light Mode`) technical coordinate interfaces with instant, non-flashing theme persistence (`localStorage` + SSR cookie).
- **Full Bilingual Localization (`EN` / `TR`):** Complete English and Turkish translations across every navigation item, metric, chart, filter, modal, and error message.
- **Optional Solana Wallet Connectivity:** Supports **Phantom**, **Solflare**, and **Solana Wallet Standard** compatible extensions (plus mobile deep-links), defaulting to **Solana Devnet** with environment-based **Mainnet-Beta** configurability and a read-only **Wallet Identity** view.
- **General Overview Intelligence (`/dashboard`):** Ecosystem and activity-window filters (`7D`, `30D`, `90D`, `All`), 6 core metrics, commit/developer/project telemetry charts, stack signals, compact network preview, and funding overview calculated strictly from real/seeded records.
- **Developer & Project Intelligence (`/developers`, `/projects`):** Multi-criteria search, sorting, ecosystem/language/skill/technology filters, voluntary Solana wallet display, and strict visual separation between GitHub-evidenced skills, self-reported skills, and labeled demo roles.
- **Interactive Network Graph (`/graph`):** Multi-ring React Flow topology of ecosystems, projects, contributor links, and shared-contributor collaborations with zoom, pan, neighborhood isolation, and node detail cards.
- **Explainable Developer Matching (`/matching`):** Rule-based matching engine with project presets and transparent point-by-point breakdowns (never opaque compatibility scores).
- **Public GitHub Profile & Repo Lookup:** Server-cached public GitHub API integration (`GITHUB_TOKEN` never leaves the server) with inline profile/repository inspection and rate-limit handling.
- **Funding Explorer & Local Draft Mode (`/funding`):** Browse grants, hackathons, ecosystem funds, bounties, sponsorships, and accelerators; prepare, edit, and export **local browser drafts** without login, or sign in optionally for authenticated provider workflows.

---

## 2. Installation

### Prerequisites
- **Node.js** `>= 20.9.0` (LTS recommended)
- **npm** `>= 10.0.0`

### Clone & Install
```bash
git clone <your-repository-url> buildergraph
cd buildergraph
npm install
```

---

## 3. Local Development

1. Copy the environment template:
   ```bash
   cp .env.example .env.local
   ```
2. *(Optional)* Seed the local workspace database with clearly labeled demo profiles and sample projects:
   ```bash
   npm run seed
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) (or jump directly to [http://localhost:3000/dashboard](http://localhost:3000/dashboard)).

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run seed` | Idempotently generate/update labeled demo profiles & sample projects in `.local-data/db.json` |
| `npm run seed:reset` | Safely remove only `source: "demo"` records while preserving 100% of real user data |
| `npm run typecheck` | Run strict TypeScript validation (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run build` | Build optimized production bundle |
| `npm start` | Start the production server |

---

## 4. Demo Data & Seed Script

BuilderGraph includes an automated demo ecosystem covering **10 developer roles**:
`Solana Developer`, `Rust Developer`, `Smart Contract Developer`, `Frontend Developer`, `Backend Developer`, `Security Researcher`, `Full-Stack Developer`, `DeFi Developer`, `Infrastructure Developer`, and `AI Developer`, along with **12 multi-chain sample projects** (`Solana`, `Ethereum`, `Sui`, `Aptos`) and **sample funding opportunities**.

### Data Integrity & Labeling Rules
- Every generated entity is explicitly tagged with `source: "demo"` and badged in the UI as **`Demo Profile`**, **`Automated Demo Account`**, **`Sample Project`**, or **`Sample Program`**.
- Generated profiles **never** fabricate real GitHub account links, real wallet ownership, funding awards, or verified provider credentials.
- Visitors can toggle demo showcase items on or off at any time using the **Include demo showcase items** switch at the top of explorer and overview pages.
- Running `npm run seed` repeatedly is **100% idempotent** (zero duplicates), and `npm run seed:reset` deletes only demo records without touching real user accounts, projects, or applications.

---

## 5. Solana Wallet Setup & Security

### Supported Wallets
- **Phantom** ([https://phantom.app](https://phantom.app))
- **Solflare** ([https://solflare.com](https://solflare.com))
- Any **Solana Wallet Standard** compatible browser wallet (e.g., Backpack, Brave Wallet, Glow, OKX)

### Network Configuration
By default, BuilderGraph connects to **Solana Devnet**:
```env
NEXT_PUBLIC_SOLANA_NETWORK=devnet
# Optional custom RPC endpoint (defaults to official cluster RPC when blank):
NEXT_PUBLIC_SOLANA_RPC_URL=
```
For future Mainnet deployment, set:
```env
NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta
NEXT_PUBLIC_SOLANA_RPC_URL=https://<your-dedicated-mainnet-rpc-provider>
```

### Strict Security Guarantees
- Wallet connection is **100% optional** and never required to browse or use BuilderGraph.
- BuilderGraph **never** requests or stores seed phrases or private keys.
- BuilderGraph **never** automatically signs messages or transactions, and **never** initiates fund transfers.
- The **Wallet Identity** modal performs strictly read-only public JSON-RPC queries (`getBalance`, `getAccountInfo`, `getSlot`) and handles missing extensions, user-rejected prompts, and RPC network errors gracefully.

---

## 6. GitHub API & Optional OAuth Configuration

### Public GitHub Lookup (`GITHUB_TOKEN` — Recommended)
Public GitHub profile and repository lookup works out-of-the-box without authentication (up to GitHub's anonymous limit of 60 requests/hour per IP, protected by 1-hour server-side response caching).

To raise the limit to **5,000 requests/hour**:
1. Visit **GitHub → Settings → Developer settings → Personal access tokens**.
2. Create a token with **no scopes** (public read-only access).
3. Add it to `.env.local`:
   ```env
   GITHUB_TOKEN=ghp_your_public_readonly_token
   ```
`GITHUB_TOKEN` is imported strictly inside `server-only` modules and is never exposed to client bundles.

### Optional GitHub OAuth (Future / Supabase Auth)
If Supabase is configured and you want optional 1-click GitHub login:
1. Create a GitHub OAuth App with callback URL `https://<your-supabase-ref>.supabase.co/auth/v1/callback`.
2. Enable the GitHub provider in **Supabase → Authentication → Providers → GitHub**.
3. Set `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED=true` in `.env.local`.

---

## 7. Database Architecture & Supabase Setup

BuilderGraph operates seamlessly in two modes:

### Mode A: Zero-Config Local Environment (Default when Supabase env vars are blank)
- Persists data in `.local-data/db.json` and `.local-data/uploads/` (excluded from Git via `.gitignore`).
- Displays a transparent notice indicating local storage is active.
- Supports all public browsing, seeded demo profiles, Solana wallet connection, public GitHub lookup, and optional local account creation.

### Mode B: Configured Supabase Environment (Production / Cloud)
1. Create a Supabase project at [https://supabase.com](https://supabase.com).
2. Run the SQL migrations in **Supabase SQL Editor** (or `supabase db push`) in order:
   1. `supabase/migrations/0001_init.sql` — Core schema, triggers, storage bucket (`avatars`), and Row Level Security (RLS) policies.
   2. `supabase/migrations/0002_funding_and_moderation.sql` — Funding providers, opportunities, applications, private `funding-documents` storage bucket, reviews, milestones, moderation reports, and RLS policies.
3. Add your credentials to `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-public-key>
   SUPABASE_SERVICE_ROLE_KEY=<your-service-role-secret>
   ```
4. In **Supabase → Authentication → URL Configuration**, set Site URL to `http://localhost:3000` (or your production URL) and add `<SITE_URL>/auth/callback` to Redirect URLs.

---

## 8. Deployment Instructions

### Deploying to Vercel (Recommended)
1. Push this repository to GitHub (`.gitignore` automatically excludes `.env*`, `node_modules`, `.next`, and `.local-data`).
2. Import the GitHub repository in **Vercel**.
3. Configure Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SITE_URL` (`https://your-domain.com`)
   - `NEXT_PUBLIC_SOLANA_NETWORK` (`devnet` or `mainnet-beta`)
   - `NEXT_PUBLIC_SOLANA_RPC_URL` *(optional dedicated RPC)*
   - `GITHUB_TOKEN` *(recommended for 5,000 req/hr public GitHub lookup)*
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` *(for persistent multi-user cloud storage)*
4. Deploy — Vercel automatically runs `npm run build`.

### Self-Hosted Node.js
```bash
npm ci
npm run build
npm start
```

---

## 9. Known Limitations & Roadmap

- **No On-Chain Fund Transfers in MVP v1:** Wallet connectivity is intentionally read-only for public identity and cluster inspection. Smart-contract grant escrow and SPL/USDC milestone payouts (`src/lib/funding/onchain-adapter.ts`) are reserved for Phase 2 following independent smart-contract security auditing.
- **Serverless Persistence Without Supabase:** In serverless hosts (such as Vercel) with ephemeral filesystems, configure Supabase environment variables for permanent user-submitted records; without Supabase, all public browsing, demo profiles, GitHub lookups, Solana wallet identity, and browser-local grant drafts continue to work normally.
- **GitHub Public Events Window:** GitHub's public events REST endpoint returns approximately the last 90 days / 300 events; commit counts are displayed as contextual activity signals rather than standalone measures of engineering quality.
- **No-Login Grant Submissions:** Visitors without an account can prepare, save, edit, and export grant drafts locally in their browser (`localStorage`) or follow official external grant links, while direct on-platform provider submission and encrypted document uploads require optional sign-in to prevent spam and protect private files.
