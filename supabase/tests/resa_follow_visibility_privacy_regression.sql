\set ON_ERROR_STOP on
insert into public.profiles(id,privacy) values
('00000000-0000-0000-0000-000000000001','{"profile_visibility":"friends"}'),
('00000000-0000-0000-0000-000000000002','{"profile_visibility":"friends"}'),
('00000000-0000-0000-0000-000000000003','{"profile_visibility":"public"}'),
('00000000-0000-0000-0000-000000000004','{"profile_visibility":"private"}'),
('00000000-0000-0000-0000-000000000005','{"profile_visibility":"public"}');
insert into public.resa_follows(follower_id,followed_id) values
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002'),
('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001'),
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003'),
('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001'),
('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000004'),
('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000005');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$
declare visible_count integer;
begin
  select count(*) into visible_count from public.resa_follows;
  if visible_count <> 5 then
    raise exception 'Expected own edges, mutual-friend edges and public-to-public edges, got %', visible_count;
  end if;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$
declare visible_count integer;
begin
  select count(*) into visible_count from public.resa_follows;
  if visible_count <> 1 then
    raise exception 'Private profile owner should see only own edge, got %', visible_count;
  end if;
end $$;
reset role;
