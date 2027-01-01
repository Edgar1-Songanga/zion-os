-- Global platform account state, deliberately separate from RESA sanctions and church memberships.
begin;

-- The founder marker is the immutable Super Admin protection boundary.
create or replace function private.is_zion_platform_founder(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.account_identity_status
    where user_id = p_user_id and is_founder = true
  );
$function$;

revoke all on function private.is_zion_platform_founder(uuid) from public, anon;
grant execute on function private.is_zion_platform_founder(uuid) to authenticated, service_role;

create unique index if not exists account_identity_status_single_founder_idx
  on public.account_identity_status(is_founder)
  where is_founder = true;

drop policy if exists account_identity_status_admin_insert on public.account_identity_status;
create policy account_identity_status_admin_insert
  on public.account_identity_status
  for insert to authenticated
  with check (
    private.is_verified_zion_global_admin()
    and (is_founder = false or private.is_zion_platform_founder((select auth.uid())))
  );

drop policy if exists account_identity_status_admin_update on public.account_identity_status;
create policy account_identity_status_admin_update
  on public.account_identity_status
  for update to authenticated
  using (
    private.is_verified_zion_global_admin()
    and (not is_founder or private.is_zion_platform_founder((select auth.uid())))
  )
  with check (
    private.is_verified_zion_global_admin()
    and (not is_founder or private.is_zion_platform_founder((select auth.uid())))
  );

create or replace function private.prevent_founder_flag_mutation()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.is_founder is distinct from old.is_founder then
    raise exception 'The platform Super Admin founder marker is immutable' using errcode = '42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists protect_platform_founder_marker on public.account_identity_status;
create trigger protect_platform_founder_marker
  before update of is_founder on public.account_identity_status
  for each row execute function private.prevent_founder_flag_mutation();

-- Protect the founder identity from deletion, including auth.users cascades.
create or replace function private.prevent_founder_identity_delete()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if old.is_founder then
    raise exception 'The platform Super Admin founder identity cannot be deleted' using errcode = '42501';
  end if;
  return old;
end;
$function$;

revoke all on function private.prevent_founder_flag_mutation() from public, anon, authenticated;
revoke all on function private.prevent_founder_identity_delete() from public, anon, authenticated;
drop trigger if exists protect_platform_founder_identity_delete on public.account_identity_status;
create trigger protect_platform_founder_identity_delete
  before delete on public.account_identity_status
  for each row execute function private.prevent_founder_identity_delete();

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

  -- Serialize concurrent changes per target so the audit's previous_status
  -- always reflects the immediately preceding committed account state.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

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

  insert into public.notifications(user_id,type,title,body,channel,priority,data)
  values (
    p_user_id,
    'platform.account.status',
    case
      when p_status = 'suspended' then 'Acesso à plataforma suspenso'
      when p_status = 'disabled' then 'Conta desactivada na plataforma'
      else 'Acesso à plataforma restabelecido'
    end,
    case
      when p_status = 'suspended' then 'O acesso ao ZION OS e ao RESA foi suspenso. Fundamentação: ' || btrim(p_reason)
      when p_status = 'disabled' then 'O acesso ao ZION OS e ao RESA foi desactivado. Fundamentação: ' || btrim(p_reason)
      else 'O acesso ao ZION OS e ao RESA foi restabelecido. Fundamentação: ' || btrim(p_reason)
    end,
    'in_app',
    'high',
    jsonb_build_object('status',p_status,'suspended_until',p_suspended_until,'scope','global')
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


-- Account-level RESA sanctions must never override the protected Super Admin identity.
create or replace function private.resa_assert_account_action(p_user_id uuid,p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_restriction text;
begin
  if p_user_id is null then
    raise exception 'Authenticated actor is required';
  end if;
  if p_action not in ('publishing','interaction') then
    raise exception 'Invalid RESA action';
  end if;

  if exists (
    select 1 from public.account_identity_status
    where user_id = p_user_id and is_founder = true
  ) then
    return;
  end if;

  if exists (
    select 1 from public.resa_account_sanctions s
    where s.target_user_id = p_user_id
      and s.status = 'active'
      and (s.expires_at is null or s.expires_at > now())
      and s.restriction_type = 'account'
  ) then
    raise exception 'RESA_ACCOUNT_SUSPENDED' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.resa_account_sanctions s
    where s.target_user_id = p_user_id
      and s.status = 'active'
      and (s.expires_at is null or s.expires_at > now())
      and s.restriction_type = p_action
  ) then
    v_restriction := p_action;
    raise exception 'RESA_ACTION_RESTRICTED:%', v_restriction using errcode = '42501';
  end if;
end;
$function$;

create or replace function private.prevent_founder_resa_account_sanction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if exists (
    select 1 from public.account_identity_status
    where user_id = new.target_user_id and is_founder = true
  ) then
    raise exception 'The platform Super Admin is protected from RESA account sanctions' using errcode = '42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists protect_founder_resa_account_sanction on public.resa_account_sanctions;
create trigger protect_founder_resa_account_sanction
  before insert or update of target_user_id on public.resa_account_sanctions
  for each row execute function private.prevent_founder_resa_account_sanction();
revoke all on function private.prevent_founder_resa_account_sanction() from public, anon, authenticated;

-- One database predicate protects every authenticated table and Storage object,
-- including direct Supabase clients that do not pass through the NestJS API.
create or replace function private.is_platform_account_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_user_id is not null and exists (
    select 1
    from auth.users u
    left join public.account_identity_status i on i.user_id = u.id
    left join public.platform_account_status s on s.user_id = u.id
    where u.id = p_user_id
      and (
        coalesce(i.is_founder,false) = true
        or s.user_id is null
        or s.status = 'active'
        or (s.status = 'suspended' and s.suspended_until is not null and s.suspended_until <= now())
      )
  );
$function$;

revoke all on function private.is_platform_account_active(uuid) from public, anon;
grant execute on function private.is_platform_account_active(uuid) to authenticated, service_role;

do $policy$
declare
  v_table record;
begin
  for v_table in
    select n.nspname, c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r','p')
      and c.relrowsecurity = true
  loop
    execute format('drop policy if exists platform_account_active_gate on %I.%I', v_table.nspname, v_table.relname);
    execute format(
      'create policy platform_account_active_gate on %I.%I as restrictive for all to authenticated using ((select private.is_platform_account_active((select auth.uid())))) with check ((select private.is_platform_account_active((select auth.uid()))))',
      v_table.nspname, v_table.relname
    );
  end loop;
end;
$policy$;

-- Storage objects are protected independently from PostgREST table access.
drop policy if exists platform_account_active_gate on storage.objects;
create policy platform_account_active_gate
  on storage.objects as restrictive
  for all to authenticated
  using ((select private.is_platform_account_active((select auth.uid()))))
  with check ((select private.is_platform_account_active((select auth.uid()))));

-- Realtime private broadcast/presence authorization uses its own RLS table.
drop policy if exists platform_account_active_gate on realtime.messages;
create policy platform_account_active_gate
  on realtime.messages as restrictive
  for all to authenticated
  using ((select private.is_platform_account_active((select auth.uid()))))
  with check ((select private.is_platform_account_active((select auth.uid()))));

-- A narrowly scoped self-service RPC lets the API identify a blocked session
-- without opening any other Data API route to a suspended account.
create or replace function public.platform_account_access_state()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
declare
  v_user_id uuid := auth.uid();
  v_is_founder boolean := false;
  v_status text := 'active';
  v_suspended_until timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authenticated account required' using errcode = '42501';
  end if;

  select coalesce(i.is_founder,false), s.status, s.suspended_until
    into v_is_founder, v_status, v_suspended_until
  from (select v_user_id as user_id) actor
  left join public.account_identity_status i on i.user_id = actor.user_id
  left join public.platform_account_status s on s.user_id = actor.user_id;

  if v_status = 'suspended' and v_suspended_until is not null and v_suspended_until <= now() then
    v_status := 'active';
  end if;

  return jsonb_build_object(
    'is_founder', coalesce(v_is_founder,false),
    'status', coalesce(v_status,'active'),
    'suspended_until', v_suspended_until
  );
end;
$function$;

revoke all on function public.platform_account_access_state() from public, anon;
grant execute on function public.platform_account_access_state() to authenticated, service_role;

-- PostgREST pre-request enforcement also blocks authenticated RPC calls,
-- which can otherwise execute SECURITY DEFINER functions outside table RLS.
create or replace function public.platform_account_request_guard()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
declare
  v_claims jsonb;
begin
  if current_setting('request.path', true) in ('rpc/platform_account_access_state','/rpc/platform_account_access_state') then
    return;
  end if;

  v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  if coalesce(v_claims->>'role','') <> 'authenticated' then
    return;
  end if;

  if auth.uid() is not null and private.is_platform_account_active(auth.uid()) then
    return;
  end if;

  raise sqlstate 'PGRST'
    using message = json_build_object(
      'code', 'PLATFORM_ACCOUNT_RESTRICTED',
      'message', 'This platform account is suspended or disabled.'
    )::text,
    detail = json_build_object('status', 403)::text;
end;
$function$;

revoke all on function public.platform_account_request_guard() from public;
grant execute on function public.platform_account_request_guard() to anon, authenticated, service_role;

-- db_pre_request applies to PostgREST Data API only. Storage objects and
-- Realtime messages are gated independently by restrictive RLS policies above.
alter role authenticator set pgrst.db_pre_request = 'public.platform_account_request_guard';
notify pgrst, 'reload config';

commit;
