\set ON_ERROR_STOP on

begin;

select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', '7f000000-0000-4000-8000-000000000002',
    'role', 'authenticated',
    'app_metadata', jsonb_build_object(
      'zion_global_role', 'global_admin',
      'zion_verified', true
    )
  )::text,
  true
);
select set_config('request.jwt.claim.sub', '7f000000-0000-4000-8000-000000000002', true);
set local role authenticated;

do $test$
declare
  v_visible integer;
  v_created uuid := '7f000000-0000-4000-8000-000000000004';
  v_deleted integer;
begin
  if not private.is_verified_zion_global_admin() then
    raise exception 'Verified global-admin claim was not recognized';
  end if;
  if not private.has_org_permission(
    '7f000000-0000-4000-8000-000000000001', 'payroll.approve'
  ) then
    raise exception 'Global Super Admin was blocked by organization role permissions';
  end if;
  if not private.has_org_permission_in_hierarchy(
    '7f000000-0000-4000-8000-000000000001', 'secretariat.member.manage'
  ) then
    raise exception 'Global Super Admin was blocked by hierarchy permissions';
  end if;
  if not private.has_hr_permission_in_hierarchy(
    '7f000000-0000-4000-8000-000000000001', 'payroll.manage'
  ) then
    raise exception 'Global Super Admin was blocked from local-church HR/payroll';
  end if;

  select count(*) into v_visible from public.organizations
  where id = '7f000000-0000-4000-8000-000000000001';
  if v_visible <> 1 then
    raise exception 'Global Super Admin could not discover an organization without membership';
  end if;

  update public.organizations
  set name = 'Global Admin Updated Organization'
  where id = '7f000000-0000-4000-8000-000000000001';
  get diagnostics v_deleted = row_count;
  if v_deleted <> 1 then
    raise exception 'Global Super Admin could not update an organization without membership';
  end if;

  insert into public.organizations (id, name, slug, organization_type, parent_id, created_by)
  values (v_created, 'Global Admin Mission', 'global-admin-mission-regression', 'MISSION', null, auth.uid());

  delete from public.organizations where id = v_created;
  get diagnostics v_deleted = row_count;
  if v_deleted <> 1 then
    raise exception 'Global Super Admin could not delete an organization';
  end if;

  if not private.can_delete_org_membership(
    '7f000000-0000-4000-8000-000000000001',
    '7f000000-0000-4000-8000-000000000008'
  ) then
    raise exception 'Global Super Admin was blocked from deleting the last organization owner';
  end if;
  if not private.can_update_org_membership(
    '7f000000-0000-4000-8000-000000000001',
    '7f000000-0000-4000-8000-000000000008',
    '7f000000-0000-4000-8000-000000000007',
    'INACTIVE'
  ) then
    raise exception 'Global Super Admin was blocked from changing the last owner membership';
  end if;

  delete from public.organization_memberships
  where id = '7f000000-0000-4000-8000-000000000008';
  get diagnostics v_deleted = row_count;
  if v_deleted <> 1 then
    raise exception 'Global Super Admin could not remove the last active organization owner';
  end if;
end;
$test$;

select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', '7f000000-0000-4000-8000-000000000003',
    'role', 'authenticated',
    'app_metadata', '{}'::jsonb
  )::text,
  true
);
select set_config('request.jwt.claim.sub', '7f000000-0000-4000-8000-000000000003', true);

do $test$
declare
  v_visible integer;
begin
  if private.is_verified_zion_global_admin() then
    raise exception 'Ordinary account was incorrectly recognized as global Super Admin';
  end if;
  if private.has_org_permission(
    '7f000000-0000-4000-8000-000000000001', 'payroll.approve'
  ) then
    raise exception 'Ordinary account bypassed organization role permissions';
  end if;
  select count(*) into v_visible from public.organizations
  where id = '7f000000-0000-4000-8000-000000000001';
  if v_visible <> 0 then
    raise exception 'Ordinary account discovered an organization without membership';
  end if;
  if private.can_delete_org_membership(
    '7f000000-0000-4000-8000-000000000006',
    '7f000000-0000-4000-8000-000000000009'
  ) then
    raise exception 'Ordinary account bypassed the last-owner deletion guard';
  end if;
  if private.can_update_org_membership(
    '7f000000-0000-4000-8000-000000000006',
    '7f000000-0000-4000-8000-000000000009',
    '7f000000-0000-4000-8000-000000000007',
    'INACTIVE'
  ) then
    raise exception 'Ordinary account bypassed the last-owner update guard';
  end if;
  begin
    delete from public.organization_memberships
    where id = '7f000000-0000-4000-8000-000000000009';
    raise exception 'Ordinary account removed the last active organization owner';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.organizations (id, name, slug, organization_type, parent_id, created_by)
    values ('7f000000-0000-4000-8000-000000000005', 'Unauthorized Mission', 'unauthorized-mission-regression', 'MISSION', null, auth.uid());
    raise exception 'Ordinary account created an institutional organization';
  exception when insufficient_privilege then
    null;
  end;
end;
$test$;

reset role;
rollback;
