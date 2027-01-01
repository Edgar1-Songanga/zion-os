-- Members only see what they can actually use: active funds and enabled payment methods.
-- Managers (giving.manage) still see everything, including disabled methods being prepared.
drop policy if exists giving_funds_select on public.giving_funds;
create policy giving_funds_select on public.giving_funds for select to authenticated
  using ((is_active and private.is_org_member(organization_id)) or private.has_org_permission(organization_id, 'giving.manage'));

drop policy if exists giving_methods_select on public.giving_payment_methods;
create policy giving_methods_select on public.giving_payment_methods for select to authenticated
  using ((is_enabled and private.is_org_member(organization_id)) or private.has_org_permission(organization_id, 'giving.manage'));
