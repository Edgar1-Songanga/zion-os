\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.spiritual_bible_review_schedule(user_id,question_id,due_at,interval_days)
VALUES
 ('a9000000-0000-4000-8000-000000000001',1,now(),1),
 ('a9000000-0000-4000-8000-000000000002',2,now(),3);
SELECT set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE v_rows integer;
BEGIN
  IF (SELECT count(*) FROM public.spiritual_bible_review_schedule) <> 1 THEN
    RAISE EXCEPTION 'Bible review schedule leaked another user record';
  END IF;
  INSERT INTO public.spiritual_bible_review_schedule(user_id,question_id,due_at,interval_days)
  VALUES (auth.uid(),3,now(),7);
  BEGIN
    INSERT INTO public.spiritual_bible_review_schedule(user_id,question_id,due_at,interval_days)
    VALUES ('a9000000-0000-4000-8000-000000000002',4,now(),7);
    RAISE EXCEPTION 'User inserted another user schedule';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.spiritual_bible_review_schedule SET repetitions=1
  WHERE user_id=auth.uid() AND question_id=1;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'Owner could not update their schedule'; END IF;
  IF has_table_privilege('authenticated','public.spiritual_bible_review_schedule','DELETE') THEN
    RAISE EXCEPTION 'Authenticated role retained DELETE privilege';
  END IF;
  BEGIN
    DELETE FROM public.spiritual_bible_review_schedule WHERE user_id=auth.uid();
    RAISE EXCEPTION 'Authenticated user deleted a review schedule';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;
RESET ROLE;
ROLLBACK;
