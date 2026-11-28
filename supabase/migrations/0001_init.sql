-- BuilderGraph schema (v1)
-- Apply with `supabase db push` or paste into the Supabase SQL editor.

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- ecosystems: data-driven so new chains are a row, not a migration.
-- ---------------------------------------------------------------------------
create table public.ecosystems (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null,
  chain_type  text not null default 'l1',
  color       text,
  is_active   boolean not null default true,   -- counted as "supported" in the UI
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- users: application row for each auth.users entry.
-- ---------------------------------------------------------------------------
create table public.users (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url   text,
  role         text not null default 'developer' check (role in ('developer', 'project_owner', 'admin')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger users_updated before update on public.users
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- developer_profiles
--   username        public URL handle (lowercase), chosen by the user
--   github_username ONLY set from a verified GitHub identity (column is not writable by clients)
--   *_tags / project_* denormalised search columns, maintained by triggers (not writable by clients)
-- ---------------------------------------------------------------------------
create table public.developer_profiles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid unique references public.users (id) on delete cascade,
  username           text not null unique check (username ~ '^[a-z0-9][a-z0-9-]{1,38}$'),
  github_username    text unique,
  display_name       text,
  bio                text check (char_length(bio) <= 500),
  avatar_url         text,
  location           text check (char_length(location) <= 80),
  show_location      boolean not null default false,
  is_public          boolean not null default false,   -- users opt in to being listed
  followers          integer not null default 0,
  public_repos       integer not null default 0,
  languages          jsonb not null default '[]'::jsonb,   -- [{ "name": "Rust", "percent": 62 }]
  activity           jsonb not null default '[]'::jsonb,   -- [{ "week": "2026-11-02", "commits": 12 }]
  language_tags      text[] not null default '{}',
  skill_tags         text[] not null default '{}',
  ecosystem_slugs    text[] not null default '{}',
  project_categories text[] not null default '{}',
  project_count      integer not null default 0,
  last_active_at     timestamptz,
  github_synced_at   timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index developer_profiles_last_active_idx on public.developer_profiles (last_active_at desc nulls last);
create index developer_profiles_followers_idx on public.developer_profiles (followers desc);
create index developer_profiles_public_idx on public.developer_profiles (is_public) where is_public;
create index developer_profiles_lang_idx on public.developer_profiles using gin (language_tags);
create index developer_profiles_skill_idx on public.developer_profiles using gin (skill_tags);
create index developer_profiles_eco_idx on public.developer_profiles using gin (ecosystem_slugs);
create index developer_profiles_cat_idx on public.developer_profiles using gin (project_categories);
create index developer_profiles_username_trgm on public.developer_profiles using gin (username gin_trgm_ops);
create index developer_profiles_name_trgm on public.developer_profiles using gin (display_name gin_trgm_ops);
create trigger developer_profiles_updated before update on public.developer_profiles
  for each row execute function public.set_updated_at();

create table public.developer_ecosystems (
  developer_id uuid not null references public.developer_profiles (id) on delete cascade,
  ecosystem_id uuid not null references public.ecosystems (id) on delete cascade,
  primary key (developer_id, ecosystem_id)
);

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}$'),
  name          text not null check (char_length(name) between 2 and 80),
  description   text not null default '' check (char_length(description) <= 2000),
  ecosystem_id  uuid not null references public.ecosystems (id),
  category      text not null check (char_length(category) between 2 and 40),
  status        text not null default 'active' check (status in ('active', 'building', 'maintenance', 'archived')),
  website_url   text check (website_url ~ '^https?://'),
  logo_url      text,
  technologies  text[] not null default '{}',
  owner_user_id uuid references public.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index projects_ecosystem_idx on public.projects (ecosystem_id);
create index projects_category_idx on public.projects (category);
create index projects_owner_idx on public.projects (owner_user_id);
create index projects_name_trgm on public.projects using gin (name gin_trgm_ops);
create trigger projects_updated before update on public.projects
  for each row execute function public.set_updated_at();

create table public.project_updates (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title      text not null check (char_length(title) between 2 and 120),
  summary    text not null default '' check (char_length(summary) <= 1000),
  created_at timestamptz not null default now()
);
create index project_updates_project_idx on public.project_updates (project_id, created_at desc);

-- Weekly commit counts from GitHub's commit_activity statistics (written by the server).
create table public.project_activity (
  project_id uuid not null references public.projects (id) on delete cascade,
  week_start date not null,
  commits    integer not null default 0,
  primary key (project_id, week_start)
);

-- ---------------------------------------------------------------------------
-- repositories: cached public GitHub data (written by the server only).
-- ---------------------------------------------------------------------------
create table public.repositories (
  id                 uuid primary key default gen_random_uuid(),
  github_id          bigint not null unique,
  full_name          text not null unique,
  owner_login        text not null,
  name               text not null,
  description        text,
  html_url           text not null,
  primary_language   text,
  languages          jsonb not null default '{}'::jsonb,
  stars              integer not null default 0,
  forks              integer not null default 0,
  is_fork            boolean not null default false,
  pushed_at          timestamptz,
  project_id         uuid references public.projects (id) on delete set null,
  owner_developer_id uuid references public.developer_profiles (id) on delete set null,
  fetched_at         timestamptz not null default now()
);
create index repositories_project_idx on public.repositories (project_id);
create index repositories_owner_idx on public.repositories (owner_developer_id);

-- ---------------------------------------------------------------------------
-- developer_skills: self-declared and GitHub-inferred skills stay separate.
-- ---------------------------------------------------------------------------
create table public.developer_skills (
  id           uuid primary key default gen_random_uuid(),
  developer_id uuid not null references public.developer_profiles (id) on delete cascade,
  skill        text not null check (char_length(skill) between 1 and 40),
  source       text not null check (source in ('self_declared', 'github_inferred')),
  evidence     jsonb not null default '[]'::jsonb,
  confidence   numeric(3, 2) check (confidence between 0 and 1),
  created_at   timestamptz not null default now(),
  unique (developer_id, skill, source)
);
create index developer_skills_dev_idx on public.developer_skills (developer_id);

create table public.developer_contributions (
  id                   uuid primary key default gen_random_uuid(),
  developer_id         uuid not null references public.developer_profiles (id) on delete cascade,
  repository_id        uuid not null references public.repositories (id) on delete cascade,
  commits              integer not null default 0,
  pull_requests        integer not null default 0,
  issues               integer not null default 0,
  first_contributed_at timestamptz,
  last_contributed_at  timestamptz,
  unique (developer_id, repository_id)
);
create index developer_contributions_repo_idx on public.developer_contributions (repository_id);

-- Verified against GitHub's contributors list by the server before insertion.
create table public.project_contributors (
  project_id   uuid not null references public.projects (id) on delete cascade,
  developer_id uuid not null references public.developer_profiles (id) on delete cascade,
  role         text not null default 'contributor',
  commits      integer not null default 0,
  since        timestamptz,
  verified_at  timestamptz not null default now(),
  primary key (project_id, developer_id)
);
create index project_contributors_dev_idx on public.project_contributors (developer_id);

create table public.collaboration_relationships (
  id                   uuid primary key default gen_random_uuid(),
  developer_a          uuid not null references public.developer_profiles (id) on delete cascade,
  developer_b          uuid not null references public.developer_profiles (id) on delete cascade,
  shared_project_count integer not null default 1,
  relationship_type    text not null default 'co_contributor',
  updated_at           timestamptz not null default now(),
  check (developer_a < developer_b),
  unique (developer_a, developer_b, relationship_type)
);

-- ---------------------------------------------------------------------------
-- Derived data maintenance
-- ---------------------------------------------------------------------------
create or replace function public.refresh_developer_tags(dev uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.developer_profiles p set
    skill_tags = coalesce((select array_agg(distinct lower(s.skill)) from public.developer_skills s where s.developer_id = p.id), '{}'),
    ecosystem_slugs = coalesce((select array_agg(e.slug) from public.developer_ecosystems de
                                join public.ecosystems e on e.id = de.ecosystem_id where de.developer_id = p.id), '{}'),
    project_categories = coalesce((select array_agg(distinct pr.category) from public.project_contributors pc
                                   join public.projects pr on pr.id = pc.project_id where pc.developer_id = p.id), '{}'),
    project_count = (select count(*) from public.project_contributors pc where pc.developer_id = p.id)
  where p.id = dev;
end;
$$;

create or replace function public.tg_refresh_tags() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_developer_tags(old.developer_id);
  else
    perform public.refresh_developer_tags(new.developer_id);
  end if;
  return null;
end;
$$;

create trigger skills_refresh after insert or update or delete on public.developer_skills
  for each row execute function public.tg_refresh_tags();
create trigger ecosystems_refresh after insert or update or delete on public.developer_ecosystems
  for each row execute function public.tg_refresh_tags();
create trigger contributors_refresh after insert or update or delete on public.project_contributors
  for each row execute function public.tg_refresh_tags();

create or replace function public.tg_project_category_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare d uuid;
begin
  for d in select developer_id from public.project_contributors where project_id = new.id loop
    perform public.refresh_developer_tags(d);
  end loop;
  return null;
end;
$$;
create trigger projects_category_refresh after update of category on public.projects
  for each row execute function public.tg_project_category_changed();

-- Rebuild pairwise co-contributor edges. Fine for an MVP-sized catalogue.
create or replace function public.rebuild_collaboration_relationships() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.collaboration_relationships where relationship_type = 'co_contributor';
  insert into public.collaboration_relationships (developer_a, developer_b, shared_project_count)
  select least(a.developer_id, b.developer_id), greatest(a.developer_id, b.developer_id), count(*)
  from public.project_contributors a
  join public.project_contributors b on a.project_id = b.project_id and a.developer_id < b.developer_id
  group by 1, 2;
  return null;
end;
$$;
create trigger contributors_collab after insert or delete on public.project_contributors
  for each statement execute function public.rebuild_collaboration_relationships();

-- ---------------------------------------------------------------------------
-- Signup hook: creates the users row and a PRIVATE developer profile.
-- GitHub OAuth sign-ups get a verified github_username.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  gh     text := new.raw_user_meta_data ->> 'user_name';
  base   text;
  suffix text := substr(replace(new.id::text, '-', ''), 1, 6);
begin
  insert into public.users (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', gh),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  base := left(lower(regexp_replace(coalesce(gh, 'user-' || suffix), '[^a-zA-Z0-9-]', '-', 'g')), 32);
  if base !~ '^[a-z0-9]' then base := 'u' || base; end if;

  begin
    insert into public.developer_profiles (user_id, username, github_username, display_name, avatar_url)
    values (new.id, base, gh,
            coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', gh),
            new.raw_user_meta_data ->> 'avatar_url');
  exception when others then
    begin
      insert into public.developer_profiles (user_id, username, display_name)
      values (new.id, left(base, 32) || '-' || suffix, coalesce(new.raw_user_meta_data ->> 'full_name', gh));
    exception when others then
      null; -- the settings page creates the profile on demand
    end;
  end;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Column-level privileges: clients can only write the columns listed here.
-- Everything else (counters, tags, github_username, owner ids...) is server-managed.
-- ---------------------------------------------------------------------------
revoke insert, update on public.users from authenticated, anon;
grant update (display_name, avatar_url) on public.users to authenticated;

revoke insert, update on public.developer_profiles from authenticated, anon;
grant insert (user_id, username, display_name, bio, avatar_url, location, show_location, is_public)
  on public.developer_profiles to authenticated;
grant update (username, display_name, bio, avatar_url, location, show_location, is_public)
  on public.developer_profiles to authenticated;

revoke insert, update on public.projects from authenticated, anon;
grant insert (slug, name, description, ecosystem_id, category, status, website_url, logo_url, technologies, owner_user_id)
  on public.projects to authenticated;
grant update (name, description, ecosystem_id, category, status, website_url, logo_url, technologies)
  on public.projects to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Server-side ingestion uses the service-role key, which bypasses RLS.
-- ---------------------------------------------------------------------------
alter table public.ecosystems                  enable row level security;
alter table public.users                       enable row level security;
alter table public.developer_profiles          enable row level security;
alter table public.developer_ecosystems        enable row level security;
alter table public.projects                    enable row level security;
alter table public.project_updates             enable row level security;
alter table public.project_activity            enable row level security;
alter table public.repositories                enable row level security;
alter table public.developer_skills            enable row level security;
alter table public.developer_contributions     enable row level security;
alter table public.project_contributors        enable row level security;
alter table public.collaboration_relationships enable row level security;

create policy "ecosystems are public" on public.ecosystems for select using (true);

create policy "users read own row" on public.users for select using (auth.uid() = id);
create policy "users update own row" on public.users for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "public profiles are readable" on public.developer_profiles
  for select using (is_public or auth.uid() = user_id);
create policy "owner inserts profile" on public.developer_profiles
  for insert with check (auth.uid() = user_id);
create policy "owner updates profile" on public.developer_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owner deletes profile" on public.developer_profiles
  for delete using (auth.uid() = user_id);

create policy "developer ecosystems readable" on public.developer_ecosystems
  for select using (exists (select 1 from public.developer_profiles p
    where p.id = developer_id and (p.is_public or p.user_id = auth.uid())));
create policy "owner manages developer ecosystems" on public.developer_ecosystems
  for all using (exists (select 1 from public.developer_profiles p where p.id = developer_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.developer_profiles p where p.id = developer_id and p.user_id = auth.uid()));

create policy "projects are public" on public.projects for select using (true);
create policy "owner inserts project" on public.projects for insert with check (auth.uid() = owner_user_id);
create policy "owner updates project" on public.projects for update using (auth.uid() = owner_user_id) with check (auth.uid() = owner_user_id);
create policy "owner deletes project" on public.projects for delete using (auth.uid() = owner_user_id);

create policy "project updates are public" on public.project_updates for select using (true);
create policy "owner manages project updates" on public.project_updates
  for all using (exists (select 1 from public.projects pr where pr.id = project_id and pr.owner_user_id = auth.uid()))
  with check (exists (select 1 from public.projects pr where pr.id = project_id and pr.owner_user_id = auth.uid()));

create policy "project activity is public" on public.project_activity for select using (true);
create policy "repositories are public" on public.repositories for select using (true);

create policy "skills readable with profile" on public.developer_skills
  for select using (exists (select 1 from public.developer_profiles p
    where p.id = developer_id and (p.is_public or p.user_id = auth.uid())));
-- Users may only write self-declared skills; inferred skills come from the server.
create policy "owner manages self-declared skills" on public.developer_skills
  for all using (source = 'self_declared' and exists (select 1 from public.developer_profiles p where p.id = developer_id and p.user_id = auth.uid()))
  with check (source = 'self_declared' and exists (select 1 from public.developer_profiles p where p.id = developer_id and p.user_id = auth.uid()));

create policy "contributions readable with profile" on public.developer_contributions
  for select using (exists (select 1 from public.developer_profiles p
    where p.id = developer_id and (p.is_public or p.user_id = auth.uid())));

-- Contribution links are inserted by the server after GitHub verification; clients may only remove their own.
create policy "project contributors are public" on public.project_contributors for select using (true);
create policy "developer leaves project" on public.project_contributors
  for delete using (exists (select 1 from public.developer_profiles p where p.id = developer_id and p.user_id = auth.uid()));
create policy "project owner removes contributor" on public.project_contributors
  for delete using (exists (select 1 from public.projects pr where pr.id = project_id and pr.owner_user_id = auth.uid()));

create policy "collaborations are public" on public.collaboration_relationships for select using (true);

-- ---------------------------------------------------------------------------
-- Storage: public avatar bucket, users write only inside their own folder.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "avatars are public" on storage.objects for select using (bucket_id = 'avatars');
create policy "users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Seed: ecosystems. Solana is the only active one in v1.
-- ---------------------------------------------------------------------------
insert into public.ecosystems (slug, name, chain_type, color, is_active) values
  ('solana',   'Solana',   'l1', '#9b7bff', true),
  ('ethereum', 'Ethereum', 'l1', '#6f8cf0', false),
  ('sui',      'Sui',      'l1', '#4da2ff', false),
  ('aptos',    'Aptos',    'l1', '#2dd8a7', false)
on conflict (slug) do nothing;
