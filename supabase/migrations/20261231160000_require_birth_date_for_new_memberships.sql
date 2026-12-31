-- Enforce date of birth for every new church membership at the database boundary.
-- Historical transfers are the only exception: an accepted transfer may carry
-- forward a legacy source record whose birth_date is still unknown.
begin;

create or replace function public.guard_zion_member_identity_candidate_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  normalized_first text := lower(trim(coalesce(new.first_name, '')));
  normalized_last text := lower(trim(coalesce(new.last_name, '')));
  is_accepted_legacy_transfer boolean := false;
begin
  if new.birth_date is null then
    select exists (
      select 1
        from public.church_member_transfers t
        join public.church_member_records source
          on source.id = t.member_record_id
         and source.organization_id = t.origin_organization_id
       where t.status = 'ACCEPTED'
         and t.destination_organization_id = new.organization_id
         and source.person_identity_id = new.person_identity_id
         and source.birth_date is null
    ) into is_accepted_legacy_transfer;

    if not is_accepted_legacy_transfer then
      raise exception 'Date of birth is required for new church membership records.'
        using errcode = '23514',
              detail = 'ZION_MEMBER_BIRTH_DATE_REQUIRED';
    end if;

    -- Legacy transfer: preserve the existing identity and unknown DOB.
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    new.organization_id::text || chr(31) ||
    normalized_first || chr(31) || normalized_last || chr(31) ||
    new.birth_date::text,
    0
  ));

  if exists (
    select 1
      from public.church_member_records m
     where m.organization_id = new.organization_id
       and m.birth_date = new.birth_date
       and lower(trim(m.first_name)) = normalized_first
       and lower(trim(m.last_name)) = normalized_last
       and (new.gender is null or m.gender is null or m.gender = new.gender)
  ) then
    raise exception 'Possible existing member records were found. Review identity candidates before creating another record.'
      using errcode = '23505',
            detail = 'ZION_IDENTITY_CANDIDATE_REVIEW_REQUIRED';
  end if;

  return new;
end;
$function$;

revoke all on function public.guard_zion_member_identity_candidate_insert() from public, anon, authenticated;

comment on function public.guard_zion_member_identity_candidate_insert() is
  'Requires date of birth for new memberships at database level; permits missing DOB only when an accepted transfer carries forward a legacy source identity. Also serializes same-church duplicate checks.';

commit;
