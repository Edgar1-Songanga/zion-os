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
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.jwt()
returns jsonb language sql stable
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;

create or replace function private.is_verified_zion_global_admin()
returns boolean language sql stable
set search_path = pg_catalog, auth
as $$
  select auth.uid() is not null
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'zion_global_role', '') = 'global_admin'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'zion_verified', '') = 'true';
$$;
create or replace function private.is_org_member(target_org uuid)
returns boolean language sql stable
as $$ select false $$;
create or replace function private.has_org_permission(target_org uuid, permission_key text)
returns boolean language sql stable
as $$ select false $$;
create or replace function private.has_org_permission_in_hierarchy(target_org uuid, permission_key text)
returns boolean language sql stable
as $$ select false $$;
create or replace function private.has_hr_permission_in_hierarchy(target_org uuid, permission_key text)
returns boolean language sql stable
as $$ select false $$;

grant usage on schema auth, private, public to authenticated;
grant execute on function auth.uid(), auth.jwt(), private.is_verified_zion_global_admin(), private.is_org_member(uuid) to authenticated;
grant select, insert, update, delete on public.organizations to authenticated;
alter table public.organizations enable row level security;

create policy organizations_select_member
on public.organizations for select to authenticated
using (created_by = (select auth.uid()) or private.is_org_member(id));
create policy organizations_insert_authenticated
on public.organizations for insert to authenticated
with check (created_by = (select auth.uid()) and organization_type = 'LOCAL_CHURCH' and parent_id is null);

insert into public.organizations (id, name, slug, organization_type, parent_id, created_by)
values (
  '7f000000-0000-4000-8000-000000000001',
  'Global Admin Authority Regression',
  'global-admin-authority-regression',
  'LOCAL_CHURCH',
  null,
  null
);
