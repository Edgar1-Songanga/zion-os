\set ON_ERROR_STOP on
DO $test$
BEGIN
  IF (SELECT locale FROM public.profiles WHERE id='a8000000-0000-4000-8000-000000000001') <> 'pt-AO' THEN
    RAISE EXCEPTION 'Legacy Portuguese profile locale was not normalized to pt-AO';
  END IF;
  IF (SELECT locale FROM public.profiles WHERE id='a8000000-0000-4000-8000-000000000002') <> 'en' THEN
    RAISE EXCEPTION 'Non-Portuguese locale was modified';
  END IF;
  IF (SELECT column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='locale') NOT LIKE '%pt-AO%' THEN
    RAISE EXCEPTION 'New profiles do not default to pt-AO';
  END IF;
END
$test$;
