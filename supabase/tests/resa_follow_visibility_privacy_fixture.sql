\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;
create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.profiles (
  id uuid primary key,
  privacy jsonb not null default '{"profile_visibility":"friends"}'::jsonb
);
create table public.resa_follows (
  follower_id uuid not null,
  followed_id uuid not null,
  primary key (follower_id, followed_id)
);
alter table public.resa_follows enable row level security;
create policy resa_follows_authenticated_read on public.resa_follows
for select to authenticated using (true);
grant usage on schema public, auth, private to authenticated;
grant select on public.profiles, public.resa_follows to authenticated;
grant execute on function auth.uid() to authenticated;
