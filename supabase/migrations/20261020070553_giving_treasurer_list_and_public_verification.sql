-- 1) Treasurer list: payments with the donor name, fund and method, so a payment can be matched to a bank
--    statement. Profiles are not readable across members, so this is a definer function that checks
--    giving.read or giving.manage for the organisation.
create or replace function public.list_giving_payments(
  p_organization_id uuid, p_status text default null, p_limit integer default 100
) returns table (
  id uuid, reference text, status text, amount numeric, currency_code text, created_at timestamptz,
  expires_at timestamptz, confirmed_at timestamptz, proof_path text, note text, failure_reason text,
  donor_user_id uuid, donor_name text, fund_name text, method_label text, receipt_number text
)
language plpgsql stable security definer set search_path = pg_catalog, public, private as $$
begin
  if auth.uid() is null then raise exception using errcode = '42501', message = 'authentication_required'; end if;
  if not (private.has_org_permission(p_organization_id, 'giving.read') or private.has_org_permission(p_organization_id, 'giving.manage')) then
    raise exception using errcode = '42501', message = 'giving_read_permission_required';
  end if;
  if p_status is not null and p_status not in ('PENDING', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'FAILED', 'CANCELLED', 'EXPIRED') then
    raise exception using errcode = '22023', message = 'invalid_status';
  end if;
  return query
  select p.id, p.reference, p.status, p.amount, p.currency_code, p.created_at, p.expires_at, p.confirmed_at,
         p.proof_path, p.note, p.failure_reason, p.donor_user_id,
         coalesce(nullif(btrim(coalesce(pr.first_name, '') || ' ' || coalesce(pr.last_name, '')), ''), pr.display_name, 'Membro'),
         f.name, m.label, r.receipt_number
  from public.giving_payments p
  join public.giving_funds f on f.id = p.fund_id
  join public.giving_payment_methods m on m.id = p.method_id
  left join public.profiles pr on pr.id = p.donor_user_id
  left join public.giving_receipts r on r.payment_id = p.id
  where p.organization_id = p_organization_id and (p_status is null or p.status = p_status)
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
end $$;
revoke all on function public.list_giving_payments(uuid, text, integer) from public, anon;
grant execute on function public.list_giving_payments(uuid, text, integer) to authenticated;

-- 2) Public receipt verification (QR code on the PDF). Returns no personal data: no donor, no fund, no
--    reference. The 16 character code is not guessable, and the API rate limits the endpoint.
revoke all on function public.verify_giving_receipt(text) from public;
grant execute on function public.verify_giving_receipt(text) to anon, authenticated, service_role;
