-- Authorisation gap on finance, payroll and HR tables.
--
-- These tables used a single FOR ALL policy whose USING clause was the READ permission and whose
-- WITH CHECK clause was the MANAGE permission. For DELETE only USING is evaluated, so any role that could
-- read (organization_owner, organization_admin, organization_leader hold finance.read, hr.read and
-- payroll.read) could delete accounts, journal entries, payroll runs and employees. An employee could also
-- delete their own HR record, because the HR read clause includes "the row belongs to me".
--
-- Verified on production before this migration: a read-only owner deleted a finance account, a payroll run
-- and an employee inside a rolled-back transaction.
--
-- Fix: one policy per command. Reads keep the read permission, inserts and updates require the manage
-- permission, and there is no DELETE policy. Ledger, payroll and HR records are never deleted by users:
-- accounts are deactivated, entries are reversed, employees are terminated. The API and the web client never
-- delete from these tables, and SECURITY DEFINER functions and foreign key cascades are unaffected by RLS.

do $policies$
declare
  r record;
begin
  for r in
    select * from (values
      ('finance_accounts', 'finance_account_access',
        $x$private.has_org_permission_in_hierarchy(organization_id, 'finance.read')$x$,
        $x$private.has_org_permission_in_hierarchy(organization_id, 'finance.manage')$x$),
      ('finance_journal_entries', 'finance_entry_access',
        $x$private.has_org_permission_in_hierarchy(organization_id, 'finance.read')$x$,
        $x$private.has_org_permission_in_hierarchy(organization_id, 'finance.manage')$x$),
      ('finance_journal_lines', 'finance_line_access',
        $x$exists (select 1 from public.finance_journal_entries e where e.id = finance_journal_lines.journal_entry_id and private.has_org_permission_in_hierarchy(e.organization_id, 'finance.read'))$x$,
        $x$exists (select 1 from public.finance_journal_entries e where e.id = finance_journal_lines.journal_entry_id and private.has_org_permission_in_hierarchy(e.organization_id, 'finance.manage'))$x$),
      ('hr_contracts', 'hr_contract_access',
        $x$exists (select 1 from public.hr_employees e where e.id = hr_contracts.employee_id and (private.has_org_permission_in_hierarchy(e.organization_id, 'hr.read') or e.user_id = (select auth.uid())))$x$,
        $x$exists (select 1 from public.hr_employees e where e.id = hr_contracts.employee_id and private.has_org_permission_in_hierarchy(e.organization_id, 'hr.contract.manage'))$x$),
      ('hr_employee_components', 'hr_employee_component_access',
        $x$exists (select 1 from public.hr_employees e join public.hr_payroll_components c on c.id = hr_employee_components.component_id where e.id = hr_employee_components.employee_id and e.organization_id = c.organization_id and (private.has_org_permission_in_hierarchy(e.organization_id, 'payroll.read') or e.user_id = (select auth.uid())))$x$,
        $x$exists (select 1 from public.hr_employees e join public.hr_payroll_components c on c.id = hr_employee_components.component_id where e.id = hr_employee_components.employee_id and e.organization_id = c.organization_id and private.has_org_permission_in_hierarchy(e.organization_id, 'payroll.manage'))$x$),
      ('hr_employee_documents', 'hr_employee_documents_access',
        $x$exists (select 1 from public.hr_employees e where e.id = hr_employee_documents.employee_id and (private.has_org_permission_in_hierarchy(e.organization_id, 'hr.read') or e.user_id = (select auth.uid())))$x$,
        $x$exists (select 1 from public.hr_employees e where e.id = hr_employee_documents.employee_id and private.has_org_permission_in_hierarchy(e.organization_id, 'hr.manage'))$x$),
      ('hr_employees', 'hr_employee_access',
        $x$private.has_org_permission_in_hierarchy(organization_id, 'hr.read') or user_id = (select auth.uid())$x$,
        $x$private.has_org_permission_in_hierarchy(organization_id, 'hr.manage')$x$),
      ('hr_payroll_components', 'hr_component_access',
        $x$private.has_org_permission_in_hierarchy(organization_id, 'payroll.read')$x$,
        $x$private.has_org_permission_in_hierarchy(organization_id, 'payroll.manage')$x$),
      ('payroll_item_lines', 'payroll_line_access',
        $x$exists (select 1 from public.payroll_items i join public.payroll_runs r on r.id = i.payroll_run_id where i.id = payroll_item_lines.payroll_item_id and private.has_org_permission_in_hierarchy(r.organization_id, 'payroll.read'))$x$,
        $x$exists (select 1 from public.payroll_items i join public.payroll_runs r on r.id = i.payroll_run_id where i.id = payroll_item_lines.payroll_item_id and private.has_org_permission_in_hierarchy(r.organization_id, 'payroll.manage'))$x$),
      ('payroll_items', 'payroll_item_access',
        $x$exists (select 1 from public.payroll_runs r where r.id = payroll_items.payroll_run_id and private.has_org_permission_in_hierarchy(r.organization_id, 'payroll.read'))$x$,
        $x$exists (select 1 from public.payroll_runs r where r.id = payroll_items.payroll_run_id and private.has_org_permission_in_hierarchy(r.organization_id, 'payroll.manage'))$x$),
      ('payroll_runs', 'payroll_run_access',
        $x$private.has_org_permission_in_hierarchy(organization_id, 'payroll.read')$x$,
        $x$private.has_org_permission_in_hierarchy(organization_id, 'payroll.manage') or private.has_org_permission_in_hierarchy(organization_id, 'payroll.approve')$x$),
      ('payroll_statutory_rules', 'payroll_statutory_rules_access',
        $x$private.has_org_permission_in_hierarchy(organization_id, 'payroll.read')$x$,
        $x$private.has_org_permission_in_hierarchy(organization_id, 'payroll.manage')$x$)
    ) as v(tbl, old_policy, read_expr, write_expr)
  loop
    execute format('drop policy if exists %I on public.%I', r.old_policy, r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_select', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_insert', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_update', r.tbl);
    execute format('create policy %I on public.%I for select to authenticated using (%s)', r.tbl || '_select', r.tbl, r.read_expr);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)', r.tbl || '_insert', r.tbl, r.write_expr);
    execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', r.tbl || '_update', r.tbl, r.write_expr, r.write_expr);
    execute format('revoke delete on public.%I from authenticated', r.tbl);
  end loop;
end
$policies$;

-- Least privilege: none of these are used through the API, and TRUNCATE ignores row level security.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
