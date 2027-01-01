\set ON_ERROR_STOP on
insert into public.profiles(id,privacy) values
('00000000-0000-0000-0000-000000000001','{"profile_visibility":"friends"}'),
('00000000-0000-0000-0000-000000000002','{"profile_visibility":"public"}'),
('00000000-0000-0000-0000-000000000003','{"profile_visibility":"public"}'),
('00000000-0000-0000-0000-000000000004','{"profile_visibility":"private"}'),
('00000000-0000-0000-0000-000000000005','{"profile_visibility":"public"}'),
('00000000-0000-0000-0000-000000000006','{"profile_visibility":"friends_of_friends"}'),
('00000000-0000-0000-0000-000000000007','{"profile_visibility":"public"}'),
('00000000-0000-0000-0000-000000000008','{"profile_visibility":"friends"}'),
('00000000-0000-0000-0000-000000000009','{"profile_visibility":"public"}');

insert into public.resa_follows(follower_id,followed_id) values
-- The viewer's own mutual relationships.
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002'),
('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001'),
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003'),
('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001'),
-- Public-to-public third-party edge.
('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000005'),
-- The viewer has a mutual friend with profile 6, which allows friends-of-friends.
('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000006'),
('00000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000002'),
-- A private profile edge must remain hidden from unrelated viewers.
('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000004'),
-- A participant can see their own edge to a friends-only profile.
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000008'),
-- Public profiles are still hidden when either endpoint has blocked the viewer.
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000009'),
('00000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000005'),
('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000007');

insert into public.resa_user_blocks(blocker_id,blocked_id)
values
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000007'),
('00000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000001');

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$
declare visible_count integer;
begin
  if private.resa_profile_visibility_allowed(
    auth.uid(),
    '00000000-0000-0000-0000-000000000006',
    'friends_of_friends'
  ) is not true then
    raise exception 'Friends-of-friends visibility must permit a shared mutual friend';
  end if;
  if private.resa_profile_visibility_allowed(
    auth.uid(),
    '00000000-0000-0000-0000-000000000007',
    'public'
  ) is not false then
    raise exception 'A symmetric block must override public profile visibility';
  end if;
  if private.resa_profile_visibility_allowed(
    auth.uid(),
    '00000000-0000-0000-0000-000000000004',
    'private'
  ) is not false then
    raise exception 'An unrelated viewer must not see a private profile';
  end if;

  select count(*) into visible_count from public.resa_follows;
  if visible_count <> 8 then
    raise exception 'Expected participant, public and friends-of-friends edges but no blocked edges; got %', visible_count;
  end if;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$
declare visible_count integer;
begin
  select count(*) into visible_count from public.resa_follows;
  if visible_count <> 4 then
    raise exception 'Private profile owner should see public-to-public edges and their own edge, but not unrelated friends/private edges; got %', visible_count;
  end if;
end $$;
reset role;
