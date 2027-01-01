\\set ON_ERROR_STOP on
BEGIN;

SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
SET LOCAL ROLE authenticated;

DO $regression$
DECLARE
  v_first jsonb;
  v_replay jsonb;
  v_updated jsonb;
  v_conflict jsonb;
  v_count integer;
  v_fingerprint text;
BEGIN
  IF has_table_privilege('authenticated','public.zion_offline_operation_receipts','INSERT')
     OR has_table_privilege('authenticated','public.zion_offline_operation_receipts','UPDATE')
     OR has_table_privilege('authenticated','public.zion_offline_operation_receipts','DELETE')
     OR NOT has_table_privilege('authenticated','public.zion_offline_operation_receipts','SELECT') THEN
    RAISE EXCEPTION 'Authenticated role does not have read-only receipt privileges';
  END IF;
  IF has_function_privilege('anon','public.sync_church_member_offline(uuid,uuid,uuid,text,bigint,jsonb)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.sync_church_member_offline(uuid,uuid,uuid,text,bigint,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'Offline RPC execute grants are not least-privilege';
  END IF;
  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.sync_church_member_offline(uuid,uuid,uuid,text,bigint,jsonb)'::regprocedure) THEN
    RAISE EXCEPTION 'Offline RPC must be SECURITY DEFINER after direct receipt writes are revoked';
  END IF;

  v_first := public.sync_church_member_offline(
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'create', NULL,
    '{"first_name":"Ana","last_name":"Silva"}'::jsonb
  );
  v_replay := public.sync_church_member_offline(
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'create', NULL,
    '{"first_name":"Ana","last_name":"Silva"}'::jsonb
  );
  IF v_first <> v_replay THEN
    RAISE EXCEPTION 'Create replay did not return the original result';
  END IF;

  BEGIN
    PERFORM public.sync_church_member_offline(
      '22222222-2222-4222-8222-222222222222',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '33333333-3333-4333-8333-333333333333',
      'create', NULL,
      '{"first_name":"Different payload","last_name":"Silva"}'::jsonb
    );
    RAISE EXCEPTION 'Changed payload unexpectedly reused an idempotency key';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  IF (SELECT count(*) FROM public.church_member_records) <> 1 THEN
    RAISE EXCEPTION 'Idempotent create inserted more than one member';
  END IF;

  v_updated := public.sync_church_member_offline(
    '44444444-4444-4444-8444-444444444444',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'update', 1,
    '{"first_name":"Ana Maria"}'::jsonb
  );
  IF v_updated->>'first_name' <> 'Ana Maria'
     OR (v_updated->>'row_version')::bigint <> 2 THEN
    RAISE EXCEPTION 'Expected version 1 update to produce version 2';
  END IF;

  v_conflict := public.sync_church_member_offline(
    '55555555-5555-4555-8555-555555555555',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'update', 1,
    '{"last_name":"Stale write"}'::jsonb
  );
  IF v_conflict->>'sync_conflict' <> 'true'
     OR (v_conflict->'current'->>'row_version')::bigint <> 2 THEN
    RAISE EXCEPTION 'Stale update did not return the current server version';
  END IF;

  v_replay := public.sync_church_member_offline(
    '55555555-5555-4555-8555-555555555555',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'update', 1,
    '{"last_name":"Stale write"}'::jsonb
  );
  IF v_replay <> v_conflict THEN
    RAISE EXCEPTION 'Conflict replay did not return the original conflict result';
  END IF;

  v_replay := public.sync_church_member_offline(
    '44444444-4444-4444-8444-444444444444',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'update', 1,
    '{"first_name":"Ana Maria"}'::jsonb
  );
  IF v_replay <> v_updated THEN
    RAISE EXCEPTION 'Update replay did not return the original result';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.church_member_records
  WHERE id='33333333-3333-4333-8333-333333333333'
    AND first_name='Ana Maria'
    AND last_name='Silva'
    AND row_version=2;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Unexpected final member state after conflict and replay';
  END IF;

  SELECT request_fingerprint INTO v_fingerprint
  FROM public.zion_offline_operation_receipts
  WHERE operation_id='22222222-2222-4222-8222-222222222222';
  IF length(v_fingerprint) <> 64 OR v_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Offline request fingerprint is not a SHA-256 hexadecimal digest';
  END IF;

  BEGIN
    INSERT INTO public.zion_offline_operation_receipts (
      organization_id,actor_id,operation_id,entity_id,module_key,action,request_fingerprint,result
    ) VALUES (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '66666666-6666-4666-8666-666666666666',
      '77777777-7777-4777-8777-777777777777',
      'church.members','create',repeat('f',64),'{"forged":true}'::jsonb
    );
    RAISE EXCEPTION 'Direct receipt INSERT unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.zion_offline_operation_receipts
    SET result='{"forged":true}'::jsonb
    WHERE actor_id='11111111-1111-4111-8111-111111111111'
      AND operation_id='22222222-2222-4222-8222-222222222222';
    RAISE EXCEPTION 'Direct receipt UPDATE unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    DELETE FROM public.zion_offline_operation_receipts
    WHERE actor_id='11111111-1111-4111-8111-111111111111'
      AND operation_id='22222222-2222-4222-8222-222222222222';
    RAISE EXCEPTION 'Direct receipt DELETE unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- The RPC remains the only valid mutation path after receipt DML is revoked.
  v_replay := public.sync_church_member_offline(
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '33333333-3333-4333-8333-333333333333',
    'create', NULL,
    '{"first_name":"Ana","last_name":"Silva"}'::jsonb
  );
  IF v_replay <> v_first THEN
    RAISE EXCEPTION 'RPC replay failed after receipt write privileges were revoked';
  END IF;

  PERFORM set_config('test.offline_permission','false',false);
  BEGIN
    PERFORM public.sync_church_member_offline(
      '88888888-8888-4888-8888-888888888888',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '33333333-3333-4333-8333-333333333333',
      'update',2,'{"first_name":"Unauthorized"}'::jsonb
    );
    RAISE EXCEPTION 'Offline RPC bypassed organization permission';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('test.offline_permission','true',false);

  IF EXISTS (
    SELECT 1 FROM public.zion_offline_operation_receipts
    WHERE operation_id='88888888-8888-4888-8888-888888888888'
  ) THEN
    RAISE EXCEPTION 'Unauthorized offline operation left an idempotency receipt';
  END IF;
END
$regression$;

RESET ROLE;
ROLLBACK;
