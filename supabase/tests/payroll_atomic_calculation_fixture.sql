-- Minimal disposable schema for the payroll RPC regression. Never run against production.
create extension if not exists pgcrypto;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
end $$;
create schema if not exists auth;
create schema if not exists private;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create or replace function private.has_org_permission_in_hierarchy(p_organization_id uuid, p_permission text)
returns boolean language sql stable as $$
  select p_organization_id is not null and case
    when p_permission = 'payroll.manage' then coalesce(current_setting('test.payroll.manage', true), 'false') = 'true'
    when p_permission = 'payroll.approve' then coalesce(current_setting('test.payroll.approve', true), 'false') = 'true'
    when p_permission = 'payroll.read' then coalesce(current_setting('test.payroll.manage', true), 'false') = 'true' or coalesce(current_setting('test.payroll.approve', true), 'false') = 'true'
    else false
  end
$$;

create table public.payroll_runs (
  id uuid primary key,
  organization_id uuid not null,
  period_start date not null,
  period_end date not null,
  status text not null,
  currency_code text not null,
  gross_total numeric(18,2) not null default 0,
  deduction_total numeric(18,2) not null default 0,
  employer_contribution_total numeric(18,2) not null default 0,
  net_total numeric(18,2) not null default 0,
  approved_by uuid,
  approved_at timestamptz
);
create table public.hr_employees (
  id uuid primary key,
  organization_id uuid not null,
  employee_number text not null,
  employment_status text not null,
  currency_code text not null
);
create table public.hr_contracts (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.hr_employees(id),
  status text not null,
  start_date date not null,
  end_date date,
  currency_code text not null,
  base_salary numeric(18,2) not null
);
create table public.hr_payroll_components (
  id uuid primary key,
  organization_id uuid not null,
  is_active boolean not null,
  component_type text not null,
  calculation_type text not null,
  rate numeric(18,4)
);
create table public.payroll_items (
  id uuid primary key default gen_random_uuid(),
  payroll_run_id uuid not null references public.payroll_runs(id),
  employee_id uuid not null references public.hr_employees(id),
  gross_amount numeric(18,2) not null,
  deduction_amount numeric(18,2) not null,
  employer_contribution_amount numeric(18,2) not null,
  net_amount numeric(18,2) not null,
  currency_code text not null,
  calculation_snapshot jsonb not null default '{}'::jsonb
);
create table public.payroll_item_lines (
  id uuid primary key default gen_random_uuid(),
  payroll_item_id uuid not null references public.payroll_items(id),
  component_id uuid,
  line_type text not null,
  description text not null,
  amount numeric(18,2) not null,
  rate numeric(18,4)
);
grant usage on schema public, auth, private to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function auth.uid() to authenticated;
grant execute on function private.has_org_permission_in_hierarchy(uuid, text) to authenticated;

alter table public.payroll_runs enable row level security;
alter table public.payroll_items enable row level security;
alter table public.payroll_item_lines enable row level security;
create policy payroll_runs_insert_test on public.payroll_runs
  for insert to authenticated with check (
    private.has_org_permission_in_hierarchy(organization_id,'payroll.manage')
    or private.has_org_permission_in_hierarchy(organization_id,'payroll.approve')
  );
create policy payroll_runs_select_test on public.payroll_runs
  for select to authenticated using (
    private.has_org_permission_in_hierarchy(organization_id,'payroll.manage')
    or private.has_org_permission_in_hierarchy(organization_id,'payroll.approve')
  );
create policy payroll_runs_update_test on public.payroll_runs
  for update to authenticated using (
    private.has_org_permission_in_hierarchy(organization_id,'payroll.manage')
    or private.has_org_permission_in_hierarchy(organization_id,'payroll.approve')
  ) with check (
    private.has_org_permission_in_hierarchy(organization_id,'payroll.manage')
    or private.has_org_permission_in_hierarchy(organization_id,'payroll.approve')
  );
create policy payroll_items_select_test on public.payroll_items
  for select to authenticated using (
    exists (select 1 from public.payroll_runs r where r.id=payroll_run_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  );
create policy payroll_items_insert_test on public.payroll_items
  for insert to authenticated with check (
    exists (select 1 from public.payroll_runs r where r.id=payroll_run_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  );
create policy payroll_items_update_test on public.payroll_items
  for update to authenticated using (
    exists (select 1 from public.payroll_runs r where r.id=payroll_run_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  ) with check (
    exists (select 1 from public.payroll_runs r where r.id=payroll_run_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  );
create policy payroll_item_lines_select_test on public.payroll_item_lines
  for select to authenticated using (
    exists (select 1 from public.payroll_items i join public.payroll_runs r on r.id=i.payroll_run_id where i.id=payroll_item_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  );
create policy payroll_item_lines_insert_test on public.payroll_item_lines
  for insert to authenticated with check (
    exists (select 1 from public.payroll_items i join public.payroll_runs r on r.id=i.payroll_run_id where i.id=payroll_item_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  );
create policy payroll_item_lines_update_test on public.payroll_item_lines
  for update to authenticated using (
    exists (select 1 from public.payroll_items i join public.payroll_runs r on r.id=i.payroll_run_id where i.id=payroll_item_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  ) with check (
    exists (select 1 from public.payroll_items i join public.payroll_runs r on r.id=i.payroll_run_id where i.id=payroll_item_id and private.has_org_permission_in_hierarchy(r.organization_id,'payroll.manage'))
  );
