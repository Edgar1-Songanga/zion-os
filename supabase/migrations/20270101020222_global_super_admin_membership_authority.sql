-- Global Super Admin authority over institutional membership administration.
-- Lower-level organization roles cannot constrain a verified platform administrator.
-- Owner continuity is preserved: an active owner can be replaced only after another
-- active owner exists; the Super Admin may appoint that replacement first.

create or replace function private.can_assign_org_role(target_org uuid, target_role_id uuid)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select
    (
      private.is_verified_zion_global_admin()
      and exists (select 1 from public.roles r where r.id = target_role_id)
    )
    or exists (
      select 1
      from public.organization_memberships actor_membership
      join public.role_permissions actor_rp on actor_rp.role_id = actor_membership.role_id
      join public.permissions actor_permission on actor_permission.id = actor_rp.permission_id
      join public.roles target_role on target_role.id = target_role_id
      where actor_membership.organization_id = target_org
        and actor_membership.user_id = auth.uid()
        and actor_membership.status = 'ACTIVE'
        and actor_permission.key = 'membership.role.assign'
        and target_role.key <> 'organization_owner'
    );
$function$;

create or replace function private.can_update_org_membership(
  target_org uuid,
  target_membership uuid,
  target_role_id uuid,
  target_status text
)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select
    (
      private.is_verified_zion_global_admin()
      and exists (
        select 1
        from public.organization_memberships current_membership
        join public.roles current_membership_role on current_membership_role.id = current_membership.role_id
        join public.roles next_role on next_role.id = target_role_id
        where current_membership.id = target_membership
          and current_membership.organization_id = target_org
          and (
            current_membership_role.key <> 'organization_owner'
            or (next_role.key = 'organization_owner' and target_status = 'ACTIVE')
            or exists (
              select 1
              from public.organization_memberships other_owner
              join public.roles other_role on other_role.id = other_owner.role_id
              where other_owner.organization_id = target_org
                and other_owner.id <> target_membership
                and other_owner.status = 'ACTIVE'
                and other_role.key = 'organization_owner'
            )
          )
      )
    )
    or (
      not private.is_verified_zion_global_admin()
      and private.has_org_permission(target_org, 'membership.manage')
      and exists (
        select 1
        from public.organization_memberships current_membership
        join public.roles current_membership_role on current_membership_role.id = current_membership.role_id
        where current_membership.id = target_membership
          and current_membership.organization_id = target_org
          and current_membership_role.key <> 'organization_owner'
      )
      and (
        private.can_assign_org_role(target_org, target_role_id)
        or exists (
          select 1
          from public.organization_memberships current_membership
          where current_membership.id = target_membership
            and current_membership.organization_id = target_org
            and current_membership.role_id = target_role_id
        )
      )
    );
$function$;

create or replace function private.can_delete_org_membership(
  target_org uuid,
  target_membership uuid
)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select
    (
      private.is_verified_zion_global_admin()
      and exists (
        select 1
        from public.organization_memberships target
        join public.roles target_role on target_role.id = target.role_id
        where target.id = target_membership
          and target.organization_id = target_org
          and (
            target_role.key <> 'organization_owner'
            or exists (
              select 1
              from public.organization_memberships other_owner
              join public.roles other_role on other_role.id = other_owner.role_id
              where other_owner.organization_id = target_org
                and other_owner.id <> target_membership
                and other_owner.status = 'ACTIVE'
                and other_role.key = 'organization_owner'
            )
          )
      )
    )
    or (
      not private.is_verified_zion_global_admin()
      and private.has_org_permission(target_org, 'membership.manage')
      and exists (
        select 1
        from public.organization_memberships target
        join public.roles target_role on target_role.id = target.role_id
        where target.id = target_membership
          and target.organization_id = target_org
          and target_role.key <> 'organization_owner'
      )
    );
$function$;

drop policy if exists memberships_insert on public.organization_memberships;
create policy memberships_insert
on public.organization_memberships
for insert to authenticated
with check (
  (
    private.is_verified_zion_global_admin()
    and exists (select 1 from public.roles r where r.id = role_id)
  )
  or (
    user_id = (select auth.uid())
    and status = 'PENDING'
    and role_id = (select id from public.roles where key = 'member' limit 1)
  )
  or (
    exists (
      select 1 from public.organizations o
      where o.id = organization_id and o.created_by = (select auth.uid())
    )
    and user_id = (select auth.uid())
    and status = 'ACTIVE'
    and role_id = (select id from public.roles where key = 'organization_owner' limit 1)
  )
  or (
    private.has_org_permission(organization_id, 'membership.manage')
    and (
      role_id = (select id from public.roles where key = 'member' limit 1)
      or private.can_assign_org_role(organization_id, role_id)
    )
  )
);

drop policy if exists memberships_update_admin on public.organization_memberships;
drop function if exists private.can_update_org_membership(uuid, uuid, uuid);
create policy memberships_update_admin
on public.organization_memberships
for update to authenticated
using (
  private.is_verified_zion_global_admin()
  or (
    private.has_org_permission(organization_id, 'membership.manage')
    and not exists (
      select 1
      from public.roles existing_role
      where existing_role.id = organization_memberships.role_id
        and existing_role.key = 'organization_owner'
    )
  )
)
with check (private.can_update_org_membership(organization_id, id, role_id, status));

drop policy if exists memberships_delete_admin on public.organization_memberships;
create policy memberships_delete_admin
on public.organization_memberships
for delete to authenticated
using (private.can_delete_org_membership(organization_id, id));

-- Serialize owner removal/transfer per organization. RLS checks remain the first
-- authorization boundary; this trigger closes the concurrent last-owner race by
-- locking the organization row and rechecking the owner invariant at write time.
create or replace function private.guard_last_active_organization_owner()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_old_is_active_owner boolean;
  v_new_is_active_owner boolean := false;
  v_has_other_active_owner boolean;
begin
  select (r.key = 'organization_owner' and old.status = 'ACTIVE')
    into v_old_is_active_owner
  from public.roles r
  where r.id = old.role_id;

  if not coalesce(v_old_is_active_owner, false) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  -- A row lock serializes membership owner changes for the same institution.
  perform 1
  from public.organizations o
  where o.id = old.organization_id
  for update;

  if tg_op = 'UPDATE' then
    select (r.key = 'organization_owner' and new.status = 'ACTIVE')
      into v_new_is_active_owner
    from public.roles r
    where r.id = new.role_id;
  end if;

  if coalesce(v_new_is_active_owner, false) then
    return new;
  end if;

  select exists (
    select 1
    from public.organization_memberships m
    join public.roles r on r.id = m.role_id
    where m.organization_id = old.organization_id
      and m.id <> old.id
      and m.status = 'ACTIVE'
      and r.key = 'organization_owner'
  ) into v_has_other_active_owner;

  if not coalesce(v_has_other_active_owner, false) then
    raise exception 'The organization must retain at least one active owner'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

drop trigger if exists organization_memberships_last_owner_guard on public.organization_memberships;
create trigger organization_memberships_last_owner_guard
before update or delete on public.organization_memberships
for each row execute function private.guard_last_active_organization_owner();

revoke all on function private.guard_last_active_organization_owner() from public, anon;

-- Every membership mutation receives an immutable audit event, including actions
-- performed by a global administrator who has no local organization membership.
create or replace function private.audit_organization_membership_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
declare
  v_old jsonb;
  v_new jsonb;
  v_org uuid;
  v_membership uuid;
  v_action text;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_org := new.organization_id;
    v_membership := new.id;
    v_action := 'organization.membership.created';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_org := new.organization_id;
    v_membership := new.id;
    v_action := 'organization.membership.updated';
  else
    v_old := to_jsonb(old);
    v_org := old.organization_id;
    v_membership := old.id;
    v_action := 'organization.membership.deleted';
  end if;

  insert into public.audit_logs (
    organization_id, actor_user_id, action, resource_type, resource_id, metadata
  ) values (
    v_org,
    auth.uid(),
    v_action,
    'organization_membership',
    v_membership,
    jsonb_build_object('old', v_old, 'new', v_new, 'authority', case
      when private.is_verified_zion_global_admin() then 'verified_global_admin'
      else 'organization_role'
    end)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

drop trigger if exists organization_memberships_audit_change on public.organization_memberships;
create trigger organization_memberships_audit_change
after insert or update or delete on public.organization_memberships
for each row execute function private.audit_organization_membership_change();

revoke all on function private.can_assign_org_role(uuid, uuid) from public, anon;
revoke all on function private.can_update_org_membership(uuid, uuid, uuid, text) from public, anon;
revoke all on function private.can_delete_org_membership(uuid, uuid) from public, anon;
revoke all on function private.audit_organization_membership_change() from public, anon;
grant execute on function private.can_assign_org_role(uuid, uuid) to authenticated;
grant execute on function private.can_update_org_membership(uuid, uuid, uuid, text) to authenticated;
grant execute on function private.can_delete_org_membership(uuid, uuid) to authenticated;
