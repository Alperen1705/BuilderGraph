# BuilderGraph

**Web3 Developer, Project & Ecosystem Intelligence Platform**

BuilderGraph is an open, bilingual (**EN / TR**) Web3 intelligence platform that helps builders, researchers, and grant teams discover and analyze developers, projects, ecosystems, funding programs, and hackathons in one unified interface. All public discovery features work **without mandatory login**, and the platform runs either in **zero-config local mode** (`.local-data`) or with **optional Supabase persistence**.

**Tech Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Solana Web3.js · Wallet Standard · Supabase · GitHub REST API · React Flow · Recharts

---

## Hackathon Information

- **Event:** Dev3pack Global Hackathon
- **Ecosystem:** Solana
- **Project:** BuilderGraph

---

## Problem

In the Web3 ecosystem, critical builder data is fragmented across silos:
- **Hard to discover builders and projects:** Developer profiles, repositories, and on-chain/ecosystem affiliations live on separate platforms.
- **Scattered project activity:** Tracking commit velocity, contributor breadth, and maintenance health across repositories requires manual effort.
- **Fragmented funding & hackathons:** Grants, bounties, and hackathon results are spread across dozens of portals with no unified comparison.
- **No cross-ecosystem comparison:** Comparing builder density, project maturity, and activity across ecosystems (e.g., Solana, Ethereum, Sui, Aptos) is difficult.

## Solution

BuilderGraph aggregates developer profiles, project repositories, funding programs, and hackathon leaderboards into a single **Dark / Light Technical Grid** interface:
- **Unified Discovery:** Search and filter developers, projects, ecosystems, hackathons, and funding opportunities from one place (`Cmd+K` / `Ctrl+K`).
- **Transparent Scoring:** Explainable **Project Health Score**, **Developer Reputation**, and **Developer-to-Project Matching** without black-box rankings.
- **Actionable Tracking:** Personal **Watchlist** (`/watchlist`) and **Notifications** (`/api/notifications`) that work for guests via `localStorage` and sync to Supabase when signed in.
- **Solana Devnet Identity:** Optional, read-only Solana Devnet wallet connection with cryptographic Ed25519 ownership verification.

---

## Features

| Feature | Status | Description |
| --- | --- | --- |
| **Ecosystem Dashboard** (`/dashboard`) | Completed | Overview metrics, ecosystem distribution, and activity charts. |
| **Developer Explorer & Profiles** (`/developers`) | Completed | Searchable developer directory, reputation breakdown, skills, and **Activity Timeline**. |
| **Project Explorer & Health Score** (`/projects`) | Completed | Project directory, **Project Health Score**, and **Project Milestones**. |
| **Ecosystem Intelligence & Comparison** (`/ecosystems`) | Completed | Ecosystem registry and side-by-side ecosystem comparison. |
| **Network Graph** (`/graph`) | Completed | Interactive developer–project–ecosystem relationship graph powered by React Flow. |
| **Explainable Developer Matching** (`/matching`) | Completed | Transparent matching between developers and projects/teams (`/teams`). |
| **GitHub Integration** (`/api/github/*`) | Completed | Live GitHub user and repository lookup via GitHub REST API. |
| **Funding Intelligence** (`/funding`) | Completed | Funding explorer, supported projects, and local/Supabase application drafts. |
| **Hackathon Intelligence & Leaderboards** (`/hackathons`) | Completed | Hackathon directory with strictly separated Official, Community, and Technical rankings. |
| **Watchlist** (`/watchlist`) | Completed | Follow projects, developers, ecosystems, hackathons, and funding (`localStorage` + Supabase sync). |
| **Notifications** | Completed | Unread badge, category filters, and read/unread state (`/api/notifications`). |
| **Advanced Search** (`Cmd+K`) | Completed | Global command palette searching Developers, Projects, Funding, Hackathons, and Ecosystems. |
| **Solana Devnet Wallet Integration** | Completed | Devnet connection, SOL balance, and Ed25519 message signing verification. *(Cryptographic signing and server-side verification tested with unit fixtures. Manual Phantom/Solflare browser extension testing is pending.)* |

---

## Solana Integration

BuilderGraph uses **Solana Devnet** (`https://api.devnet.solana.com`) for Web3 developer identity and ecosystem interaction. **No Mainnet transactions or real SOL transfers are performed.**

- **Network Configuration:** Centralized in `src/lib/solana/config.ts` (defaults to `devnet` and `https://api.devnet.solana.com`, with wrong-network warning if a non-Devnet cluster is configured).
- **Wallet Standard & Adapters:** Auto-detects **Phantom** and **Solflare** via Wallet Standard (`src/lib/solana/wallet-standard.ts`), with connect/disconnect, public key display, copy-to-clipboard, Explorer links, and mobile fallback.
- **Devnet SOL Balance:** Reads live Devnet SOL balance and account state via `@solana/web3.js` `Connection.getBalance` with manual refresh and RPC error handling.
- **Cryptographic Ownership Verification:**
  1. Client requests a single-use, time-limited (5 min) nonce from `POST /api/wallet/nonce`.
  2. User signs the human-readable challenge message in Phantom/Solflare (`signMessageWithWallet`).
  3. `POST /api/wallet/verify` consumes the nonce (preventing replay attacks) and verifies the Ed25519 signature server-side (`src/lib/solana/verify.ts`).
  4. Verified wallets display a **Verified** badge and, if the user is signed in to BuilderGraph, associate `solana_wallet` with their profile.

---

## Supabase Integration

Supabase is **optional**. When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset, BuilderGraph runs in zero-config local mode.

When configured, Supabase powers:
- **Authentication:** Email/password and optional GitHub OAuth (`/auth/callback`, `/api/auth/*`).
- **Database Schema (`supabase/migrations/`):**
  - `0001_init.sql` — Core tables (`profiles`, `projects`, `ecosystems`, `contributions`).
  - `0002_funding_and_moderation.sql` — Funding opportunities, applications, and moderation reports.
  - `0003_intelligence_and_hackathons.sql` — Hackathons, hackathon entries, and intelligence metadata.
  - `0004_watchlist_and_notifications.sql` — `watchlist_items` and `notifications` with Row Level Security (RLS).

---

## Technology Stack

Verified from `package.json`:
- **Framework:** Next.js `16.4.6` (App Router), React `19.3.1`, TypeScript `6.0.3`
- **Styling:** Tailwind CSS `4.3.5`, `lucide-react`, `geist`
- **Blockchain:** `@solana/web3.js` `1.99.0`, Wallet Standard
- **Backend & Auth:** `@supabase/supabase-js` `2.119.2`, `@supabase/ssr` `0.12.7`
- **Data Visualization:** `@xyflow/react` `13.0.3`, `recharts` `3.11.2`
- **Validation:** `zod` `4.6.7`

---

## Architecture

```text
src/
├── app/
│   ├── (app)/                 # App Router pages (dashboard, developers, projects, ecosystems,
│   │                          # funding, graph, hackathons, matching, settings, teams, watchlist)
│   └── api/                   # REST API routes (auth, funding, github, moderation,
│                              # notifications, profile, projects, search, wallet/nonce, wallet/verify, watchlist)
├── components/
│   ├── layout/                # AppShell, CommandPalette, NotificationCenter
│   ├── providers/             # I18nProvider, ThemeProvider, SolanaWalletProvider
│   ├── shared/                # WatchButton, EcosystemBadge, DataSourceBadge
│   └── ui/                    # Reusable UI primitives
├── lib/
│   ├── auth/                  # Session helpers
│   ├── solana/                # config.ts, wallet-standard.ts, verify.ts
│   ├── supabase/              # Client & server Supabase helpers
│   ├── data.ts                # Data access layer (Supabase + local fallback)
│   ├── project-health.ts      # Explainable Project Health Score
│   └── reputation.ts          # Developer Reputation calculation
└── locales/                   # en.json & tr.json (100% key parity)
```

---

## Getting Started

### Prerequisites
- **Node.js 20+** and **npm** (works on Windows, macOS, and Linux)

### Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/Alperen1705/BuilderGraph.git
cd buildergraph

# 2. Install dependencies
npm install

# 3. Configure environment variables (optional for local mode)
cp .env.example .env.local

# 4. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build & Tests

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Environment Variables

See [`.env.example`](.env.example) for the complete template. Never commit `.env` or `.env.local` to version control.

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | No | Public app URL (default: `http://localhost:3000`). |
| `NEXT_PUBLIC_SOLANA_NETWORK` | No | Solana cluster (`devnet` default). |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | No | Custom Solana RPC URL; defaults to `https://api.devnet.solana.com`. |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Optional Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Optional Supabase anonymous key. |
| `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED` | No | Set `true` only if GitHub OAuth is configured in Supabase. |
| `GITHUB_TOKEN` | No | Server-only read-only PAT to raise GitHub API rate limits (60 → 5,000 req/hr). |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Server-only Supabase service role key. |
| `LOCAL_AUTH_SECRET` | No | HMAC secret for local dev session cookies when Supabase is unset. |

---

## Security

- **No Private Keys or Seed Phrases:** BuilderGraph never requests, stores, or transmits private keys or seed phrases.
- **No Fund Transfers:** Wallet integration is strictly read-only + off-chain message signing on Solana Devnet.
- **Replay & Expiry Protection:** Wallet verification uses cryptographically random, single-use nonces with a 5-minute TTL and server-side Ed25519 signature verification.
- **Separate Auth & Wallet Verification:** Proving ownership of a Solana wallet is independent of BuilderGraph account login.
- **Secret Hygiene:** Server-only secrets (`GITHUB_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `LOCAL_AUTH_SECRET`) are never prefixed with `NEXT_PUBLIC_`.

---

## Roadmap

- **Planned:** Automated periodic GitHub & on-chain indexing workers.
- **Planned:** Multi-chain wallet verification beyond Solana Devnet.
- **In Progress:** End-to-end browser QA with live Phantom and Solflare extensions on Devnet.
