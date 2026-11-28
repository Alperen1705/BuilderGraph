-- BuilderGraph schema (v2) — Funding System, Transparency, Future On-Chain Hooks & Moderation
-- Apply after 0001_init.sql via `supabase db push` or the Supabase SQL editor.

-- ---------------------------------------------------------------------------
-- Extend user roles & project stage metadata
-- ---------------------------------------------------------------------------
alter table public.users drop constraint if exists users_role_check;
alter table public.users
  add constraint users_role_check
  check (role in ('developer', 'project_owner', 'funding_provider', 'admin'));

alter table public.projects
  add column if not exists development_stage text not null default 'mvp'
    check (development_stage in ('idea', 'mvp', 'testnet', 'mainnet', 'growth')),
  add column if not exists github_repo_url text check (github_repo_url is null or github_repo_url ~ '^https?://github\.com/');

grant insert (slug, name, description, ecosystem_id, category, status, development_stage, github_repo_url, website_url, logo_url, technologies, owner_user_id)
  on public.projects to authenticated;
grant update (name, description, ecosystem_id, category, status, development_stage, github_repo_url, website_url, logo_url, technologies)
  on public.projects to authenticated;

-- Allow authenticated users to upgrade their non-admin role (developer / project_owner / funding_provider).
-- Admin promotion remains server/service-role only.
create or replace function public.set_own_account_role(next_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if next_role not in ('developer', 'project_owner', 'funding_provider') then
    raise exception 'Invalid role';
  end if;
  update public.users
     set role = case when role = 'admin' then 'admin' else next_role end
   where id = auth.uid();
end;
$$;
grant execute on function public.set_own_account_role(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 1. funding_providers
-- ---------------------------------------------------------------------------
create table public.funding_providers (
  id                uuid primary key default gen_random_uuid(),
  owner_user_id     uuid not null references public.users (id) on delete cascade,
  slug              text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}$'),
  name              text not null check (char_length(name) between 2 and 100),
  provider_type     text not null default 'foundation'
                      check (provider_type in ('dao', 'foundation', 'vc', 'corporate', 'accelerator', 'community')),
  description       text not null default '' check (char_length(description) <= 2000),
  website_url       text check (website_url is null or website_url ~ '^https?://'),
  logo_url          text,
  ecosystem_slugs   text[] not null default '{}',
  is_verified       boolean not null default false, -- verified by admin/server only
  verification_note text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index funding_providers_owner_idx on public.funding_providers (owner_user_id);
create index funding_providers_ecosystems_idx on public.funding_providers using gin (ecosystem_slugs);
create trigger funding_providers_updated before update on public.funding_providers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. funding_opportunities
-- ---------------------------------------------------------------------------
create table public.funding_opportunities (
  id              uuid primary key default gen_random_uuid(),
  provider_id     uuid not null references public.funding_providers (id) on delete cascade,
  slug            text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,78}$'),
  title           text not null check (char_length(title) between 3 and 140),
  summary         text not null default '' check (char_length(summary) <= 400),
  description     text not null default '' check (char_length(description) <= 6000),
  funding_type    text not null
                    check (funding_type in ('grant', 'hackathon', 'ecosystem_fund', 'sponsorship', 'bounty', 'accelerator')),
  ecosystem_slugs text[] not null default '{}',
  categories      text[] not null default '{}',
  min_amount      numeric(14, 2) check (min_amount is null or min_amount >= 0),
  max_amount      numeric(14, 2) check (max_amount is null or max_amount >= 0),
  currency        text not null default 'USD' check (currency in ('USD', 'USDC', 'SOL')),
  deadline        timestamptz,
  required_stage  text not null default 'any'
                    check (required_stage in ('any', 'idea', 'mvp', 'testnet', 'mainnet', 'growth')),
  eligibility     text not null default '' check (char_length(eligibility) <= 2000),
  official_url    text check (official_url is null or official_url ~ '^https?://'),
  status          text not null default 'open'
                    check (status in ('open', 'upcoming', 'paused', 'closed')),
  is_verified     boolean not null default false, -- verified by admin/server only
  -- Future on-chain funding module hook (Solana USDC / escrow metadata; inactive in v1)
  onchain_config  jsonb not null default '{}'::jsonb,
  created_by      uuid references public.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (min_amount is null or max_amount is null or max_amount >= min_amount)
);
create index funding_opportunities_provider_idx on public.funding_opportunities (provider_id);
create index funding_opportunities_type_idx on public.funding_opportunities (funding_type);
create index funding_opportunities_status_idx on public.funding_opportunities (status);
create index funding_opportunities_deadline_idx on public.funding_opportunities (deadline);
create index funding_opportunities_eco_idx on public.funding_opportunities using gin (ecosystem_slugs);
create index funding_opportunities_cat_idx on public.funding_opportunities using gin (categories);
create trigger funding_opportunities_updated before update on public.funding_opportunities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. funding_applications
-- ---------------------------------------------------------------------------
create table public.funding_applications (
  id                    uuid primary key default gen_random_uuid(),
  opportunity_id        uuid not null references public.funding_opportunities (id) on delete cascade,
  applicant_user_id     uuid not null references public.users (id) on delete cascade,
  project_id            uuid references public.projects (id) on delete set null,
  project_name          text not null check (char_length(project_name) between 2 and 100),
  project_description   text not null default '' check (char_length(project_description) <= 4000),
  ecosystem_slug        text not null,
  category              text not null,
  github_repo_url       text check (github_repo_url is null or github_repo_url ~ '^https?://'),
  website_url           text check (website_url is null or website_url ~ '^https?://'),
  team_members          jsonb not null default '[]'::jsonb, -- [{ name, role, github }]
  development_stage     text not null default 'mvp'
                          check (development_stage in ('idea', 'mvp', 'testnet', 'mainnet', 'growth')),
  requested_amount      numeric(14, 2) not null check (requested_amount >= 0),
  currency              text not null default 'USD' check (currency in ('USD', 'USDC', 'SOL')),
  funding_purpose       text not null default '' check (char_length(funding_purpose) <= 3000),
  roadmap               text not null default '' check (char_length(roadmap) <= 4000),
  status                text not null default 'draft'
                          check (status in ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'funded')),
  public_opt_in         boolean not null default false,
  disclose_exact_amount boolean not null default false,
  decision_note         text,
  submitted_at          timestamptz,
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (opportunity_id, applicant_user_id, project_name)
);
create index funding_applications_opp_idx on public.funding_applications (opportunity_id);
create index funding_applications_applicant_idx on public.funding_applications (applicant_user_id);
create index funding_applications_project_idx on public.funding_applications (project_id);
create index funding_applications_status_idx on public.funding_applications (status);
create trigger funding_applications_updated before update on public.funding_applications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. funding_application_documents (stored in private bucket `funding-documents`)
-- ---------------------------------------------------------------------------
create table public.funding_application_documents (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.funding_applications (id) on delete cascade,
  uploaded_by    uuid not null references public.users (id) on delete cascade,
  file_name      text not null check (char_length(file_name) between 1 and 200),
  storage_path   text,
  external_url   text check (external_url is null or external_url ~ '^https?://'),
  doc_type       text not null default 'pitch_deck'
                   check (doc_type in ('pitch_deck', 'whitepaper', 'budget', 'technical_spec', 'other')),
  mime_type      text,
  size_bytes     integer check (size_bytes is null or size_bytes >= 0),
  created_at     timestamptz not null default now(),
  check (storage_path is not null or external_url is not null)
);
create index funding_app_docs_app_idx on public.funding_application_documents (application_id);

-- ---------------------------------------------------------------------------
-- 5. project_funding_records (Transparency: private by default until owner opts in)
-- ---------------------------------------------------------------------------
create table public.project_funding_records (
  id                    uuid primary key default gen_random_uuid(),
  project_id            uuid not null references public.projects (id) on delete cascade,
  provider_id           uuid references public.funding_providers (id) on delete set null,
  application_id        uuid unique references public.funding_applications (id) on delete set null,
  provider_name         text not null check (char_length(provider_name) between 2 and 100),
  funding_type          text not null default 'grant'
                          check (funding_type in ('grant', 'hackathon', 'ecosystem_fund', 'sponsorship', 'bounty', 'accelerator')),
  exact_amount          numeric(14, 2) check (exact_amount is null or exact_amount >= 0),
  amount_range_min      numeric(14, 2) check (amount_range_min is null or amount_range_min >= 0),
  amount_range_max      numeric(14, 2) check (amount_range_max is null or amount_range_max >= 0),
  currency              text not null default 'USD' check (currency in ('USD', 'USDC', 'SOL')),
  disclose_exact_amount boolean not null default false,
  owner_approved_public boolean not null default false,
  funded_at             date not null default current_date,
  funding_purpose       text not null default '' check (char_length(funding_purpose) <= 1500),
  funding_status        text not null default 'committed'
                          check (funding_status in ('committed', 'in_progress', 'milestone_based', 'completed')),
  is_verified_provider  boolean not null default false,
  -- Future Solana on-chain settlement fields (nullable in v1)
  onchain_network       text,
  onchain_tx_signature  text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index project_funding_records_project_idx on public.project_funding_records (project_id);
create index project_funding_records_public_idx on public.project_funding_records (owner_approved_public) where owner_approved_public;
create trigger project_funding_records_updated before update on public.project_funding_records
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. funding_milestones
-- ---------------------------------------------------------------------------
create table public.funding_milestones (
  id                   uuid primary key default gen_random_uuid(),
  application_id       uuid references public.funding_applications (id) on delete cascade,
  funding_record_id    uuid references public.project_funding_records (id) on delete cascade,
  title                text not null check (char_length(title) between 2 and 140),
  description          text not null default '' check (char_length(description) <= 2000),
  deliverable_url      text check (deliverable_url is null or deliverable_url ~ '^https?://'),
  target_date          date,
  amount               numeric(14, 2) check (amount is null or amount >= 0),
  currency             text not null default 'USD' check (currency in ('USD', 'USDC', 'SOL')),
  status               text not null default 'pending'
                         check (status in ('pending', 'in_progress', 'submitted', 'verified', 'completed')),
  -- Future Solana milestone payout verification hook
  onchain_tx_signature text,
  completed_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (application_id is not null or funding_record_id is not null)
);
create index funding_milestones_app_idx on public.funding_milestones (application_id);
create index funding_milestones_record_idx on public.funding_milestones (funding_record_id);
create trigger funding_milestones_updated before update on public.funding_milestones
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. funding_reviews
-- ---------------------------------------------------------------------------
create table public.funding_reviews (
  id                  uuid primary key default gen_random_uuid(),
  application_id      uuid not null references public.funding_applications (id) on delete cascade,
  reviewer_user_id    uuid not null references public.users (id) on delete cascade,
  technical_score     integer not null check (technical_score between 1 and 5),
  team_score          integer not null check (team_score between 1 and 5),
  ecosystem_fit_score integer not null check (ecosystem_fit_score between 1 and 5),
  notes               text not null default '' check (char_length(notes) <= 3000),
  recommendation      text not null check (recommendation in ('approve', 'revise', 'reject')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (application_id, reviewer_user_id)
);
create index funding_reviews_app_idx on public.funding_reviews (application_id);
create trigger funding_reviews_updated before update on public.funding_reviews
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. moderation_reports (Fake listings, misleading promises, unverified claims)
-- ---------------------------------------------------------------------------
create table public.moderation_reports (
  id              uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references public.users (id) on delete cascade,
  target_type     text not null
                    check (target_type in ('funding_opportunity', 'funding_provider', 'project', 'developer')),
  target_id       text not null check (char_length(target_id) between 1 and 120),
  reason          text not null
                    check (reason in ('fake_listing', 'misleading_promise', 'unverified_claim', 'impersonation', 'spam')),
  details         text not null default '' check (char_length(details) <= 2000),
  status          text not null default 'open'
                    check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  resolution_note text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index moderation_reports_target_idx on public.moderation_reports (target_type, target_id);
create index moderation_reports_status_idx on public.moderation_reports (status);
create trigger moderation_reports_updated before update on public.moderation_reports
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Helper predicates for RLS
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_opportunity_provider(opp_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.funding_opportunities o
      join public.funding_providers fp on fp.id = o.provider_id
     where o.id = opp_id
       and (fp.owner_user_id = auth.uid() or public.is_admin())
  );
$$;

-- ---------------------------------------------------------------------------
-- Column privileges (verification flags stay server/admin managed)
-- ---------------------------------------------------------------------------
revoke insert, update on public.funding_providers from authenticated, anon;
grant insert (owner_user_id, slug, name, provider_type, description, website_url, logo_url, ecosystem_slugs)
  on public.funding_providers to authenticated;
grant update (name, provider_type, description, website_url, logo_url, ecosystem_slugs)
  on public.funding_providers to authenticated;

revoke insert, update on public.funding_opportunities from authenticated, anon;
grant insert (provider_id, slug, title, summary, description, funding_type, ecosystem_slugs, categories, min_amount, max_amount, currency, deadline, required_stage, eligibility, official_url, status, created_by)
  on public.funding_opportunities to authenticated;
grant update (title, summary, description, funding_type, ecosystem_slugs, categories, min_amount, max_amount, currency, deadline, required_stage, eligibility, official_url, status)
  on public.funding_opportunities to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.funding_providers             enable row level security;
alter table public.funding_opportunities         enable row level security;
alter table public.funding_applications          enable row level security;
alter table public.funding_application_documents enable row level security;
alter table public.project_funding_records       enable row level security;
alter table public.funding_milestones            enable row level security;
alter table public.funding_reviews               enable row level security;
alter table public.moderation_reports            enable row level security;

-- Providers
create policy "funding providers are public" on public.funding_providers for select using (true);
create policy "owner creates funding provider" on public.funding_providers
  for insert with check (
    auth.uid() = owner_user_id
    and exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('funding_provider', 'admin'))
  );
create policy "owner updates funding provider" on public.funding_providers
  for update using (auth.uid() = owner_user_id or public.is_admin())
  with check (auth.uid() = owner_user_id or public.is_admin());
create policy "owner deletes funding provider" on public.funding_providers
  for delete using (auth.uid() = owner_user_id or public.is_admin());

-- Opportunities
create policy "funding opportunities are public" on public.funding_opportunities for select using (true);
create policy "provider creates opportunity" on public.funding_opportunities
  for insert with check (
    exists (select 1 from public.funding_providers fp where fp.id = provider_id and fp.owner_user_id = auth.uid())
  );
create policy "provider updates opportunity" on public.funding_opportunities
  for update using (public.is_opportunity_provider(id))
  with check (public.is_opportunity_provider(id));
create policy "provider deletes opportunity" on public.funding_opportunities
  for delete using (public.is_opportunity_provider(id));

-- Applications: applicant sees all own; provider sees non-draft applications to their opportunities
create policy "applicant or provider reads application" on public.funding_applications
  for select using (
    applicant_user_id = auth.uid()
    or (status <> 'draft' and public.is_opportunity_provider(opportunity_id))
    or public.is_admin()
  );
create policy "applicant creates application" on public.funding_applications
  for insert with check (applicant_user_id = auth.uid() and status in ('draft', 'submitted'));
create policy "applicant edits own application" on public.funding_applications
  for update using (applicant_user_id = auth.uid() and status in ('draft', 'submitted', 'approved', 'funded'))
  with check (applicant_user_id = auth.uid());
create policy "provider updates application status" on public.funding_applications
  for update using (status <> 'draft' and public.is_opportunity_provider(opportunity_id))
  with check (status <> 'draft' and public.is_opportunity_provider(opportunity_id));
create policy "applicant deletes draft application" on public.funding_applications
  for delete using (applicant_user_id = auth.uid() and status = 'draft');

-- Application Documents (private metadata; only applicant or authorized provider)
create policy "authorized parties read app documents" on public.funding_application_documents
  for select using (
    exists (
      select 1 from public.funding_applications a
       where a.id = application_id
         and (a.applicant_user_id = auth.uid() or (a.status <> 'draft' and public.is_opportunity_provider(a.opportunity_id)) or public.is_admin())
    )
  );
create policy "applicant manages app documents" on public.funding_application_documents
  for insert with check (
    uploaded_by = auth.uid()
    and exists (select 1 from public.funding_applications a where a.id = application_id and a.applicant_user_id = auth.uid())
  );
create policy "applicant deletes app documents" on public.funding_application_documents
  for delete using (uploaded_by = auth.uid());

-- Project Funding Records: public ONLY when owner_approved_public is true!
create policy "public reads approved funding records" on public.project_funding_records
  for select using (
    owner_approved_public
    or exists (select 1 from public.projects p where p.id = project_id and p.owner_user_id = auth.uid())
    or exists (select 1 from public.funding_providers fp where fp.id = provider_id and fp.owner_user_id = auth.uid())
    or public.is_admin()
  );
create policy "project owner or provider inserts funding record" on public.project_funding_records
  for insert with check (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_user_id = auth.uid())
    or exists (select 1 from public.funding_providers fp where fp.id = provider_id and fp.owner_user_id = auth.uid())
  );
create policy "project owner updates funding disclosure" on public.project_funding_records
  for update using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_user_id = auth.uid())
    or exists (select 1 from public.funding_providers fp where fp.id = provider_id and fp.owner_user_id = auth.uid())
  );
create policy "project owner deletes funding record" on public.project_funding_records
  for delete using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_user_id = auth.uid())
  );

-- Milestones
create policy "milestones readable with parent" on public.funding_milestones
  for select using (
    (funding_record_id is not null and exists (
      select 1 from public.project_funding_records r
       where r.id = funding_record_id
         and (r.owner_approved_public or exists (select 1 from public.projects p where p.id = r.project_id and p.owner_user_id = auth.uid()))
    ))
    or (application_id is not null and exists (
      select 1 from public.funding_applications a
       where a.id = application_id
         and (a.applicant_user_id = auth.uid() or (a.status <> 'draft' and public.is_opportunity_provider(a.opportunity_id)))
    ))
    or public.is_admin()
  );
create policy "applicant or provider manages milestones" on public.funding_milestones
  for all using (
    (application_id is not null and exists (
      select 1 from public.funding_applications a
       where a.id = application_id
         and (a.applicant_user_id = auth.uid() or public.is_opportunity_provider(a.opportunity_id))
    ))
    or (funding_record_id is not null and exists (
      select 1 from public.project_funding_records r
      join public.projects p on p.id = r.project_id
       where r.id = funding_record_id and p.owner_user_id = auth.uid()
    ))
  );

-- Reviews: only the authorized provider of the opportunity (and admins) read/write reviews
create policy "provider manages reviews" on public.funding_reviews
  for all using (
    exists (
      select 1 from public.funding_applications a
       where a.id = application_id and public.is_opportunity_provider(a.opportunity_id)
    )
  )
  with check (
    reviewer_user_id = auth.uid()
    and exists (
      select 1 from public.funding_applications a
       where a.id = application_id and public.is_opportunity_provider(a.opportunity_id)
    )
  );

-- Moderation reports
create policy "reporter reads own reports and admins read all" on public.moderation_reports
  for select using (reporter_user_id = auth.uid() or public.is_admin());
create policy "authenticated users submit reports" on public.moderation_reports
  for insert with check (reporter_user_id = auth.uid());
create policy "admins resolve reports" on public.moderation_reports
  for update using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Private Storage Bucket: funding-documents (10 MB max, PDF / Office / Images)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'funding-documents',
  'funding-documents',
  false,
  10485760,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

-- Path convention: `<application_id>/<filename>`
create policy "applicant uploads funding document" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'funding-documents'
    and exists (
      select 1 from public.funding_applications a
       where a.id::text = (storage.foldername(name))[1]
         and a.applicant_user_id = auth.uid()
    )
  );
create policy "applicant or provider reads funding document" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'funding-documents'
    and exists (
      select 1 from public.funding_applications a
       where a.id::text = (storage.foldername(name))[1]
         and (
           a.applicant_user_id = auth.uid()
           or (a.status <> 'draft' and public.is_opportunity_provider(a.opportunity_id))
           or public.is_admin()
         )
    )
  );
create policy "applicant deletes funding document" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'funding-documents'
    and exists (
      select 1 from public.funding_applications a
       where a.id::text = (storage.foldername(name))[1]
         and a.applicant_user_id = auth.uid()
    )
  );
