-- Allow verified ZION global administrators to inspect platform-wide operational data.
-- This migration adds read access only; all existing write permissions remain unchanged.
-- Execution must go through the Frame production migration gate.

do $$
begin
  if to_regprocedure('private.is_verified_zion_global_admin()') is null then
    raise exception 'Required authorization function private.is_verified_zion_global_admin() is missing';
  end if;
end
$$;

drop policy if exists profiles_select_verified_global_admin on public.profiles;
create policy profiles_select_verified_global_admin
  on public.profiles
  for select
  to authenticated
  using (private.is_verified_zion_global_admin());

drop policy if exists organizations_select_verified_global_admin on public.organizations;
create policy organizations_select_verified_global_admin
  on public.organizations
  for select
  to authenticated
  using (private.is_verified_zion_global_admin());

drop policy if exists organization_memberships_select_verified_global_admin on public.organization_memberships;
create policy organization_memberships_select_verified_global_admin
  on public.organization_memberships
  for select
  to authenticated
  using (private.is_verified_zion_global_admin());

drop policy if exists audit_logs_select_verified_global_admin on public.audit_logs;
create policy audit_logs_select_verified_global_admin
  on public.audit_logs
  for select
  to authenticated
  using (private.is_verified_zion_global_admin());

drop policy if exists zion_analytics_events_select_verified_global_admin on public.zion_analytics_events;
create policy zion_analytics_events_select_verified_global_admin
  on public.zion_analytics_events
  for select
  to authenticated
  using (private.is_verified_zion_global_admin());

drop policy if exists zion_domain_events_select_verified_global_admin on public.zion_domain_events;
create policy zion_domain_events_select_verified_global_admin
  on public.zion_domain_events
  for select
  to authenticated
  using (private.is_verified_zion_global_admin());
