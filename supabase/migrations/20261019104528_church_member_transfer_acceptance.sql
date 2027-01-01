-- Accepting a member transfer must have a consequence for the member record.
--
-- Until now an ACCEPTED transfer only stored the decision: the member stayed ACTIVE in the origin
-- organisation, so the "transferred members" figure in the secretariat could never be above zero.
--
-- Rule: when the destination organisation accepts, the member record of the origin organisation becomes
-- TRANSFERRED, in the same transaction as the decision. Only ACTIVE members change; a deceased, dismissed or
-- inactive record is left as it is. The existing status trigger records the change in the status history and
-- the audit trigger records it in audit_logs.
--
-- Deliberately not done: copying the member's personal data into the destination organisation. That is a
-- privacy decision which belongs to the destination's own registration process.

create or replace function public.apply_church_member_transfer_acceptance()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  update public.church_member_records
     set membership_status = 'TRANSFERRED',
         updated_by = new.decided_by
   where id = new.member_record_id
     and organization_id = new.origin_organization_id
     and membership_status = 'ACTIVE';
  return new;
end;
$function$;

drop trigger if exists church_member_transfer_apply on public.church_member_transfers;
create trigger church_member_transfer_apply
after update of status on public.church_member_transfers
for each row
when (new.status = 'ACCEPTED' and old.status is distinct from new.status)
execute function public.apply_church_member_transfer_acceptance();

revoke all on function public.apply_church_member_transfer_acceptance() from public, anon, authenticated;
