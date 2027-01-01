\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
create schema if not exists auth;
create schema if not exists private;
create role authenticated nologin;
create role anon nologin;
create table auth.users(id uuid primary key, email text);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
create table public.organizations(id uuid primary key, created_by uuid);
create table public.roles(id uuid primary key, key text unique not null);
create table public.permissions(id uuid primary key, key text unique not null);
create table public.role_permissions(role_id uuid, permission_id uuid);
create table public.organization_memberships(
  id uuid primary key, organization_id uuid not null, user_id uuid not null,
  role_id uuid not null, status text not null default 'ACTIVE'
);
create table public.audit_logs(
  id uuid primary key default gen_random_uuid(), organization_id uuid,
  actor_user_id uuid, action text not null, resource_type text not null,
  resource_id uuid, metadata jsonb not null default '{}'
);
create or replace function private.is_verified_zion_global_admin()
returns boolean language sql stable as $$
  select auth.uid() is not null
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'zion_global_role','') = 'global_admin'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'zion_verified','') = 'true'
$$;
create or replace function private.has_org_permission(target_org uuid, permission_key text)
returns boolean language sql stable security definer set search_path=pg_catalog,public,private,auth as $$
  select auth.uid() is not null and (
    private.is_verified_zion_global_admin()
    or exists (
      select 1 from public.organization_memberships m
      join public.role_permissions rp on rp.role_id=m.role_id
      join public.permissions p on p.id=rp.permission_id
      where m.organization_id=target_org and m.user_id=auth.uid()
        and m.status='ACTIVE' and p.key=permission_key
    )
  )
$$;
grant usage on schema auth, private, public to authenticated;
grant execute on function auth.uid(), auth.jwt(), private.is_verified_zion_global_admin(), private.has_org_permission(uuid,text) to authenticated;
grant select,insert,update,delete on public.organization_memberships to authenticated;
grant select on public.roles, public.organizations to authenticated;
alter table public.organization_memberships enable row level security;
create policy membership_test_select on public.organization_memberships for select to authenticated using (true);
alter table public.audit_logs enable row level security;
insert into auth.users values
 ('10000000-0000-4000-8000-000000000001','global@example.test'),
 ('10000000-0000-4000-8000-000000000002','local@example.test'),
 ('10000000-0000-4000-8000-000000000003','member@example.test'),
 ('10000000-0000-4000-8000-000000000004','member@example.test'),
 ('10000000-0000-4000-8000-000000000005','replacement@example.test');
insert into public.organizations values ('20000000-0000-4000-8000-000000000001',null);
insert into public.roles values
 ('30000000-0000-4000-8000-000000000001','organization_owner'),
 ('30000000-0000-4000-8000-000000000002','organization_admin'),
 ('30000000-0000-4000-8000-000000000003','member');
insert into public.permissions values
 ('40000000-0000-4000-8000-000000000001','membership.manage'),
 ('40000000-0000-4000-8000-000000000002','membership.role.assign');
insert into public.role_permissions values
 ('30000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002');
insert into public.organization_memberships values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','ACTIVE'),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000001','ACTIVE'),
 ('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000003','ACTIVE');
