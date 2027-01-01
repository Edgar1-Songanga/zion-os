\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id) VALUES
 ('a3000000-0000-4000-8000-000000000001'),
 ('a3000000-0000-4000-8000-000000000002'),
 ('a3000000-0000-4000-8000-000000000003'),
 ('a3000000-0000-4000-8000-000000000004'),
 ('a3000000-0000-4000-8000-000000000005'),
 ('a3000000-0000-4000-8000-000000000006'),
 ('a3000000-0000-4000-8000-000000000007');
INSERT INTO public.account_identity_status(user_id,is_founder,verification_status,verification_type,verified_at)
VALUES ('a3000000-0000-4000-8000-000000000001',true,'verified','founder',now());
INSERT INTO public.profiles(id,display_name) SELECT id,'Test user' FROM auth.users;
INSERT INTO public.test_private_data(id,value) VALUES ('a4000000-0000-4000-8000-000000000001','sensitive');
INSERT INTO storage.objects(id,bucket_id,name) VALUES ('a5000000-0000-4000-8000-000000000001','avatars','test.png');
INSERT INTO realtime.messages(topic,extension,payload) VALUES ('test:topic','broadcast','{}');

SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
SET LOCAL ROLE authenticated;

-- Only the founder can manage global account status, and founder is never a valid target.
DO $test$
DECLARE result jsonb;
BEGIN
  result := public.set_platform_account_status('a3000000-0000-4000-8000-000000000004','suspended','Security review requires a temporary suspension',now()+interval '1 hour');
  IF result->>'status' <> 'suspended' THEN RAISE EXCEPTION 'Founder could not suspend a target account'; END IF;
  PERFORM public.set_platform_account_status('a3000000-0000-4000-8000-000000000005','disabled','Account disabled after confirmed abuse',NULL);
  PERFORM public.set_platform_account_status('a3000000-0000-4000-8000-000000000006','suspended','Indefinite suspension after severe abuse',NULL);

  BEGIN
    PERFORM public.set_platform_account_status('a3000000-0000-4000-8000-000000000001','disabled','Attempt to disable founder account',NULL);
    RAISE EXCEPTION 'Founder account could be disabled';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;

  IF has_table_privilege('authenticated','public.platform_account_status','INSERT')
     OR has_table_privilege('authenticated','public.platform_account_status','UPDATE')
     OR has_table_privilege('authenticated','public.platform_account_status','DELETE')
     OR NOT has_table_privilege('authenticated','public.platform_account_status','SELECT') THEN
    RAISE EXCEPTION 'Platform account status table grants are not read-only';
  END IF;

  PERFORM private.resa_assert_account_action(auth.uid(),'publishing');
  BEGIN
    INSERT INTO public.resa_account_sanctions(target_user_id,restriction_type,reason,created_by)
    VALUES (auth.uid(),'account','Attempt to sanction founder account',auth.uid());
    RAISE EXCEPTION 'Founder account received a RESA sanction';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  IF (SELECT count(*) FROM public.audit_logs WHERE action='platform.account.suspended') <> 2
     OR (SELECT count(*) FROM public.notifications WHERE user_id='a3000000-0000-4000-8000-000000000004') <> 1 THEN
    RAISE EXCEPTION 'Account status changes were not audited and notified';
  END IF;

  BEGIN
    UPDATE public.account_identity_status SET is_founder=false WHERE user_id=auth.uid();
    RAISE EXCEPTION 'Founder marker was mutable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

-- A verified global admin who is not the founder cannot manage global status.
SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
DO $test$
BEGIN
  BEGIN
    PERFORM public.set_platform_account_status('a3000000-0000-4000-8000-000000000003','disabled','Non-founder administrator attempt',NULL);
    RAISE EXCEPTION 'Non-founder global admin managed platform status';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

-- Expired suspensions regain access; future and indefinite suspensions do not.
RESET ROLE;
INSERT INTO public.platform_account_status(user_id,status,reason,suspended_until,changed_by,created_at,updated_at)
VALUES ('a3000000-0000-4000-8000-000000000003','suspended','Legacy suspension already expired',now()-interval '1 hour','a3000000-0000-4000-8000-000000000001',now()-interval '2 hours',now()-interval '2 hours');

SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE state jsonb;
BEGIN
  state := public.platform_account_access_state();
  IF state->>'status' <> 'suspended' THEN RAISE EXCEPTION 'Suspended account state RPC did not expose recovery status'; END IF;
  PERFORM set_config('request.path','/rpc/platform_account_access_state',true);
  PERFORM public.platform_account_request_guard();
  PERFORM set_config('request.path','/rest/v1/test_private_data',true);
  BEGIN
    PERFORM public.platform_account_request_guard();
    RAISE EXCEPTION 'Suspended account passed the PostgREST pre-request guard';
  EXCEPTION WHEN SQLSTATE 'PGRST' THEN NULL; END;

  IF (SELECT count(*) FROM public.test_private_data) <> 0
     OR (SELECT count(*) FROM storage.objects) <> 0
     OR (SELECT count(*) FROM realtime.messages) <> 0 THEN
    RAISE EXCEPTION 'Suspended account retained authenticated table, Storage or Realtime access';
  END IF;
  BEGIN
    INSERT INTO public.test_private_data(id,value) VALUES ('a4000000-0000-4000-8000-000000000002','blocked');
    RAISE EXCEPTION 'Suspended account inserted authenticated data';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

-- An indefinite suspension is also blocked and remains recoverable through the state RPC.
SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000006',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000006","role":"authenticated"}',true);
DO $test$
DECLARE state jsonb;
BEGIN
  state := public.platform_account_access_state();
  IF state->>'status' <> 'suspended' OR state->>'suspended_until' IS NOT NULL THEN
    RAISE EXCEPTION 'Indefinite suspension state was not preserved';
  END IF;
  IF (SELECT count(*) FROM public.test_private_data) <> 0 THEN
    RAISE EXCEPTION 'Indefinitely suspended account retained table access';
  END IF;
END
$test$;

-- An account with no explicit status row remains active.
SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000007',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000007","role":"authenticated"}',true);
DO $test$
DECLARE state jsonb;
BEGIN
  state := public.platform_account_access_state();
  IF state->>'status' <> 'active' OR (SELECT count(*) FROM public.test_private_data) <> 1 THEN
    RAISE EXCEPTION 'Account without a status row was not treated as active';
  END IF;
END
$test$;

-- Active account with expired suspension and founder remain active.
SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
DO $test$
DECLARE state jsonb;
BEGIN
  state := public.platform_account_access_state();
  IF state->>'status' <> 'active' THEN RAISE EXCEPTION 'Expired suspension was not treated as active'; END IF;
  IF (SELECT count(*) FROM public.test_private_data) <> 1 THEN RAISE EXCEPTION 'Expired suspension did not regain access'; END IF;
END
$test$;

SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.test_private_data) <> 0 THEN RAISE EXCEPTION 'Disabled account retained access'; END IF;
END
$test$;

SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.test_private_data) <> 1
     OR (SELECT count(*) FROM storage.objects) <> 1
     OR (SELECT count(*) FROM realtime.messages) <> 1 THEN
    RAISE EXCEPTION 'Founder Super Admin was incorrectly gated';
  END IF;
END
$test$;

-- An authenticated JWT without a subject fails closed.
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated"}',true);
SELECT set_config('request.path','/rest/v1/test_private_data',true);
DO $test$
BEGIN
  BEGIN
    PERFORM public.platform_account_request_guard();
    RAISE EXCEPTION 'Authenticated request without a subject bypassed the guard';
  EXCEPTION WHEN SQLSTATE 'PGRST' THEN NULL; END;
END
$test$;

RESET ROLE;

-- service_role is deliberately exempt from end-user account gating and the pre-request guard.
SELECT set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000004","role":"service_role"}',true);
SELECT set_config('request.path','/rest/v1/test_private_data',true);
SET LOCAL ROLE service_role;
DO $test$
BEGIN
  PERFORM public.platform_account_request_guard();
  IF (SELECT count(*) FROM public.test_private_data) <> 1
     OR (SELECT count(*) FROM storage.objects) <> 1
     OR (SELECT count(*) FROM realtime.messages) <> 1 THEN
    RAISE EXCEPTION 'service_role was incorrectly blocked by end-user account gates';
  END IF;
END
$test$;
RESET ROLE;

-- The founder row cannot be deleted even through an auth.users cascade.
DO $test$
BEGIN
  BEGIN
    DELETE FROM public.account_identity_status WHERE user_id='a3000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'Founder identity row was deletable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

ROLLBACK;
