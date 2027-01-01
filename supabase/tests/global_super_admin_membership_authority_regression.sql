\set ON_ERROR_STOP on
-- Super Admin can assign a replacement owner even without a local membership.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',false);
set role authenticated;
insert into public.organization_memberships(id,organization_id,user_id,role_id,status)
values ('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000001','ACTIVE');
-- Once a replacement owner exists, Super Admin can demote the former owner.
update public.organization_memberships
set role_id='30000000-0000-4000-8000-000000000003'
where id='50000000-0000-4000-8000-000000000002';
-- Global administrator can delete a non-owner membership.
delete from public.organization_memberships
where id='50000000-0000-4000-8000-000000000001';
reset role;
do $test$
begin
  if (select count(*) from public.audit_logs) <> 3 then
    raise exception 'Expected audit event for each membership mutation';
  end if;
  if not exists (
    select 1 from public.organization_memberships m
    join public.roles r on r.id=m.role_id
    where m.id='50000000-0000-4000-8000-000000000003'
      and r.key='organization_owner'
  ) then raise exception 'Replacement owner was not assigned'; end if;
end;
$test$;
-- A local administrator cannot demote or delete the remaining owner.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","app_metadata":{}}',false);
set role authenticated;
do $test$
begin
  begin
    update public.organization_memberships
    set role_id='30000000-0000-4000-8000-000000000003'
    where id='50000000-0000-4000-8000-000000000003';
    raise exception 'Local administrator changed global-protected owner membership';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.organization_memberships
    set status='INACTIVE'
    where id='50000000-0000-4000-8000-000000000003';
    raise exception 'Super Admin deactivated the only active owner';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.organization_memberships
    where id='50000000-0000-4000-8000-000000000003';
    raise exception 'Local administrator deleted owner membership';
  exception when insufficient_privilege then null;
  end;
end;
$test$;
reset role;
