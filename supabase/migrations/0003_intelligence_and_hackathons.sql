-- BuilderGraph Intelligence & Hackathon Module (v3)
-- Apply with `supabase db push` or in the Supabase SQL Editor after 0001 and 0002.

-- ---------------------------------------------------------------------------
-- 1. hackathons
-- ---------------------------------------------------------------------------
create table if not exists public.hackathons (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  slug           text not null unique check (slug ~ '^[a-z0-9-]+$'),
  organizer      text not null,
  description    text not null default '',
  ecosystem      text not null default 'solana',
  start_date     date not null,
  end_date       date not null,
  status         text not null default 'upcoming' check (status in ('active', 'upcoming', 'completed')),
  official_url   text,
  submission_url text,
  created_at     timestamptz not null default now()
);

create index if not exists hackathons_status_idx on public.hackathons (status);
create index if not exists hackathons_ecosystem_idx on public.hackathons (ecosystem);

-- ---------------------------------------------------------------------------
-- 2. hackathon_projects
-- ---------------------------------------------------------------------------
create table if not exists public.hackathon_projects (
  id                  uuid primary key default gen_random_uuid(),
  hackathon_id        uuid not null references public.hackathons (id) on delete cascade,
  project_id          uuid not null references public.projects (id) on delete cascade,
  team_name           text not null,
  category            text not null default 'DeFi',
  submission_url      text,
  demo_url            text,
  github_repo_url     text,
  official_rank       integer,
  award               text,
  official_score      numeric(6, 2),
  official_result_url text,
  result_verified_at  timestamptz,
  created_at          timestamptz not null default now(),
  unique (hackathon_id, project_id)
);

create index if not exists hackathon_projects_hackathon_idx on public.hackathon_projects (hackathon_id);
create index if not exists hackathon_projects_project_idx on public.hackathon_projects (project_id);

-- ---------------------------------------------------------------------------
-- 3. hackathon_votes (for optional community ranking)
-- ---------------------------------------------------------------------------
create table if not exists public.hackathon_votes (
  id                   uuid primary key default gen_random_uuid(),
  hackathon_id         uuid not null references public.hackathons (id) on delete cascade,
  hackathon_project_id uuid not null references public.hackathon_projects (id) on delete cascade,
  voter_user_id        uuid not null references public.users (id) on delete cascade,
  created_at           timestamptz not null default now(),
  unique (hackathon_id, voter_user_id)
);

-- ---------------------------------------------------------------------------
-- 4. project_watchlist (optional authenticated watchlist persistence)
-- ---------------------------------------------------------------------------
create table if not exists public.project_watchlist (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, project_id)
);

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
alter table public.hackathons enable row level security;
alter table public.hackathon_projects enable row level security;
alter table public.hackathon_votes enable row level security;
alter table public.project_watchlist enable row level security;

-- Public read access for hackathons & participating projects
create policy "hackathons_public_read"
  on public.hackathons for select using (true);

create policy "hackathon_projects_public_read"
  on public.hackathon_projects for select using (true);

-- Authenticated users can read aggregate votes and manage their own single vote per hackathon
create policy "hackathon_votes_public_read"
  on public.hackathon_votes for select using (true);

create policy "hackathon_votes_own_insert"
  on public.hackathon_votes for insert with check (auth.uid() = voter_user_id);

create policy "hackathon_votes_own_delete"
  on public.hackathon_votes for delete using (auth.uid() = voter_user_id);

-- Authenticated users manage only their own watchlist
create policy "watchlist_own_select"
  on public.project_watchlist for select using (auth.uid() = user_id);

create policy "watchlist_own_insert"
  on public.project_watchlist for insert with check (auth.uid() = user_id);

create policy "watchlist_own_delete"
  on public.project_watchlist for delete using (auth.uid() = user_id);
