-- Giving (tithes and offerings): funds, payment methods, payments, immutable receipts.
--
-- Money flow: the member creates a payment for a fund and a method. For a bank transfer the member sees the
-- church IBAN and a unique reference, transfers, and attaches a proof. A treasurer (giving.manage) who is not
-- the donor confirms it. Confirmation, the ledger entry (debit asset account, credit revenue account) and the
-- numbered receipt are written in one transaction. Receipts are immutable and carry a verification code and a
-- SHA-256 hash.
--
-- Gateways (Multicaixa Express through the EMIS GPO or a certified provider, mobile money) are modelled as
-- payment methods but cannot be enabled until an adapter exists: no method may be enabled that cannot work.
-- Secrets never live in these tables.

-- ------------------------------------------------------------------ permissions
insert into public.permissions (key, name, description) values
  ('giving.read',   'Read giving payments and receipts', 'See every giving payment and receipt of the organisation'),
  ('giving.manage', 'Manage giving', 'Configure funds and payment methods, confirm or reject giving payments')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p
  on (r.key = 'finance_manager' and p.key in ('giving.read', 'giving.manage'))
  or (r.key = 'organization_owner' and p.key = 'giving.read')
on conflict do nothing;

create unique index if not exists finance_accounts_id_org_unique on public.finance_accounts (id, organization_id);

-- ------------------------------------------------------------------ funds
create table public.giving_funds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  code text not null check (code ~ '^[A-Z0-9_]{2,32}$'),
  name text not null check (length(btrim(name)) between 2 and 120),
  kind text not null check (kind in ('TITHE', 'OFFERING', 'MISSIONS', 'BUILDING', 'OTHER')),
  revenue_account_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code),
  unique (id, organization_id),
  constraint giving_funds_revenue_account_fk foreign key (revenue_account_id, organization_id)
    references public.finance_accounts (id, organization_id) on delete restrict
);

-- ------------------------------------------------------------------ payment methods
create table public.giving_payment_methods (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  provider text not null check (provider in ('BANK_TRANSFER', 'MULTICAIXA_EXPRESS', 'MULTICAIXA_REFERENCE', 'UNITEL_MONEY', 'AFRIMONEY', 'E_KWANZA', 'OTHER')),
  label text not null check (length(btrim(label)) between 2 and 80),
  is_enabled boolean not null default false,
  currency_code text not null default 'AOA' check (currency_code ~ '^[A-Z]{3}$'),
  public_details jsonb not null default '{}'::jsonb,
  asset_account_id uuid,
  min_amount numeric(18,2) not null default 100 check (min_amount > 0),
  max_amount numeric(18,2) not null default 100000000 check (max_amount >= min_amount),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider),
  unique (id, organization_id),
  constraint giving_methods_asset_account_fk foreign key (asset_account_id, organization_id)
    references public.finance_accounts (id, organization_id) on delete restrict,
  constraint giving_methods_details_object check (jsonb_typeof(public_details) = 'object'),
  constraint giving_methods_no_secrets check (not (public_details ?| array['secret', 'client_secret', 'password', 'token', 'api_key', 'private_key'])),
  constraint giving_methods_iban_format check ((public_details ->> 'iban') is null or (public_details ->> 'iban') ~ '^AO[0-9]{23}$'),
  constraint giving_methods_enabled_requires_adapter check (not is_enabled or provider = 'BANK_TRANSFER'),
  constraint giving_methods_bank_needs_details check (
    not is_enabled or provider <> 'BANK_TRANSFER'
    or ((public_details ->> 'iban') is not null and length(btrim(coalesce(public_details ->> 'account_holder', ''))) >= 2 and length(btrim(coalesce(public_details ->> 'bank_name', ''))) >= 2)
  )
);

-- ------------------------------------------------------------------ payments
create table public.giving_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  donor_user_id uuid not null references auth.users(id) on delete restrict,
  fund_id uuid not null,
  method_id uuid not null,
  amount numeric(18,2) not null check (amount > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'PENDING' check (status in ('PENDING', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'FAILED', 'CANCELLED', 'EXPIRED')),
  reference text not null unique,
  idempotency_key text check (idempotency_key is null or length(idempotency_key) between 8 and 120),
  provider_reference text,
  proof_path text,
  note text check (note is null or length(note) <= 500),
  failure_reason text check (failure_reason is null or length(failure_reason) <= 500),
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id) on delete set null,
  journal_entry_id uuid references public.finance_journal_entries(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint giving_payments_fund_fk foreign key (fund_id, organization_id) references public.giving_funds (id, organization_id) on delete restrict,
  constraint giving_payments_method_fk foreign key (method_id, organization_id) references public.giving_payment_methods (id, organization_id) on delete restrict,
  constraint giving_payments_confirmed_consistency check ((status = 'CONFIRMED') = (confirmed_at is not null))
);
create unique index giving_payments_idempotency_uidx on public.giving_payments (donor_user_id, idempotency_key) where idempotency_key is not null;
create index giving_payments_org_status_idx on public.giving_payments (organization_id, status, created_at desc);
create index giving_payments_donor_idx on public.giving_payments (donor_user_id, created_at desc);

-- ------------------------------------------------------------------ receipts (immutable)
create table public.giving_receipts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  payment_id uuid not null unique references public.giving_payments(id) on delete restrict,
  donor_user_id uuid not null references auth.users(id) on delete restrict,
  receipt_year integer not null,
  receipt_seq integer not null check (receipt_seq > 0),
  receipt_number text not null,
  issued_at timestamptz not null default now(),
  issuer_name text not null,
  donor_name text not null,
  fund_name text not null,
  method_label text not null,
  payment_reference text not null,
  amount numeric(18,2) not null check (amount > 0),
  currency_code text not null,
  content_hash text not null,
  verification_code text not null unique,
  unique (organization_id, receipt_year, receipt_seq),
  unique (organization_id, receipt_number)
);
create index giving_receipts_donor_idx on public.giving_receipts (donor_user_id, issued_at desc);

create table public.giving_receipt_counters (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  receipt_year integer not null,
  last_seq integer not null default 0,
  primary key (organization_id, receipt_year)
);

create function public.giving_receipts_are_immutable() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
begin
  raise exception 'giving_receipts_are_immutable' using errcode = '42501';
end $$;
create trigger giving_receipts_immutable before update or delete on public.giving_receipts
  for each row execute function public.giving_receipts_are_immutable();
revoke all on function public.giving_receipts_are_immutable() from public, anon, authenticated;

-- ------------------------------------------------------------------ row level security
alter table public.giving_funds enable row level security;
alter table public.giving_payment_methods enable row level security;
alter table public.giving_payments enable row level security;
alter table public.giving_receipts enable row level security;
alter table public.giving_receipt_counters enable row level security;

revoke all on public.giving_funds, public.giving_payment_methods, public.giving_payments, public.giving_receipts, public.giving_receipt_counters from anon, authenticated;
grant select on public.giving_funds, public.giving_payment_methods, public.giving_payments, public.giving_receipts to authenticated;
grant insert, update on public.giving_funds, public.giving_payment_methods to authenticated;

create policy giving_funds_select on public.giving_funds for select to authenticated
  using (private.is_org_member(organization_id) or private.has_org_permission(organization_id, 'giving.manage'));
create policy giving_funds_insert on public.giving_funds for insert to authenticated
  with check (private.has_org_permission(organization_id, 'giving.manage'));
create policy giving_funds_update on public.giving_funds for update to authenticated
  using (private.has_org_permission(organization_id, 'giving.manage'))
  with check (private.has_org_permission(organization_id, 'giving.manage'));

create policy giving_methods_select on public.giving_payment_methods for select to authenticated
  using (private.is_org_member(organization_id) or private.has_org_permission(organization_id, 'giving.manage'));
create policy giving_methods_insert on public.giving_payment_methods for insert to authenticated
  with check (private.has_org_permission(organization_id, 'giving.manage'));
create policy giving_methods_update on public.giving_payment_methods for update to authenticated
  using (private.has_org_permission(organization_id, 'giving.manage'))
  with check (private.has_org_permission(organization_id, 'giving.manage'));

create policy giving_payments_select on public.giving_payments for select to authenticated
  using (donor_user_id = (select auth.uid())
    or private.has_org_permission(organization_id, 'giving.read')
    or private.has_org_permission(organization_id, 'giving.manage'));

create policy giving_receipts_select on public.giving_receipts for select to authenticated
  using (donor_user_id = (select auth.uid())
    or private.has_org_permission(organization_id, 'giving.read')
    or private.has_org_permission(organization_id, 'giving.manage'));

-- ------------------------------------------------------------------ helpers
create function private.giving_new_reference() returns text
language plpgsql volatile set search_path = pg_catalog, public as $$
declare ref text; attempt integer := 0;
begin
  loop
    ref := 'ZN' || to_char(now(), 'YY') || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.giving_payments where reference = ref);
    attempt := attempt + 1;
    if attempt > 10 then raise exception 'giving_reference_generation_failed'; end if;
  end loop;
  return ref;
end $$;

create function private.giving_payment_json(p_payment_id uuid) returns jsonb
language sql stable set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'id', p.id, 'organization_id', p.organization_id, 'reference', p.reference, 'status', p.status,
    'amount', p.amount, 'currency_code', p.currency_code, 'fund_id', p.fund_id, 'method_id', p.method_id,
    'expires_at', p.expires_at, 'confirmed_at', p.confirmed_at, 'proof_path', p.proof_path,
    'instructions', jsonb_build_object('provider', m.provider, 'label', m.label, 'details', m.public_details),
    'receipt_id', (select r.id from public.giving_receipts r where r.payment_id = p.id),
    'receipt_number', (select r.receipt_number from public.giving_receipts r where r.payment_id = p.id)
  )
  from public.giving_payments p join public.giving_payment_methods m on m.id = p.method_id
  where p.id = p_payment_id;
$$;

-- ------------------------------------------------------------------ member actions
create function public.create_giving_payment(
  p_organization_id uuid, p_fund_id uuid, p_method_id uuid, p_amount numeric,
  p_note text default null, p_idempotency_key text default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare
  actor uuid := auth.uid();
  v_fund public.giving_funds%rowtype;
  v_method public.giving_payment_methods%rowtype;
  v_existing public.giving_payments%rowtype;
  v_id uuid;
begin
  if actor is null then raise exception using errcode = '42501', message = 'authentication_required'; end if;
  if p_organization_id is null or not private.is_org_member(p_organization_id) then
    raise exception using errcode = '42501', message = 'organization_membership_required';
  end if;

  if p_idempotency_key is not null then
    select * into v_existing from public.giving_payments where donor_user_id = actor and idempotency_key = p_idempotency_key;
    if found then
      if v_existing.fund_id <> p_fund_id or v_existing.method_id <> p_method_id or v_existing.amount <> p_amount then
        raise exception using errcode = '22023', message = 'idempotency_key_reused_with_different_request';
      end if;
      return private.giving_payment_json(v_existing.id);
    end if;
  end if;

  select * into v_fund from public.giving_funds where id = p_fund_id and organization_id = p_organization_id and is_active;
  if not found then raise exception using errcode = '22023', message = 'giving_fund_not_available'; end if;
  select * into v_method from public.giving_payment_methods where id = p_method_id and organization_id = p_organization_id and is_enabled;
  if not found then raise exception using errcode = '22023', message = 'payment_method_not_available'; end if;

  if p_amount is null or p_amount <> round(p_amount, 2) or p_amount < v_method.min_amount or p_amount > v_method.max_amount then
    raise exception using errcode = '22023', message = 'invalid_amount';
  end if;
  if p_note is not null and length(p_note) > 500 then
    raise exception using errcode = '22023', message = 'note_too_long';
  end if;

  insert into public.giving_payments (organization_id, donor_user_id, fund_id, method_id, amount, currency_code, reference, idempotency_key, note, expires_at)
  values (p_organization_id, actor, v_fund.id, v_method.id, p_amount, v_method.currency_code, private.giving_new_reference(), p_idempotency_key, nullif(btrim(p_note), ''), now() + interval '7 days')
  returning id into v_id;

  insert into public.audit_logs (organization_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (p_organization_id, actor, 'giving.payment.created', 'giving_payment', v_id,
          jsonb_build_object('fund', v_fund.code, 'provider', v_method.provider, 'currency_code', v_method.currency_code));
  return private.giving_payment_json(v_id);
end $$;

create function public.submit_giving_proof(p_payment_id uuid, p_proof_path text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare actor uuid := auth.uid(); v public.giving_payments%rowtype;
begin
  if actor is null then raise exception using errcode = '42501', message = 'authentication_required'; end if;
  select * into v from public.giving_payments where id = p_payment_id and donor_user_id = actor for update;
  if not found then raise exception using errcode = '42501', message = 'payment_not_found'; end if;
  if v.status <> 'PENDING' then raise exception using errcode = '22023', message = 'payment_not_awaiting_proof'; end if;
  if v.expires_at < now() then raise exception using errcode = '22023', message = 'payment_expired'; end if;
  if p_proof_path is null
     or p_proof_path !~ ('^' || v.organization_id::text || '/' || actor::text || '/' || v.id::text || '\.(jpg|jpeg|png|pdf)$') then
    raise exception using errcode = '22023', message = 'invalid_proof_path';
  end if;
  update public.giving_payments set proof_path = p_proof_path, status = 'AWAITING_CONFIRMATION', updated_at = now() where id = v.id;
  insert into public.audit_logs (organization_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (v.organization_id, actor, 'giving.payment.proof_submitted', 'giving_payment', v.id, '{}'::jsonb);
  return private.giving_payment_json(v.id);
end $$;

create function public.cancel_giving_payment(p_payment_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare actor uuid := auth.uid(); v public.giving_payments%rowtype;
begin
  if actor is null then raise exception using errcode = '42501', message = 'authentication_required'; end if;
  select * into v from public.giving_payments where id = p_payment_id and donor_user_id = actor for update;
  if not found then raise exception using errcode = '42501', message = 'payment_not_found'; end if;
  if v.status <> 'PENDING' then raise exception using errcode = '22023', message = 'payment_not_cancellable'; end if;
  update public.giving_payments set status = 'CANCELLED', updated_at = now() where id = v.id;
  insert into public.audit_logs (organization_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (v.organization_id, actor, 'giving.payment.cancelled', 'giving_payment', v.id, '{}'::jsonb);
  return private.giving_payment_json(v.id);
end $$;

-- ------------------------------------------------------------------ confirmation core
create function private.giving_confirm_core(p_payment_id uuid, p_actor uuid, p_provider_reference text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare
  v public.giving_payments%rowtype;
  v_fund public.giving_funds%rowtype;
  v_method public.giving_payment_methods%rowtype;
  v_org_name text;
  v_donor text;
  v_entry uuid;
  v_seq integer;
  v_year integer := extract(year from now())::integer;
  v_number text;
  v_code text;
  v_issued timestamptz := now();
  v_hash text;
  v_receipt_id uuid;
  v_asset_cur text; v_rev_cur text;
begin
  select * into v from public.giving_payments where id = p_payment_id for update;
  if not found then raise exception using errcode = '22023', message = 'payment_not_found'; end if;
  if v.status = 'CONFIRMED' then
    return private.giving_payment_json(v.id) || jsonb_build_object('already_confirmed', true);
  end if;
  if v.status not in ('PENDING', 'AWAITING_CONFIRMATION') then
    raise exception using errcode = '22023', message = 'payment_not_confirmable';
  end if;

  select * into v_fund from public.giving_funds where id = v.fund_id;
  select * into v_method from public.giving_payment_methods where id = v.method_id;

  if v_fund.revenue_account_id is not null and v_method.asset_account_id is not null then
    select currency_code into v_rev_cur from public.finance_accounts where id = v_fund.revenue_account_id and organization_id = v.organization_id and is_active;
    select currency_code into v_asset_cur from public.finance_accounts where id = v_method.asset_account_id and organization_id = v.organization_id and is_active;
    if v_rev_cur is null or v_asset_cur is null then
      raise exception using errcode = '22023', message = 'giving_ledger_account_missing_or_inactive';
    end if;
    if v_rev_cur <> v.currency_code or v_asset_cur <> v.currency_code then
      raise exception using errcode = '22023', message = 'giving_ledger_currency_mismatch';
    end if;
    insert into public.finance_journal_entries (organization_id, entry_date, description, source_type, status, created_by)
    values (v.organization_id, current_date, left('Contribuição ' || v_fund.name || ' ' || v.reference, 500), 'GIVING', 'DRAFT', p_actor)
    returning id into v_entry;
    insert into public.finance_journal_lines (journal_entry_id, account_id, debit, credit, description)
    values (v_entry, v_method.asset_account_id, v.amount, 0, 'Recebimento ' || v.reference),
           (v_entry, v_fund.revenue_account_id, 0, v.amount, v_fund.name);
    update public.finance_journal_entries set status = 'POSTED' where id = v_entry;
  end if;

  update public.giving_payments
     set status = 'CONFIRMED', confirmed_at = now(), confirmed_by = p_actor,
         provider_reference = coalesce(p_provider_reference, provider_reference),
         journal_entry_id = v_entry, updated_at = now()
   where id = v.id;

  select name into v_org_name from public.organizations where id = v.organization_id;
  select coalesce(nullif(btrim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')), ''), display_name, 'Membro')
    into v_donor from public.profiles where id = v.donor_user_id;

  insert into public.giving_receipt_counters as c (organization_id, receipt_year, last_seq)
  values (v.organization_id, v_year, 1)
  on conflict (organization_id, receipt_year) do update set last_seq = c.last_seq + 1
  returning last_seq into v_seq;

  v_number := 'R' || v_year::text || '-' || lpad(v_seq::text, 6, '0');
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
  v_hash := encode(sha256(convert_to(
    v_number || '|' || v.organization_id::text || '|' || v.id::text || '|' || v.amount::text || '|' || v.currency_code || '|' ||
    to_char(v_issued at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' || v.donor_user_id::text || '|' || v.reference, 'UTF8')), 'hex');

  insert into public.giving_receipts (organization_id, payment_id, donor_user_id, receipt_year, receipt_seq, receipt_number, issued_at,
    issuer_name, donor_name, fund_name, method_label, payment_reference, amount, currency_code, content_hash, verification_code)
  values (v.organization_id, v.id, v.donor_user_id, v_year, v_seq, v_number, v_issued,
    v_org_name, v_donor, v_fund.name, v_method.label, v.reference, v.amount, v.currency_code, v_hash, v_code)
  returning id into v_receipt_id;

  insert into public.audit_logs (organization_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (v.organization_id, p_actor, 'giving.payment.confirmed', 'giving_payment', v.id,
          jsonb_build_object('receipt_number', v_number, 'journal_posted', v_entry is not null, 'via', case when p_actor is null then 'provider' else 'treasurer' end));
  return private.giving_payment_json(v.id);
end $$;

create function public.confirm_giving_payment(p_payment_id uuid, p_provider_reference text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare actor uuid := auth.uid(); v public.giving_payments%rowtype;
begin
  if actor is null then raise exception using errcode = '42501', message = 'authentication_required'; end if;
  select * into v from public.giving_payments where id = p_payment_id;
  if not found or not private.has_org_permission(v.organization_id, 'giving.manage') then
    raise exception using errcode = '42501', message = 'giving_manage_permission_required';
  end if;
  if v.donor_user_id = actor then
    raise exception using errcode = '42501', message = 'cannot_confirm_own_payment';
  end if;
  return private.giving_confirm_core(p_payment_id, actor, p_provider_reference);
end $$;

create function public.reject_giving_payment(p_payment_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare actor uuid := auth.uid(); v public.giving_payments%rowtype;
begin
  if actor is null then raise exception using errcode = '42501', message = 'authentication_required'; end if;
  select * into v from public.giving_payments where id = p_payment_id for update;
  if not found or not private.has_org_permission(v.organization_id, 'giving.manage') then
    raise exception using errcode = '42501', message = 'giving_manage_permission_required';
  end if;
  if v.donor_user_id = actor then raise exception using errcode = '42501', message = 'cannot_reject_own_payment'; end if;
  if v.status not in ('PENDING', 'AWAITING_CONFIRMATION') then raise exception using errcode = '22023', message = 'payment_not_rejectable'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 or length(p_reason) > 500 then
    raise exception using errcode = '22023', message = 'rejection_reason_required';
  end if;
  update public.giving_payments set status = 'FAILED', failure_reason = btrim(p_reason), updated_at = now() where id = v.id;
  insert into public.audit_logs (organization_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (v.organization_id, actor, 'giving.payment.rejected', 'giving_payment', v.id, '{}'::jsonb);
  return private.giving_payment_json(v.id);
end $$;

-- ------------------------------------------------------------------ service role only (gateways, jobs, public verification)
create function public.confirm_giving_payment_from_provider(p_payment_id uuid, p_provider_reference text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private as $$
begin
  if p_provider_reference is null or length(btrim(p_provider_reference)) < 3 then
    raise exception using errcode = '22023', message = 'provider_reference_required';
  end if;
  return private.giving_confirm_core(p_payment_id, null, btrim(p_provider_reference));
end $$;

create function public.expire_giving_payments() returns integer
language plpgsql security definer set search_path = pg_catalog, public as $$
declare n integer;
begin
  update public.giving_payments set status = 'EXPIRED', updated_at = now()
   where status in ('PENDING', 'AWAITING_CONFIRMATION') and expires_at < now();
  get diagnostics n = row_count;
  return n;
end $$;

create function public.verify_giving_receipt(p_code text) returns jsonb
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((
    select jsonb_build_object('valid', true, 'receipt_number', r.receipt_number, 'issued_at', r.issued_at,
      'issuer_name', r.issuer_name, 'amount', r.amount, 'currency_code', r.currency_code, 'content_hash', r.content_hash)
    from public.giving_receipts r where r.verification_code = upper(btrim(p_code))
  ), jsonb_build_object('valid', false));
$$;

-- ------------------------------------------------------------------ privileges
revoke all on function private.giving_new_reference() from public, anon, authenticated;
revoke all on function private.giving_payment_json(uuid) from public, anon, authenticated;
revoke all on function private.giving_confirm_core(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.create_giving_payment(uuid, uuid, uuid, numeric, text, text) from public, anon;
revoke all on function public.submit_giving_proof(uuid, text) from public, anon;
revoke all on function public.cancel_giving_payment(uuid) from public, anon;
revoke all on function public.confirm_giving_payment(uuid, text) from public, anon;
revoke all on function public.reject_giving_payment(uuid, text) from public, anon;
revoke all on function public.confirm_giving_payment_from_provider(uuid, text) from public, anon, authenticated;
revoke all on function public.expire_giving_payments() from public, anon, authenticated;
revoke all on function public.verify_giving_receipt(text) from public, anon, authenticated;
grant execute on function public.create_giving_payment(uuid, uuid, uuid, numeric, text, text) to authenticated;
grant execute on function public.submit_giving_proof(uuid, text) to authenticated;
grant execute on function public.cancel_giving_payment(uuid) to authenticated;
grant execute on function public.confirm_giving_payment(uuid, text) to authenticated;
grant execute on function public.reject_giving_payment(uuid, text) to authenticated;
grant execute on function public.confirm_giving_payment_from_provider(uuid, text) to service_role;
grant execute on function public.expire_giving_payments() to service_role;
grant execute on function public.verify_giving_receipt(text) to service_role;

-- ------------------------------------------------------------------ private bucket for transfer proofs
-- Path convention: <organization_id>/<donor_user_id>/<payment_id>.<jpg|jpeg|png|pdf>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('giving-proofs', 'giving-proofs', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy giving_proofs_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'giving-proofs'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       then (storage.foldername(name))[2] = (select auth.uid())::text
            and private.is_org_member(((storage.foldername(name))[1])::uuid)
       else false end
);

create policy giving_proofs_select on storage.objects for select to authenticated
using (
  bucket_id = 'giving-proofs'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       then (storage.foldername(name))[2] = (select auth.uid())::text
            or private.has_org_permission(((storage.foldername(name))[1])::uuid, 'giving.manage')
            or private.has_org_permission(((storage.foldername(name))[1])::uuid, 'giving.read')
       else false end
);
