\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id) VALUES
 ('a1000000-0000-4000-8000-000000000001'),
 ('a1000000-0000-4000-8000-000000000002'),
 ('a1000000-0000-4000-8000-000000000003');
INSERT INTO public.profiles(id,display_name) VALUES
 ('a1000000-0000-4000-8000-000000000001','Ordinary Member'),
 ('a1000000-0000-4000-8000-000000000002','Verified Global Admin'),
 ('a1000000-0000-4000-8000-000000000003','Unverified Global Admin');
INSERT INTO public.organizations(id,name,organization_type) VALUES
 ('a2000000-0000-4000-8000-000000000001','Member Church','LOCAL_CHURCH'),
 ('a2000000-0000-4000-8000-000000000002','Other Church','LOCAL_CHURCH');
INSERT INTO public.organization_memberships(organization_id,user_id,status) VALUES
 ('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','ACTIVE'),
 ('a2000000-0000-4000-8000-000000000002','a1000000-0000-4000-8000-000000000003','ACTIVE');
INSERT INTO public.audit_logs(organization_id,actor_user_id,action,resource_type) VALUES
 ('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','member.action','profile'),
 ('a2000000-0000-4000-8000-000000000002','a1000000-0000-4000-8000-000000000002','admin.action','profile'),
 ('a2000000-0000-4000-8000-000000000002','a1000000-0000-4000-8000-000000000003','unverified.action','profile');
INSERT INTO public.zion_analytics_events(actor_user_id,event_type) VALUES
 ('a1000000-0000-4000-8000-000000000001','member.event'),
 ('a1000000-0000-4000-8000-000000000002','admin.event'),
 ('a1000000-0000-4000-8000-000000000003','unverified.event');
INSERT INTO public.zion_domain_events(actor_user_id,event_type) VALUES
 ('a1000000-0000-4000-8000-000000000001','member.domain'),
 ('a1000000-0000-4000-8000-000000000002','admin.domain'),
 ('a1000000-0000-4000-8000-000000000003','unverified.domain');

SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001"}',true);
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 1
     OR (SELECT count(*) FROM public.organizations) <> 1
     OR (SELECT count(*) FROM public.organization_memberships) <> 1
     OR (SELECT count(*) FROM public.audit_logs) <> 1
     OR (SELECT count(*) FROM public.zion_analytics_events) <> 1
     OR (SELECT count(*) FROM public.zion_domain_events) <> 1 THEN
    RAISE EXCEPTION 'Ordinary member received cross-user or cross-organization read access';
  END IF;
END
$test$;

SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000002","app_metadata":{"zion_global_role":"global_admin","zion_verified":true}}',true);
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 3
     OR (SELECT count(*) FROM public.organizations) <> 2
     OR (SELECT count(*) FROM public.organization_memberships) <> 2
     OR (SELECT count(*) FROM public.audit_logs) <> 3
     OR (SELECT count(*) FROM public.zion_analytics_events) <> 3
     OR (SELECT count(*) FROM public.zion_domain_events) <> 3 THEN
    RAISE EXCEPTION 'Verified global administrator did not receive platform-wide read access';
  END IF;
  IF has_table_privilege('authenticated','public.profiles','INSERT')
     OR has_table_privilege('authenticated','public.profiles','UPDATE')
     OR has_table_privilege('authenticated','public.profiles','DELETE')
     OR has_table_privilege('authenticated','public.audit_logs','INSERT')
     OR has_table_privilege('authenticated','public.audit_logs','UPDATE')
     OR has_table_privilege('authenticated','public.audit_logs','DELETE') THEN
    RAISE EXCEPTION 'Global read policy unexpectedly granted write privileges';
  END IF;
END
$test$;

SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000003","app_metadata":{"zion_global_role":"global_admin","zion_verified":false}}',true);
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 1
     OR (SELECT count(*) FROM public.organizations) <> 1
     OR (SELECT count(*) FROM public.organization_memberships) <> 1
     OR (SELECT count(*) FROM public.audit_logs) <> 1
     OR (SELECT count(*) FROM public.zion_analytics_events) <> 1
     OR (SELECT count(*) FROM public.zion_domain_events) <> 1 THEN
    RAISE EXCEPTION 'Unverified global-admin claim bypassed platform read verification';
  END IF;
END
$test$;
RESET ROLE;
ROLLBACK;
