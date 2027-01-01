\set ON_ERROR_STOP on

begin;

-- Isolated organization fixture; the transaction is rolled back at the end.
insert into public.organizations (id, name, slug, organization_type, parent_id, created_by)
values (
  '7f000000-0000-4000-8000-000000000001',
  'Global Admin Authority Regression',
  'global-admin-authority-regression',
  'LOCAL_CHURCH',
  null,
  null
)
on conflict (id) do nothing;

-- Simulate the server-managed JWT claims returned by Supabase Auth.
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
begin
  if not private.is_verified_zion_global_admin() then
    raise exception 'Verified global-admin claim was not recognized';
  end if;
  if not private.has_org_permission(
    '7f000000-0000-4000-8000-000000000001',
    'payroll.approve'
  ) then
    raise exception 'Global Super Admin was blocked by organization role permissions';
  end if;
  if not private.has_org_permission_in_hierarchy(
    '7f000000-0000-4000-8000-000000000001',
    'secretariat.member.manage'
  ) then
    raise exception 'Global Super Admin was blocked by hierarchy permissions';
  end if;
  if not private.has_hr_permission_in_hierarchy(
    '7f000000-0000-4000-8000-000000000001',
    'payroll.manage'
  ) then
    raise exception 'Global Super Admin was blocked from local-church HR/payroll';
  end if;
end;
$test$;

-- A normal authenticated account must not inherit the global override.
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
begin
  if private.is_verified_zion_global_admin() then
    raise exception 'Ordinary account was incorrectly recognized as global Super Admin';
  end if;
  if private.has_org_permission(
    '7f000000-0000-4000-8000-000000000001',
    'payroll.approve'
  ) then
    raise exception 'Ordinary account bypassed organization role permissions';
  end if;
end;
$test$;

reset role;
rollback;
