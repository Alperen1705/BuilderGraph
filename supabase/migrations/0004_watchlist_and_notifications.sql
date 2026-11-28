-- BuilderGraph Watchlist & Notifications (v4)
-- Apply after 0001, 0002, and 0003.

create table if not exists public.watchlist_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  target_type text not null check (target_type in ('project', 'developer', 'ecosystem', 'hackathon', 'funding')),
  target_id   text not null,
  title       text not null,
  subtitle    text,
  href        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create index if not exists watchlist_items_user_idx on public.watchlist_items (user_id);

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  category    text not null check (category in ('project', 'developer', 'funding', 'hackathon')),
  event_key   text not null,
  title       text not null,
  body        text not null default '',
  href        text not null,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (user_id, event_key)
);

create index if not exists notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

alter table public.watchlist_items enable row level security;
alter table public.notifications enable row level security;

create policy "watchlist_items_own"
  on public.watchlist_items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "notifications_own"
  on public.notifications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
