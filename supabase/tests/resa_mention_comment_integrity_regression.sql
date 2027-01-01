\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('request.jwt.claim.sub','97000000-0000-4000-8000-000000000001',false);

-- Author-owned, active publication and existing target profile: valid mention.
INSERT INTO public.resa_mentions(id,content_id,mentioned_by,mentioned_user_id)
VALUES ('97000000-0000-4000-8000-000000000301','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000002');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.resa_mentions(id,content_id,mentioned_by,mentioned_user_id)
    VALUES ('97000000-0000-4000-8000-000000000302','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000002','97000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'forged mention actor was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    INSERT INTO public.resa_mentions(id,content_id,mentioned_by,mentioned_user_id)
    VALUES ('97000000-0000-4000-8000-000000000303','97000000-0000-4000-8000-000000000102','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'non-owner created a mention on another publication';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    INSERT INTO public.resa_mentions(id,content_id,mentioned_by,mentioned_user_id)
    VALUES ('97000000-0000-4000-8000-000000000304','97000000-0000-4000-8000-000000000103','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'mention on moderated publication was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    INSERT INTO public.resa_mentions(id,content_id,mentioned_by,mentioned_user_id)
    VALUES ('97000000-0000-4000-8000-000000000305','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000016');
    RAISE EXCEPTION 'mention of nonexistent profile was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;

SELECT set_config('test.blocked_user','97000000-0000-4000-8000-000000000002',false);
DO $$
BEGIN
  BEGIN
    INSERT INTO public.resa_mentions(id,content_id,mentioned_by,mentioned_user_id)
    VALUES ('97000000-0000-4000-8000-000000000306','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'mention of blocked profile was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('test.blocked_user','',false);

-- Valid reply stays inside its parent's publication.
INSERT INTO public.resa_comments(id,content_id,author_id,parent_id,body,status)
VALUES ('97000000-0000-4000-8000-000000000211','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000201','Valid reply','active');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.resa_comments(id,content_id,author_id,parent_id,body)
    VALUES ('97000000-0000-4000-8000-000000000212','97000000-0000-4000-8000-000000000102','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000201','Cross-publication reply');
    RAISE EXCEPTION 'cross-publication reply was accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;

  BEGIN
    INSERT INTO public.resa_comments(id,content_id,author_id,parent_id,body)
    VALUES ('97000000-0000-4000-8000-000000000213','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000202','Reply to removed parent');
    RAISE EXCEPTION 'reply to inactive parent was accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;

  BEGIN
    INSERT INTO public.resa_comments(id,content_id,author_id,parent_id,body)
    VALUES ('97000000-0000-4000-8000-000000000214','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000002','97000000-0000-4000-8000-000000000201','Forged comment actor');
    RAISE EXCEPTION 'forged comment actor was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('test.blocked_user','97000000-0000-4000-8000-000000000002',false);
DO $$
BEGIN
  BEGIN
    INSERT INTO public.resa_comments(id,content_id,author_id,parent_id,body)
    VALUES ('97000000-0000-4000-8000-000000000215','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','97000000-0000-4000-8000-000000000201','Reply to blocked author');
    RAISE EXCEPTION 'reply to blocked parent author was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

ROLLBACK;
