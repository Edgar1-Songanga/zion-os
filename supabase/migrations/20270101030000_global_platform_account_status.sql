-- Global platform account state, deliberately separate from RESA sanctions and church memberships.
begin;

create table if not exists public.platform_account_status (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null check (status in ('active','suspended','disabled')),
  reason text not null check (char_length(btrim(reason)) between 10 and 2000),
  suspended_until timestamptz,
  changed_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_account_status_expiry_check check (
    (status = 'suspended' and (suspended_until is null or suspended_until > created_at))
    or (status in ('active','disabled') and suspended_until is null)
  )
);

create index if not exists platform_account_status_status_updated_idx
  on public.platform_account_status(status, updated_at desc);

alter table public.platform_account_status enable row level security;
revoke all on public.platform_account_status from anon, authenticated;
grant select on public.platform_account_status to authenticated;

drop policy if exists platform_account_status_read on public.platform_account_status;
create policy platform_account_status_read
  on public.platform_account_status
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_verified_zion_global_admin()
  );

create or replace function public.set_platform_account_status(
  p_user_id uuid,
  p_status text,
  p_reason text,
  p_suspended_until timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
declare
  v_actor uuid := auth.uid();
  v_old_status text;
  v_new public.platform_account_status%rowtype;
  v_is_founder boolean := false;
  v_action text;
begin
  if v_actor is null or not private.is_verified_zion_global_admin() then
    raise exception 'Verified global administrator required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.account_identity_status
    where user_id = v_actor and is_founder = true
  ) then
    raise exception 'Only the platform Super Admin can manage global account status' using errcode = '42501';
  end if;

  if p_user_id is null or p_user_id = v_actor then
    raise exception 'Invalid account target' using errcode = '22023';
  end if;

  if p_status is null or p_status not in ('active','suspended','disabled') then
    raise exception 'Invalid platform account status' using errcode = '22023';
  end if;

  if char_length(btrim(coalesce(p_reason,''))) < 10 or char_length(p_reason) > 2000 then
    raise exception 'A reason between 10 and 2000 characters is required' using errcode = '22023';
  end if;

  if p_status = 'suspended' and p_suspended_until is not null and p_suspended_until <= now() then
    raise exception 'Suspension expiry must be in the future' using errcode = '22023';
  end if;

  if p_status <> 'suspended' and p_suspended_until is not null then
    raise exception 'Only a suspension can have an expiry date' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id and deleted_at is null) then
    raise exception 'Account not found or deleted' using errcode = 'P0002';
  end if;

  select coalesce(is_founder,false) into v_is_founder
  from public.account_identity_status
  where user_id = p_user_id;

  if v_is_founder then
    raise exception 'The platform Super Admin account is protected from global suspension' using errcode = '42501';
  end if;

  select status into v_old_status
  from public.platform_account_status
  where user_id = p_user_id
  for update;

  insert into public.platform_account_status(user_id,status,reason,suspended_until,changed_by)
  values (p_user_id,p_status,btrim(p_reason),p_suspended_until,v_actor)
  on conflict (user_id) do update
    set status = excluded.status,
        reason = excluded.reason,
        suspended_until = excluded.suspended_until,
        changed_by = excluded.changed_by,
        updated_at = now()
  returning * into v_new;

  v_action := case
    when p_status = 'suspended' then 'platform.account.suspended'
    when p_status = 'disabled' then 'platform.account.disabled'
    else 'platform.account.reactivated'
  end;

  insert into public.audit_logs(
    organization_id, actor_user_id, action, resource_type, resource_id, metadata
  ) values (
    null, v_actor, v_action, 'platform_account', p_user_id,
    jsonb_build_object(
      'previous_status', coalesce(v_old_status,'active'),
      'new_status', p_status,
      'reason', btrim(p_reason),
      'suspended_until', p_suspended_until,
      'scope', 'global'
    )
  );

  return jsonb_build_object(
    'user_id', v_new.user_id,
    'status', v_new.status,
    'reason', v_new.reason,
    'suspended_until', v_new.suspended_until,
    'changed_by', v_new.changed_by,
    'updated_at', v_new.updated_at,
    'previous_status', coalesce(v_old_status,'active')
  );
end;
$function$;

revoke all on function public.set_platform_account_status(uuid,text,text,timestamptz) from public, anon;
grant execute on function public.set_platform_account_status(uuid,text,text,timestamptz) to authenticated;

commit;
