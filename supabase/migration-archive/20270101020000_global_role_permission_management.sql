-- Audited global role-permission administration for verified platform Super Admins.
-- role_permissions is a shared global matrix, not organization-scoped.
create or replace function public.set_global_role_permission(
  p_role_id uuid,
  p_permission_id uuid,
  p_enabled boolean
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
declare
  v_role_key text;
  v_permission_key text;
  v_changed boolean := false;
  v_rows bigint := 0;
  v_action text;
begin
  if auth.uid() is null or not private.is_verified_zion_global_admin() then
    raise exception 'Verified global administrator required' using errcode = '42501';
  end if;

  if p_role_id is null or p_permission_id is null or p_enabled is null then
    raise exception 'Role, permission and enabled state are required' using errcode = '22023';
  end if;

  select r.key into v_role_key
  from public.roles r
  where r.id = p_role_id
  for update;

  if v_role_key is null then
    raise exception 'Role not found' using errcode = 'P0002';
  end if;

  select p.key into v_permission_key
  from public.permissions p
  where p.id = p_permission_id;

  if v_permission_key is null then
    raise exception 'Permission not found' using errcode = 'P0002';
  end if;

  if p_enabled then
    insert into public.role_permissions(role_id, permission_id)
    values (p_role_id, p_permission_id)
    on conflict (role_id, permission_id) do nothing;
    get diagnostics v_rows = row_count;
    v_changed := v_rows > 0;
    v_action := 'access_control.permission_granted';
  else
    delete from public.role_permissions
    where role_id = p_role_id and permission_id = p_permission_id;
    get diagnostics v_rows = row_count;
    v_changed := v_rows > 0;
    v_action := 'access_control.permission_revoked';
  end if;

  if v_changed then
    insert into public.audit_logs (
      organization_id, actor_user_id, action, resource_type, resource_id, metadata
    ) values (
      null, auth.uid(), v_action, 'role_permission', p_role_id,
      jsonb_build_object(
        'role_id', p_role_id,
        'role_key', v_role_key,
        'permission_id', p_permission_id,
        'permission_key', v_permission_key,
        'enabled', p_enabled,
        'scope', 'global'
      )
    );
  end if;

  return jsonb_build_object(
    'role_id', p_role_id,
    'permission_id', p_permission_id,
    'enabled', p_enabled,
    'changed', v_changed,
    'scope', 'global'
  );
end;
$function$;

revoke all on function public.set_global_role_permission(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_global_role_permission(uuid, uuid, boolean) to authenticated;
