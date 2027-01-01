\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id) VALUES
 ('a6000000-0000-4000-8000-000000000001'),
 ('a6000000-0000-4000-8000-000000000002'),
 ('a6000000-0000-4000-8000-000000000003'),
 ('a6000000-0000-4000-8000-000000000004');

SELECT set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SET LOCAL ROLE authenticated;
INSERT INTO public.zion_translation_suggestions(source_locale,target_locale,source_text,suggested_translation,created_by)
VALUES ('pt-AO','umb','Hello','Wakolapo','a6000000-0000-4000-8000-000000000001');

DO $test$
DECLARE v_rows integer;
BEGIN
  IF (SELECT count(*) FROM public.zion_translation_suggestions) <> 1 THEN
    RAISE EXCEPTION 'Contributor cannot read own suggestion';
  END IF;
  UPDATE public.zion_translation_suggestions SET status='approved',reviewed_at=now(),reviewed_by=auth.uid();
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'Contributor was able to approve a suggestion'; END IF;
  BEGIN
    INSERT INTO public.zion_translation_suggestions(source_locale,target_locale,source_text,suggested_translation,status,reviewed_by,reviewed_at,created_by)
    VALUES ('pt-AO','umb','Goodbye','Kepuka','approved',auth.uid(),now(),auth.uid());
    RAISE EXCEPTION 'Contributor inserted a pre-approved suggestion';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

RESET ROLE;
SELECT set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a6000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SET LOCAL ROLE authenticated;
INSERT INTO public.zion_translation_suggestions(source_locale,target_locale,source_text,suggested_translation,created_by)
VALUES ('pt-AO','kmb','Thank you','Wakolapo','a6000000-0000-4000-8000-000000000003');

RESET ROLE;
SELECT set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
SET LOCAL ROLE authenticated;

DO $test$
DECLARE v_id uuid; v_rows integer;
BEGIN
  IF (SELECT count(*) FROM public.zion_translation_suggestions) <> 2 THEN
    RAISE EXCEPTION 'Verified reviewer cannot read the full review queue';
  END IF;

  SELECT id INTO v_id FROM public.zion_translation_suggestions
  WHERE created_by='a6000000-0000-4000-8000-000000000001';

  UPDATE public.zion_translation_suggestions
  SET status='in_review',reviewed_by=auth.uid(),review_note='Review started'
  WHERE id=v_id;

  BEGIN
    UPDATE public.zion_translation_suggestions
    SET source_text='Tampered source'
    WHERE id=v_id;
    RAISE EXCEPTION 'Reviewer changed submitted source text';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  INSERT INTO public.zion_translation_suggestions(source_locale,target_locale,source_text,suggested_translation,created_by)
  VALUES ('pt-AO','umb','Own proposal','Own proposal translation',auth.uid());
  UPDATE public.zion_translation_suggestions
  SET status='in_review',reviewed_by=auth.uid()
  WHERE created_by=auth.uid();
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'Reviewer was able to review their own suggestion'; END IF;
END
$test$;

-- A second verified administrator cannot take over an assigned review.
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a6000000-0000-4000-8000-000000000004","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.zion_translation_suggestions
  WHERE created_by='a6000000-0000-4000-8000-000000000001';
  BEGIN
    UPDATE public.zion_translation_suggestions
    SET status='approved',reviewed_by=auth.uid()
    WHERE id=v_id;
    RAISE EXCEPTION 'A different reviewer took over an assigned review';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

-- The assigned reviewer can complete the review; database time and audit actor are authoritative.
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.zion_translation_suggestions
  WHERE created_by='a6000000-0000-4000-8000-000000000001';
  UPDATE public.zion_translation_suggestions
  SET status='approved',review_note='Approved after linguistic review'
  WHERE id=v_id;
  IF NOT EXISTS (
    SELECT 1 FROM public.zion_translation_suggestions
    WHERE id=v_id AND status='approved'
      AND reviewed_by=auth.uid()
      AND reviewed_at between now()-interval '1 minute' and now()+interval '1 second'
  ) THEN RAISE EXCEPTION 'Approved suggestion lacks trusted reviewer and database timestamp'; END IF;
  BEGIN
    UPDATE public.zion_translation_suggestions SET suggested_translation='Tampered'
    WHERE id=v_id;
    RAISE EXCEPTION 'Submitted translation text was mutable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

RESET ROLE;
DO $audit$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.zion_translation_suggestions
  WHERE created_by='a6000000-0000-4000-8000-000000000001';
  IF (SELECT count(*) FROM public.audit_logs
      WHERE resource_type='translation_suggestion' AND resource_id=v_id) <> 2 THEN
    RAISE EXCEPTION 'Translation review transitions were not audited';
  END IF;
END
$audit$;
ROLLBACK;
