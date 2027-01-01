\set ON_ERROR_STOP on
create schema if not exists auth;
create schema if not exists private;
create role authenticated nologin;
create role anon nologin;

create table public.organizations (
  id uuid primary key,
  name text not null,
  slug text not null unique,
  organization_type text not null default 'LOCAL_CHURCH',
  parent_id uuid,
  created_by uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  archived_by uuid,
  archive_reason text
);
create table public.roles(id uuid primary key, key text unique not null);
create table public.permissions(id uuid primary key, key text unique not null);
create table public.role_permissions(role_id uuid, permission_id uuid);
create table public.organization_memberships(
  id uuid primary key, organization_id uuid not null, user_id uuid not null,
  role_id uuid not null, status text not null default 'ACTIVE'
);

create or replace function auth.uid()
returns uuid language sql stable
as $function$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $function$;
create or replace function auth.jwt()
returns jsonb language sql stable
as $function$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $function$;

create or replace function private.is_verified_zion_global_admin()
returns boolean language sql stable
set search_path = pg_catalog, auth
as $function$
  select auth.uid() is not null
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'zion_global_role', '') = 'global_admin'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'zion_verified', '') = 'true';
$function$;
create or replace function private.is_org_member(target_org uuid)
returns boolean language sql stable
as $function$ select false $function$;
create or replace function private.has_org_permission(target_org uuid, permission_key text)
returns boolean language sql stable
as $function$ select false $function$;
create or replace function private.has_org_permission_in_hierarchy(target_org uuid, permission_key text)
returns boolean language sql stable
as $function$ select false $function$;
create or replace function private.has_hr_permission_in_hierarchy(target_org uuid, permission_key text)
returns boolean language sql stable
as $function$ select false $function$;
create or replace function private.can_assign_org_role(target_org uuid, target_role_id uuid)
returns boolean language sql stable
as $function$ select false $function$;

-- Production's original last-owner guard is installed before the migration
-- under test replaces it with the global Super Admin override.
create or replace function private.guard_last_active_organization_owner()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_is_owner boolean;
  v_has_other_owner boolean;
begin
  select r.key = 'organization_owner' and old.status = 'ACTIVE'
    into v_is_owner from public.roles r where r.id = old.role_id;
  if not coalesce(v_is_owner,false) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  select exists (
    select 1 from public.organization_memberships m
    join public.roles r on r.id=m.role_id
    where m.organization_id=old.organization_id
      and m.id<>old.id and m.status='ACTIVE'
      and r.key='organization_owner'
  ) into v_has_other_owner;
  if not v_has_other_owner then
    raise exception 'The organization must retain at least one active owner' using errcode='42501';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$function$;

grant usage on schema auth, private, public to authenticated;
grant execute on function auth.uid(), auth.jwt(), private.is_verified_zion_global_admin(), private.is_org_member(uuid) to authenticated;
grant select, insert, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.organization_memberships to authenticated;
create trigger organization_memberships_last_owner_guard
before delete or update on public.organization_memberships
for each row execute function private.guard_last_active_organization_owner();

alter table public.organizations enable row level security;

create policy organizations_select_member
on public.organizations for select to authenticated
using (created_by = (select auth.uid()) or private.is_org_member(id));
create policy organizations_insert_authenticated
on public.organizations for insert to authenticated
with check (created_by = (select auth.uid()) and organization_type = 'LOCAL_CHURCH' and parent_id is null);
create policy organizations_update_admin
on public.organizations for update to authenticated
using (private.has_org_permission(id, 'organization.manage'))
with check (private.has_org_permission(id, 'organization.manage'));

insert into public.organizations (id, name, slug, organization_type, parent_id, created_by)
values (
  '7f000000-0000-4000-8000-000000000001',
  'Global Admin Authority Regression',
  'global-admin-authority-regression',
  'LOCAL_CHURCH',
  null,
  null
);
insert into public.organizations (id, name, slug, organization_type, parent_id, created_by)
values (
  '7f000000-0000-4000-8000-000000000006',
  'Ordinary Owner Guard Regression',
  'ordinary-owner-guard-regression',
  'LOCAL_CHURCH',
  null,
  null
);
insert into public.roles (id,key)
values ('7f000000-0000-4000-8000-000000000007','organization_owner');
insert into public.organization_memberships (id,organization_id,user_id,role_id,status)
values
  ('7f000000-0000-4000-8000-000000000008','7f000000-0000-4000-8000-000000000001','7f000000-0000-4000-8000-000000000002','7f000000-0000-4000-8000-000000000007','ACTIVE'),
  ('7f000000-0000-4000-8000-000000000009','7f000000-0000-4000-8000-000000000006','7f000000-0000-4000-8000-000000000003','7f000000-0000-4000-8000-000000000007','ACTIVE');
