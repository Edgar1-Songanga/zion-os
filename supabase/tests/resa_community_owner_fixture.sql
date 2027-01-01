\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;
create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.resa_communities(
 id uuid primary key, created_by uuid not null references auth.users(id),
 name text not null, slug text not null unique,
 visibility text not null default 'public', status text not null default 'active'
);
create table public.resa_community_members(
 community_id uuid not null references public.resa_communities(id) on delete cascade,
 user_id uuid not null references auth.users(id),
 role text not null default 'member' check(role in ('owner','moderator','member')),
 status text not null default 'active' check(status in ('active','invited','suspended','left')),
 joined_at timestamptz not null default now(), primary key(community_id,user_id)
);
create or replace function private.resa_is_public_community(p_community_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp
as $$ select exists(select 1 from public.resa_communities c where c.id=p_community_id and c.status='active' and c.visibility='public') $$;
create or replace function private.resa_is_community_member(p_community_id uuid,p_user_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp
as $$ select p_user_id=auth.uid() and exists(select 1 from public.resa_community_members m where m.community_id=p_community_id and m.user_id=auth.uid() and m.status='active') $$;
create or replace function private.resa_is_community_moderator(p_community_id uuid,p_user_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp
as $$ select p_user_id=auth.uid() and (
 exists(select 1 from public.resa_communities c where c.id=p_community_id and c.created_by=auth.uid())
 or exists(select 1 from public.resa_community_members m where m.community_id=p_community_id and m.user_id=auth.uid() and m.status='active' and m.role in ('owner','moderator'))
) $$;
create or replace function private.resa_enforce_account_action()
returns trigger language plpgsql as $function$ begin perform tg_argv[0]; return new; end; $function$;
create trigger resa_account_guard_communities before insert or update on public.resa_communities
for each row execute function private.resa_enforce_account_action('publishing');
create trigger resa_account_guard_community_members before insert on public.resa_community_members
for each row execute function private.resa_enforce_account_action('interaction');
alter table public.resa_communities enable row level security;
alter table public.resa_community_members enable row level security;
create policy resa_communities_insert on public.resa_communities for insert to authenticated with check(created_by=(select auth.uid()));
create policy resa_communities_read on public.resa_communities for select to authenticated using(status='active' and (visibility='public' or created_by=(select auth.uid())));
create policy resa_community_members_read on public.resa_community_members for select to authenticated using(user_id=(select auth.uid()) or private.resa_is_community_moderator(community_id,(select auth.uid())));
create policy resa_community_members_insert on public.resa_community_members for insert to authenticated with check(
 (user_id=(select auth.uid()) and private.resa_is_public_community(community_id))
 or private.resa_is_community_moderator(community_id,(select auth.uid()))
);
create policy resa_community_members_update on public.resa_community_members for update to authenticated
using(user_id=(select auth.uid()) or private.resa_is_community_moderator(community_id,(select auth.uid())))
with check(private.resa_is_community_moderator(community_id,(select auth.uid())) or (user_id=(select auth.uid()) and status='left' and role='member'));
create policy resa_community_members_delete on public.resa_community_members for delete to authenticated
using(private.resa_is_community_moderator(community_id,(select auth.uid())));
grant usage on schema public,auth,private to authenticated;
grant execute on function auth.uid() to authenticated;
grant select,insert,update on public.resa_communities to authenticated;
grant select,insert,update,delete on public.resa_community_members to authenticated;
