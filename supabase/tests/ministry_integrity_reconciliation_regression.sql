DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.ministry_programs'::regclass AND conname='ministry_programs_name_length_check' AND convalidated) THEN RAISE EXCEPTION 'program name constraint missing or not validated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.ministry_programs'::regclass AND conname='ministry_programs_date_range_check' AND convalidated) THEN RAISE EXCEPTION 'program date constraint missing or not validated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.ministry_reports'::regclass AND conname='ministry_reports_title_length_check' AND convalidated) THEN RAISE EXCEPTION 'report title constraint missing or not validated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ministry_programs' AND policyname='ministry_programs_member_read') THEN RAISE EXCEPTION 'existing ministry RLS policy was not preserved'; END IF;
END $$;
DO $$
BEGIN
  BEGIN INSERT INTO public.ministry_programs(id,name) VALUES ('00000000-0000-4000-8000-000000000011','x'); RAISE EXCEPTION 'short program name unexpectedly accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.ministry_programs(id,name,start_date,end_date) VALUES ('00000000-0000-4000-8000-000000000012','Datas inválidas','2027-02-01','2027-01-01'); RAISE EXCEPTION 'inverted program date range unexpectedly accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.ministry_reports(id,title) VALUES ('00000000-0000-4000-8000-000000000013','x'); RAISE EXCEPTION 'short report title unexpectedly accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
