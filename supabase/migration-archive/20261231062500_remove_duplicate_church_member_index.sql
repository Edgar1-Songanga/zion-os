begin;

-- Keep the index referenced by the composite foreign keys. The second index
-- has the identical unique key but is not owned by a constraint.
drop index if exists public.church_member_records_id_organization_uq;

commit;
