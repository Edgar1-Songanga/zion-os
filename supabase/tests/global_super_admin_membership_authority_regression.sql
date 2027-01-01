\set ON_ERROR_STOP on
-- Super Admin can assign a replacement owner even without a local membership.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',false);
set role authenticated;
insert into public.organization_memberships(id,organization_id,user_id,role_id,status)
values ('50000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','30000000-0000-4000-8000-000000000001','ACTIVE');
-- Once a replacement owner exists, Super Admin can demote the former owner.
update public.organization_memberships
set role_id='30000000-0000-4000-8000-000000000003'
where id='50000000-0000-4000-8000-000000000002';
-- Even the Super Admin cannot accidentally leave the institution without an active owner.
do $test$
declare
  v_rows integer;
begin
  begin
    update public.organization_memberships
    set status='INACTIVE'
    where id='50000000-0000-4000-8000-000000000004';
    raise exception 'Super Admin deactivated the only active owner';
  exception when insufficient_privilege then null;
  end;

  delete from public.organization_memberships
  where id='50000000-0000-4000-8000-000000000004';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'Super Admin deleted the only active owner';
  end if;
end;
$test$;
-- Global administrator can delete a non-owner membership.
delete from public.organization_memberships
where id='50000000-0000-4000-8000-000000000003';
reset role;
do $test$
begin
  if (select count(*) from public.audit_logs) <> 3 then
    raise exception 'Expected audit event for each membership mutation';
  end if;
  if not exists (
    select 1 from public.organization_memberships m
    join public.roles r on r.id=m.role_id
    where m.id='50000000-0000-4000-8000-000000000004'
      and r.key='organization_owner'
  ) then raise exception 'Replacement owner was not assigned'; end if;
end;
$test$;
-- Local administrators cannot alter or remove the remaining owner.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","app_metadata":{}}',false);
set role authenticated;
do $test$
declare
  v_rows integer;
begin
  update public.organization_memberships
  set role_id='30000000-0000-4000-8000-000000000003'
  where id='50000000-0000-4000-8000-000000000004';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'Local administrator changed the owner membership';
  end if;

  update public.organization_memberships
  set status='INACTIVE'
  where id='50000000-0000-4000-8000-000000000004';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'Local administrator deactivated the only active owner';
  end if;

  delete from public.organization_memberships
  where id='50000000-0000-4000-8000-000000000004';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'Local administrator deleted the owner membership';
  end if;
end;
$test$;
reset role;
