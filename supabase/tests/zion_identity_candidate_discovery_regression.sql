begin;

do $$
declare
  actor_authorized uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  actor_limited uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  source_org uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  candidate_org uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  restricted_org uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  destination_org uuid := 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  history_org uuid := 'abababab-abab-4bab-8bab-abababababab';
  active_candidate uuid;
  deceased_candidate uuid;
  same_church_candidate uuid;
  destination_member uuid;
  legacy_source_member uuid;
  legacy_destination_member uuid;
  legacy_identity uuid;
  legacy_transfer_id uuid;
  transfer_id uuid;
  active_identity uuid;
  deceased_identity uuid;
  visible_count integer;
  audit_count integer;
begin
  insert into auth.users(id) values (actor_authorized), (actor_limited);
  insert into public.organizations(id, name) values
    (source_org, 'Source Church'),
    (candidate_org, 'Authorized Candidate Church'),
    (restricted_org, 'Restricted Candidate Church'),
    (destination_org, 'Destination Church'),
    (history_org, 'Historical Membership Church');

  insert into public.zion_test_org_permissions(actor_id, organization_id, permission_key) values
    (actor_authorized, source_org, 'church.members.manage'),
    (actor_authorized, candidate_org, 'church.members.manage'),
    (actor_authorized, history_org, 'church.members.manage'),
    (actor_limited, source_org, 'church.members.manage');

  insert into public.church_member_records(
    organization_id, first_name, last_name, birth_date, gender, membership_status
  ) values (
    candidate_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE', 'ACTIVE'
  ) returning id, person_identity_id into active_candidate, active_identity;

  insert into public.church_member_records(
    organization_id, first_name, last_name, birth_date, gender, membership_status
  ) values (
    history_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE', 'DECEASED'
  ) returning id, person_identity_id into deceased_candidate, deceased_identity;

  insert into public.church_member_records(
    organization_id, first_name, last_name, birth_date, gender, membership_status
  ) values (
    restricted_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE', 'ACTIVE'
  );

  insert into public.church_member_records(
    organization_id, first_name, last_name, birth_date, gender, membership_status
  ) values (
    source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE', 'ACTIVE'
  ) returning id into same_church_candidate;

  if active_identity = deceased_identity then
    raise exception 'Fixture unexpectedly reused a global identity before human review';
  end if;

  -- An official identifier can be globally unique only after server-side verification.
  begin
    insert into public.zion_person_identities(legal_identifier_hmac)
    values (repeat('a', 64));
    raise exception 'Unverified official identifier HMAC was accepted';
  exception when check_violation then
    null;
  end;

  update public.zion_person_identities
     set legal_identifier_hmac = repeat('b', 64),
         legal_identifier_verified_at = now()
   where id = active_identity;

  begin
    insert into public.zion_person_identities(
      legal_identifier_hmac, legal_identifier_verified_at
    ) values (repeat('b', 64), now());
    raise exception 'Duplicate verified official identifier HMAC was accepted';
  exception when unique_violation then
    null;
  end;

  perform set_config('request.jwt.claim.sub', actor_authorized::text, true);
  select count(*) into visible_count
    from public.find_zion_member_identity_candidates(
      source_org, ' Ana ', ' Silva ', date '1990-05-12', 'FEMALE'
    );

  if visible_count <> 3 then
    raise exception 'Expected same-church and cross-church candidates within authorized jurisdictions; got %', visible_count;
  end if;

  if not exists (
    select 1 from public.find_zion_member_identity_candidates(
      source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE'
    ) c where c.candidate_member_record_id = same_church_candidate
  ) then
    raise exception 'Same-church duplicate candidate was not returned for review';
  end if;

  if not exists (
    select 1 from public.find_zion_member_identity_candidates(
      source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE'
    ) c where c.candidate_member_record_id = deceased_candidate
      and c.membership_status = 'DECEASED'
  ) then
    raise exception 'Deceased member history was not preserved in candidate results';
  end if;

  if exists (
    select 1 from public.find_zion_member_identity_candidates(
      source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE'
    ) c where c.candidate_organization_id = restricted_org
  ) then
    raise exception 'Candidate search exposed a church outside the actor jurisdiction';
  end if;

  perform set_config('request.jwt.claim.sub', actor_limited::text, true);
  select count(*) into visible_count
    from public.find_zion_member_identity_candidates(
      source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE'
    ) c
   where c.candidate_organization_id = candidate_org;

  if visible_count <> 0 then
    raise exception 'Candidate search exposed records without permission in the candidate church';
  end if;

  begin
    perform * from public.find_zion_member_identity_candidates(
      restricted_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE'
    );
    raise exception 'Search in an unauthorized source organization was not rejected';
  exception when insufficient_privilege then
    null;
  end;

  perform set_config('request.jwt.claim.sub', actor_authorized::text, true);
  select count(*) into visible_count
    from public.find_zion_member_identity_candidates(
      source_org, 'Ana', 'Other', date '1990-05-12', 'FEMALE'
    );
  if visible_count <> 0 then
    raise exception 'A non-exact name match was incorrectly returned as a candidate';
  end if;

  -- A valid cross-church transfer must pass the local duplicate guard,
  -- preserve the canonical identity, and activate exactly one destination row.
  insert into public.church_member_transfers(
    member_record_id, origin_organization_id, destination_organization_id,
    status, request_date, requested_by
  ) values (
    same_church_candidate, source_org, destination_org,
    'PENDING', current_date, actor_authorized
  ) returning id into transfer_id;

  update public.church_member_transfers
     set status = 'ACCEPTED',
         decided_by = actor_authorized,
         decided_at = now()
   where id = transfer_id;

  select id into destination_member
    from public.church_member_records
   where organization_id = destination_org
     and person_identity_id = (
       select person_identity_id
         from public.church_member_records
        where id = same_church_candidate
     );

  if destination_member is null then
    raise exception 'Accepted transfer did not create destination membership with the same global identity';
  end if;

  if (select membership_status from public.church_member_records where id = same_church_candidate) <> 'TRANSFERRED' then
    raise exception 'Accepted transfer did not mark the origin membership TRANSFERRED';
  end if;

  -- Replaying the same accepted status must not create another destination row.
  update public.church_member_transfers
     set status = 'ACCEPTED'
   where id = transfer_id;

  if (
    select count(*)
      from public.church_member_records
     where organization_id = destination_org
       and person_identity_id = (
         select person_identity_id
           from public.church_member_records
          where id = same_church_candidate
       )
  ) <> 1 then
    raise exception 'Transfer replay created a duplicate destination membership';
  end if;

  -- The trigger must reject an exact duplicate even if two requests race after lookup.
  begin
    insert into public.church_member_records(
      organization_id, first_name, last_name, birth_date, gender, membership_status
    ) values (
      source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE', 'ACTIVE'
    );
    raise exception 'Concurrent duplicate insert was not blocked';
  exception when unique_violation then
    null;
  end;

  -- New memberships cannot omit date of birth, even when bypassing the API.
  begin
    insert into public.church_member_records(
      organization_id, first_name, last_name, birth_date, gender, membership_status
    ) values (
      source_org, 'New', 'WithoutDob', null, 'UNSPECIFIED', 'ACTIVE'
    );
    raise exception 'Database accepted a new membership without date of birth';
  exception when check_violation then
    null;
  end;

  -- Legacy records with unknown DOB remain transferable without fabricating data.
  insert into public.church_member_records(
    organization_id, first_name, last_name, birth_date, gender, membership_status
  ) values (
    history_org, 'Legacy', 'Member', date '1970-01-01', 'UNSPECIFIED', 'ACTIVE'
  ) returning id, person_identity_id into legacy_source_member, legacy_identity;

  update public.church_member_records
     set birth_date = null
   where id = legacy_source_member;

  insert into public.church_member_transfers(
    member_record_id, origin_organization_id, destination_organization_id,
    status, request_date, requested_by
  ) values (
    legacy_source_member, history_org, destination_org,
    'PENDING', current_date, actor_authorized
  ) returning id into legacy_transfer_id;

  update public.church_member_transfers
     set status = 'ACCEPTED', decided_by = actor_authorized, decided_at = now()
   where id = legacy_transfer_id;

  select id into legacy_destination_member
    from public.church_member_records
   where organization_id = destination_org
     and person_identity_id = legacy_identity;

  if legacy_destination_member is null then
    raise exception 'Legacy transfer with unknown DOB did not create destination membership';
  end if;

  if (select birth_date from public.church_member_records where id = legacy_destination_member) is not null then
    raise exception 'Legacy transfer fabricated a missing date of birth';
  end if;

  if (select membership_status from public.church_member_records where id = legacy_source_member) <> 'TRANSFERRED' then
    raise exception 'Legacy source membership was not marked TRANSFERRED';
  end if;

  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform * from public.find_zion_member_identity_candidates(
      source_org, 'Ana', 'Silva', date '1990-05-12', 'FEMALE'
    );
    raise exception 'Unauthenticated candidate search was not rejected';
  exception when insufficient_privilege then
    null;
  end;

  select count(*) into audit_count
    from public.zion_identity_review_audit
   where event_type = 'CANDIDATES_VIEWED'
     and source_organization_id = source_org;

  if audit_count <> 6 then
    raise exception 'Expected privacy-safe candidate-view audit events; got %', audit_count;
  end if;

  if exists (
    select 1 from public.zion_identity_review_audit
     where metadata ? 'birth_date'
        or metadata ? 'first_name'
        or metadata ? 'last_name'
  ) then
    raise exception 'Candidate search audit must not persist personal search values';
  end if;

  begin
    update public.zion_identity_review_audit
       set reason = 'tamper attempt'
     where source_organization_id = source_org;
    raise exception 'Append-only audit accepted an update';
  exception when sqlstate '55000' then
    null;
  end;
end
$$;

rollback;
