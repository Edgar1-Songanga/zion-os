\set ON_ERROR_STOP on
insert into auth.users(id) values
('a1000000-0000-4000-8000-000000000001'),
('a1000000-0000-4000-8000-000000000002'),
('a1000000-0000-4000-8000-000000000003'),
('a1000000-0000-4000-8000-000000000004');
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',false);
set role authenticated;
insert into public.resa_communities(id,created_by,name,slug)
values('a2000000-0000-4000-8000-000000000001',auth.uid(),'Owner lifecycle','owner-lifecycle');
do $test$
begin
 if not exists(select 1 from public.resa_community_members where community_id='a2000000-0000-4000-8000-000000000001' and user_id=auth.uid() and role='owner' and status='active') then
  raise exception 'Creator was not automatically persisted as active owner';
 end if;
end $test$;
insert into public.resa_community_members(community_id,user_id,role,status)
values('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002','member','active');
update public.resa_community_members set role='moderator'
where community_id='a2000000-0000-4000-8000-000000000001' and user_id='a1000000-0000-4000-8000-000000000002';
reset role;

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',false);
set role authenticated;
insert into public.resa_community_members(community_id,user_id,role,status)
values('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000003','member','active');
update public.resa_community_members set status='suspended'
where community_id='a2000000-0000-4000-8000-000000000001' and user_id='a1000000-0000-4000-8000-000000000003';
do $test$
begin
 begin
  update public.resa_community_members set role='moderator'
  where community_id='a2000000-0000-4000-8000-000000000001' and user_id='a1000000-0000-4000-8000-000000000003';
  raise exception 'Moderator appointed another moderator';
 exception when insufficient_privilege then null;
 end;
 begin
  update public.resa_community_members set status='left'
  where community_id='a2000000-0000-4000-8000-000000000001' and user_id='a1000000-0000-4000-8000-000000000001';
  raise exception 'Moderator changed creator ownership';
 exception when check_violation then null;
 end;
 begin
  delete from public.resa_community_members
  where community_id='a2000000-0000-4000-8000-000000000001' and user_id='a1000000-0000-4000-8000-000000000001';
  raise exception 'Moderator deleted creator ownership';
 exception when check_violation then null;
 end;
end $test$;
reset role;

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000004',false);
set role authenticated;
do $test$
begin
 begin
  insert into public.resa_community_members(community_id,user_id,role,status)
  values('a2000000-0000-4000-8000-000000000001',auth.uid(),'moderator','active');
  raise exception 'Public self-join escalated to moderator';
 exception when insufficient_privilege then null;
 end;
end $test$;
reset role;

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',false);
set role authenticated;
do $test$
begin
 begin
  update public.resa_community_members set status='left',role='member'
  where community_id='a2000000-0000-4000-8000-000000000001' and user_id=auth.uid();
  raise exception 'Creator was able to leave or demote permanent owner membership';
 exception when check_violation then null;
 end;
end $test$;
reset role;
