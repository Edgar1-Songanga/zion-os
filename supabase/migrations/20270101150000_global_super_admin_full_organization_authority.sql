-- The verified global Super Admin is not subject to organization-level role matrices.
-- Ordinary users remain governed by their active memberships and assigned permissions.
-- Data integrity, immutable identity fields, and specialized privacy/lifecycle guards remain enforced.

create or replace function private.has_org_permission(target_org uuid, permission_key text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select auth.uid() is not null
    and (
      private.is_verified_zion_global_admin()
      or exists (
        select 1
        from public.organization_memberships m
        join public.role_permissions rp on rp.role_id = m.role_id
        join public.permissions p on p.id = rp.permission_id
        where m.organization_id = target_org
          and m.user_id = auth.uid()
          and m.status = 'ACTIVE'
          and p.key = permission_key
      )
    );
$function$;

comment on function private.has_org_permission(uuid, text) is
  'Checks ordinary organization role permissions; verified ZION global Super Admin bypasses local role matrices for all permission keys.';

create or replace function private.has_org_permission_in_hierarchy(target_org uuid, permission_key text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth
as $function$
  with recursive org_tree as (
    select o.id, o.parent_id
    from public.organizations o
    where o.id = target_org
    union all
    select parent.id, parent.parent_id
    from public.organizations parent
    join org_tree child on child.parent_id = parent.id
  )
  select auth.uid() is not null
    and (
      private.is_verified_zion_global_admin()
      or exists (
        select 1
        from org_tree t
        join public.organization_memberships m on m.organization_id = t.id
        join public.role_permissions rp on rp.role_id = m.role_id
        join public.permissions p on p.id = rp.permission_id
        where m.user_id = auth.uid()
          and m.status = 'ACTIVE'
          and p.key = permission_key
      )
    );
$function$;

comment on function private.has_org_permission_in_hierarchy(uuid, text) is
  'Checks permissions inherited through an organization hierarchy; verified ZION global Super Admin bypasses local role matrices.';

create or replace function private.has_hr_permission_in_hierarchy(target_org uuid, permission_key text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select auth.uid() is not null
    and exists (
      select 1
      from public.organizations target
      where target.id = target_org
        and (
          private.is_verified_zion_global_admin()
          or (
            target.organization_type in (
              'MISSION', 'CONFERENCE', 'UNION', 'DIVISION', 'GENERAL_CONFERENCE'
            )
            and private.has_org_permission_in_hierarchy(target_org, permission_key)
          )
        )
    );
$function$;

comment on function private.has_hr_permission_in_hierarchy(uuid, text) is
  'Allows verified ZION global Super Admin to administer HR and payroll at every organization level; ordinary access remains scoped to eligible organizational levels and inherited role permissions.';

-- Global Super Admin membership changes are not constrained by local owner
-- succession rules. Ordinary administrators retain the existing safeguards.
create or replace function private.can_delete_org_membership(
  target_org uuid,
  target_membership uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select
    (
      private.is_verified_zion_global_admin()
      and exists (
        select 1
        from public.organization_memberships target
        where target.id = target_membership
          and target.organization_id = target_org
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

create or replace function private.can_update_org_membership(
  target_org uuid,
  target_membership uuid,
  target_role_id uuid,
  target_status text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth
as $function$
  select
    (
      private.is_verified_zion_global_admin()
      and exists (
        select 1
        from public.organization_memberships current_membership
        join public.roles next_role on next_role.id = target_role_id
        where current_membership.id = target_membership
          and current_membership.organization_id = target_org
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

revoke all on function private.can_delete_org_membership(uuid, uuid) from public, anon;
grant execute on function private.can_delete_org_membership(uuid, uuid) to authenticated;
revoke all on function private.can_update_org_membership(uuid, uuid, uuid, text) from public, anon;
grant execute on function private.can_update_org_membership(uuid, uuid, uuid, text) to authenticated;

-- The global Super Admin may repair ownership even when an organization has
-- only one active owner. Ordinary administrators must retain the last owner.
create or replace function private.guard_last_active_organization_owner()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
declare
  v_old_is_active_owner boolean;
  v_new_is_active_owner boolean := false;
  v_has_other_active_owner boolean;
begin
  if private.is_verified_zion_global_admin() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  select (r.key = 'organization_owner' and old.status = 'ACTIVE')
    into v_old_is_active_owner
  from public.roles r
  where r.id = old.role_id;

  if not coalesce(v_old_is_active_owner, false) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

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

revoke all on function private.guard_last_active_organization_owner() from public, anon, authenticated;

-- The global Super Admin can discover and administer every organization.
drop policy if exists organizations_select_member on public.organizations;
create policy organizations_select_member
on public.organizations
for select
to authenticated
using (
  created_by = (select auth.uid())
  or private.is_org_member(id)
  or private.is_verified_zion_global_admin()
);

-- Ordinary users retain the original self-created local-church path.
-- Global Super Admin may create any supported organization type and hierarchy.
drop policy if exists organizations_insert_authenticated on public.organizations;
create policy organizations_insert_authenticated
on public.organizations
for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and (
    private.is_verified_zion_global_admin()
    or (organization_type = 'LOCAL_CHURCH' and parent_id is null)
  )
);

-- Hard deletion is available only to the verified global Super Admin.
-- Foreign keys and database integrity constraints still prevent unsafe orphaning.
drop policy if exists organizations_delete_global_admin on public.organizations;
create policy organizations_delete_global_admin
on public.organizations
for delete
to authenticated
using (private.is_verified_zion_global_admin());

grant delete on public.organizations to authenticated;

revoke all on function private.has_org_permission(uuid, text) from public, anon;
grant execute on function private.has_org_permission(uuid, text) to authenticated;
revoke all on function private.has_org_permission_in_hierarchy(uuid, text) from public, anon;
grant execute on function private.has_org_permission_in_hierarchy(uuid, text) to authenticated;
revoke all on function private.has_hr_permission_in_hierarchy(uuid, text) from public, anon;
grant execute on function private.has_hr_permission_in_hierarchy(uuid, text) to authenticated;
