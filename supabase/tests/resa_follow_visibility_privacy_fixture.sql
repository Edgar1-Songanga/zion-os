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
create table public.resa_user_blocks (
  blocker_id uuid not null,
  blocked_id uuid not null,
  primary key (blocker_id, blocked_id)
);
create or replace function private.resa_profile_visibility_allowed(
  p_viewer_id uuid,
  p_owner_id uuid,
  p_visibility text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $function$
  select case
    when p_viewer_id is null or p_owner_id is null then false
    when p_viewer_id is distinct from auth.uid() then false
    when p_viewer_id = p_owner_id then true
    when exists (
      select 1 from public.resa_user_blocks b
      where (b.blocker_id = p_viewer_id and b.blocked_id = p_owner_id)
         or (b.blocker_id = p_owner_id and b.blocked_id = p_viewer_id)
    ) then false
    when p_visibility = 'public' then true
    when p_visibility = 'private' then false
    when p_visibility = 'friends' then exists (
      select 1 from public.resa_follows a
      join public.resa_follows b
        on b.follower_id = a.followed_id and b.followed_id = a.follower_id
      where a.follower_id = p_viewer_id and a.followed_id = p_owner_id
    )
    when p_visibility = 'friends_of_friends' then (
      exists (
        select 1 from public.resa_follows a
        join public.resa_follows b
          on b.follower_id = a.followed_id and b.followed_id = a.follower_id
        where a.follower_id = p_viewer_id and a.followed_id = p_owner_id
      )
      or exists (
        select 1 from public.resa_follows vf
        join public.resa_follows fv
          on fv.follower_id = vf.followed_id and fv.followed_id = vf.follower_id
        join public.resa_follows owner_friend
          on owner_friend.follower_id = vf.followed_id
         and owner_friend.followed_id = p_owner_id
        join public.resa_follows fo
          on fo.follower_id = p_owner_id and fo.followed_id = vf.followed_id
        where vf.follower_id = p_viewer_id
          and vf.followed_id <> p_viewer_id
          and vf.followed_id <> p_owner_id
      )
    )
    when p_visibility = 'community' then exists (
      select 1 from public.resa_follows a
      join public.resa_follows b
        on b.follower_id = a.followed_id and b.followed_id = a.follower_id
      where a.follower_id = p_viewer_id and a.followed_id = p_owner_id
    )
    else false
  end;
$function$;
revoke all on function private.resa_profile_visibility_allowed(uuid,uuid,text) from public, anon;
grant execute on function private.resa_profile_visibility_allowed(uuid,uuid,text) to authenticated;

alter table public.resa_follows enable row level security;
create policy resa_follows_authenticated_read on public.resa_follows
for select to authenticated using (true);
grant usage on schema public, auth, private to authenticated;
grant select on public.profiles, public.resa_follows, public.resa_user_blocks to authenticated;
grant execute on function auth.uid() to authenticated;
