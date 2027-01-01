\\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id) VALUES
 ('b3000000-0000-4000-8000-000000000001'),
 ('b3000000-0000-4000-8000-000000000002');
INSERT INTO public.organizations(id) VALUES
 ('b4000000-0000-4000-8000-000000000001'),
 ('b4000000-0000-4000-8000-000000000002');
INSERT INTO public.organization_memberships(organization_id,user_id) VALUES
 ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001'),
 ('b4000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000002');

INSERT INTO public.spiritual_chat_conversations(id,user_id,organization_id) VALUES
 ('b5000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001',NULL),
 ('b5000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001'),
 -- A legacy/service-written row must not remain visible after membership is absent.
 ('b5000000-0000-4000-8000-000000000003','b3000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000002');

SELECT set_config('request.jwt.claim.sub','b3000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.spiritual_chat_conversations) <> 2 THEN
    RAISE EXCEPTION 'Personal owner could read a conversation outside current organization membership';
  END IF;

  INSERT INTO public.spiritual_chat_conversations(id,user_id,organization_id)
  VALUES ('b5000000-0000-4000-8000-000000000004',auth.uid(),'b4000000-0000-4000-8000-000000000001');

  INSERT INTO public.spiritual_chat_conversations(id,user_id,organization_id)
  VALUES ('b5000000-0000-4000-8000-000000000005',auth.uid(),NULL);

  BEGIN
    INSERT INTO public.spiritual_chat_conversations(id,user_id,organization_id)
    VALUES ('b5000000-0000-4000-8000-000000000006',auth.uid(),'b4000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'Non-member created an organization-scoped spiritual chat';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    UPDATE public.spiritual_chat_conversations
       SET organization_id='b4000000-0000-4000-8000-000000000002'
     WHERE id='b5000000-0000-4000-8000-000000000002';
    RAISE EXCEPTION 'Owner moved a spiritual chat into an organization they do not belong to';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END
$test$;

RESET ROLE;
DELETE FROM public.organization_memberships
 WHERE organization_id='b4000000-0000-4000-8000-000000000001'
   AND user_id='b3000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','b3000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.spiritual_chat_conversations) <> 2 THEN
    RAISE EXCEPTION 'Revoked organization member retained access to organization-scoped chats';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.spiritual_chat_conversations
    WHERE id='b5000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'Personal spiritual chat was incorrectly hidden after organization membership removal';
  END IF;
END
$test$;

RESET ROLE;
DO $test$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname='public'
      AND indexname='spiritual_chat_conversations_user_scope_updated_idx'
  ) THEN
    RAISE EXCEPTION 'Organization-scoped spiritual chat index is missing';
  END IF;
END
$test$;
ROLLBACK;
