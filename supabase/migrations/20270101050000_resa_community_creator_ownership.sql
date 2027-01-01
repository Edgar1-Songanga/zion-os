begin;
create or replace function private.resa_is_community_creator(p_community_id uuid,p_user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, pg_temp
as $function$
  select p_user_id = auth.uid() and exists (
    select 1 from public.resa_communities c
    where c.id = p_community_id and c.created_by = auth.uid()
  );
$function$;
revoke all on function private.resa_is_community_creator(uuid,uuid) from public, anon;
grant execute on function private.resa_is_community_creator(uuid,uuid) to authenticated;

create or replace function private.resa_community_owner_membership_guard()
returns trigger language plpgsql security definer
set search_path = pg_catalog, pg_temp
as $function$
declare v_creator_id uuid;
begin
  if tg_op = 'UPDATE' then
    if new.community_id is distinct from old.community_id or new.user_id is distinct from old.user_id then
      raise exception using errcode='23514', message='RESA community membership identity is immutable';
    end if;
    select c.created_by into v_creator_id from public.resa_communities c where c.id=old.community_id;
    if old.user_id = v_creator_id then
      raise exception using errcode='23514', message='The community creator ownership cannot be changed or removed';
    end if;
    if new.role = 'owner' then
      raise exception using errcode='23514', message='Only the community creator can hold the owner role';
    end if;
    return new;
  end if;
  select c.created_by into v_creator_id from public.resa_communities c where c.id=new.community_id;
  if new.user_id = v_creator_id then
    new.role := 'owner';
    new.status := 'active';
  elsif new.role = 'owner' then
    raise exception using errcode='23514', message='Only the community creator can hold the owner role';
  end if;
  return new;
end;
$function$;
revoke all on function private.resa_community_owner_membership_guard() from public, anon, authenticated;

create or replace function private.resa_community_owner_membership_delete_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $function$
begin
  if exists (
    select 1 from public.resa_communities c
    where c.id = old.community_id and c.created_by = old.user_id
  ) then
    raise exception using
      errcode = '23514',
      message = 'The community creator ownership cannot be deleted';
  end if;
  return old;
end;
$function$;
revoke all on function private.resa_community_owner_membership_delete_guard() from public, anon, authenticated;

create or replace function private.resa_community_creator_immutable()
returns trigger language plpgsql
set search_path = pg_catalog, pg_temp
as $function$
begin
  if new.created_by is distinct from old.created_by then
    raise exception using errcode='23514', message='RESA community creator cannot be reassigned';
  end if;
  return new;
end;
$function$;
revoke all on function private.resa_community_creator_immutable() from public, anon, authenticated;

-- Reconcile existing creator rows before the immutability trigger is installed.
update public.resa_community_members m
set role='owner', status='active'
from public.resa_communities c
where c.id=m.community_id and c.created_by=m.user_id
  and (m.role is distinct from 'owner' or m.status is distinct from 'active');

insert into public.resa_community_members(community_id,user_id,role,status)
select c.id,c.created_by,'owner','active'
from public.resa_communities c
where not exists (
  select 1 from public.resa_community_members m
  where m.community_id=c.id and m.user_id=c.created_by
);

drop trigger if exists trg_resa_community_owner_membership_guard on public.resa_community_members;
create trigger trg_resa_community_owner_membership_guard
before insert or update on public.resa_community_members
for each row execute function private.resa_community_owner_membership_guard();

drop trigger if exists trg_resa_community_owner_membership_delete_guard on public.resa_community_members;
create trigger trg_resa_community_owner_membership_delete_guard
before delete on public.resa_community_members
for each row execute function private.resa_community_owner_membership_delete_guard();

drop trigger if exists trg_resa_community_creator_immutable on public.resa_communities;
create trigger trg_resa_community_creator_immutable
before update of created_by on public.resa_communities
for each row execute function private.resa_community_creator_immutable();

create or replace function private.resa_create_community_owner_membership()
returns trigger language plpgsql security definer
set search_path = pg_catalog, pg_temp
as $function$
begin
  insert into public.resa_community_members(community_id,user_id,role,status)
  values(new.id,new.created_by,'owner','active');
  return new;
end;
$function$;
revoke all on function private.resa_create_community_owner_membership() from public, anon, authenticated;
drop trigger if exists trg_resa_create_community_owner_membership on public.resa_communities;
create trigger trg_resa_create_community_owner_membership
after insert on public.resa_communities
for each row execute function private.resa_create_community_owner_membership();

-- Self-join is member-only; moderators can add members; only the creator can
-- appoint additional moderators. The owner role is reserved for the creator.
drop policy if exists resa_community_members_insert on public.resa_community_members;
create policy resa_community_members_insert on public.resa_community_members
for insert to authenticated with check (
  (user_id=(select auth.uid()) and role='member' and status='active'
    and private.resa_is_public_community(community_id))
  or (user_id<>(select auth.uid()) and role='member' and status in ('active','invited')
    and private.resa_is_community_moderator(community_id,(select auth.uid())))
  or (user_id<>(select auth.uid()) and role='moderator' and status in ('active','invited')
    and private.resa_is_community_creator(community_id,(select auth.uid())))
);

-- Moderators manage ordinary members. Creator alone changes moderator roles.
drop policy if exists resa_community_members_update on public.resa_community_members;
create policy resa_community_members_update on public.resa_community_members
for update to authenticated
using (
  private.resa_is_community_creator(community_id,(select auth.uid()))
  or private.resa_is_community_moderator(community_id,(select auth.uid()))
  or user_id=(select auth.uid())
)
with check (
  (private.resa_is_community_creator(community_id,(select auth.uid())) and role in ('member','moderator'))
  or (role='member' and private.resa_is_community_moderator(community_id,(select auth.uid())))
  or (user_id=(select auth.uid()) and status='left' and role='member')
);
commit;
