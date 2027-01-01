create table if not exists public.resa_prayer_requests (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  visibility text not null default 'community' check (visibility in ('public','community','organization','private')),
  status text not null default 'active' check (status in ('active','answered','archived')),
  organization_id uuid null,
  created_at timestamptz not null default now(),
  answered_at timestamptz null
);

create table if not exists public.resa_prayer_intercessions (
  prayer_id uuid not null references public.resa_prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (prayer_id, user_id)
);

create index if not exists resa_prayer_requests_visibility_idx on public.resa_prayer_requests(visibility,status,created_at desc);
create index if not exists resa_prayer_requests_author_idx on public.resa_prayer_requests(author_id,created_at desc);
create index if not exists resa_prayer_intercessions_prayer_idx on public.resa_prayer_intercessions(prayer_id,created_at desc);

alter table public.resa_prayer_requests enable row level security;
alter table public.resa_prayer_intercessions enable row level security;

drop policy if exists "resa prayer select" on public.resa_prayer_requests;
create policy "resa prayer select" on public.resa_prayer_requests
for select to authenticated
using (
  author_id = (select auth.uid())
  or visibility in ('public','community')
);

drop policy if exists "resa prayer insert" on public.resa_prayer_requests;
create policy "resa prayer insert" on public.resa_prayer_requests
for insert to authenticated
with check (author_id = (select auth.uid()));

drop policy if exists "resa prayer update own" on public.resa_prayer_requests;
create policy "resa prayer update own" on public.resa_prayer_requests
for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));

drop policy if exists "resa intercession select" on public.resa_prayer_intercessions;
create policy "resa intercession select" on public.resa_prayer_intercessions
for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.resa_prayer_requests p
    where p.id = prayer_id and (p.author_id = (select auth.uid()) or p.visibility in ('public','community'))
  )
);

drop policy if exists "resa intercession insert own" on public.resa_prayer_intercessions;
create policy "resa intercession insert own" on public.resa_prayer_intercessions
for insert to authenticated
with check (user_id = (select auth.uid()));

grant select, insert, update on public.resa_prayer_requests to authenticated;
grant select, insert on public.resa_prayer_intercessions to authenticated;