\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.spiritual_sabbath_school_lessons(
  quarter,year,lesson_number,title,language,source_url,rights
) VALUES
 ('Q1',2027,1,'Public lesson','pt-AO','https://example.invalid/public','public_reference'),
 ('Q1',2027,2,'Licensed lesson','pt-AO','https://example.invalid/licensed','licensed'),
 ('Q1',2027,3,'Permission required lesson','pt-AO','https://example.invalid/permission','permission_required');
INSERT INTO public.spiritual_adventist_canonical_content(
  type,title,status,language,authority,source_id,source_url,rights
) VALUES
 ('fundamental_belief','Published public belief','published','pt-AO','general_conference','belief-public','https://example.invalid/belief-public','public_reference'),
 ('official_statement','Draft statement','draft','pt-AO','general_conference','statement-draft','https://example.invalid/statement-draft','public_reference'),
 ('church_manual','Licensed manual','published','pt-AO','general_conference','manual-licensed','https://example.invalid/manual-licensed','licensed'),
 ('publishing_resource','Archived resource','archived','pt-AO','publishing_house','resource-archived','https://example.invalid/resource-archived','public_reference');

SELECT set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.spiritual_sabbath_school_lessons) <> 1 THEN
    RAISE EXCEPTION 'Ordinary member could read non-public Sabbath School rights material';
  END IF;
  IF (SELECT count(*) FROM public.spiritual_adventist_canonical_content) <> 1 THEN
    RAISE EXCEPTION 'Ordinary member could read draft, archived or licensed canonical content';
  END IF;
END
$test$;

SELECT set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.spiritual_sabbath_school_lessons) <> 3
     OR (SELECT count(*) FROM public.spiritual_adventist_canonical_content) <> 4 THEN
    RAISE EXCEPTION 'Verified global administrator cannot inspect canonical content for rights review';
  END IF;
END
$test$;
RESET ROLE;
ROLLBACK;
