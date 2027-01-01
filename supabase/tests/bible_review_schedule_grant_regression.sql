DO $$
BEGIN
  IF NOT has_table_privilege('authenticated','public.spiritual_bible_review_schedule','SELECT') OR NOT has_table_privilege('authenticated','public.spiritual_bible_review_schedule','INSERT') OR NOT has_table_privilege('authenticated','public.spiritual_bible_review_schedule','UPDATE') THEN RAISE EXCEPTION 'authenticated schedule CRUD grants are incomplete'; END IF;
  IF has_table_privilege('authenticated','public.spiritual_bible_review_schedule','DELETE') THEN RAISE EXCEPTION 'authenticated DELETE grant must be revoked'; END IF;
  IF has_table_privilege('anon','public.spiritual_bible_review_schedule','SELECT') OR has_table_privilege('anon','public.spiritual_bible_review_schedule','INSERT') OR has_table_privilege('anon','public.spiritual_bible_review_schedule','UPDATE') OR has_table_privilege('anon','public.spiritual_bible_review_schedule','DELETE') THEN RAISE EXCEPTION 'anon unexpectedly has schedule table privileges'; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.spiritual_bible_review_schedule'::regclass) THEN RAISE EXCEPTION 'schedule RLS is not enabled'; END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename='spiritual_bible_review_schedule') <> 3 THEN RAISE EXCEPTION 'unexpected schedule RLS policy set'; END IF;
END $$;
