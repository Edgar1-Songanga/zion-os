\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id), display_name text, privacy jsonb NOT NULL DEFAULT '{}'::jsonb);
CREATE TABLE public.resa_contents (
  id uuid PRIMARY KEY,
  author_id uuid NOT NULL REFERENCES auth.users(id),
  type text NOT NULL,
  title text,
  body text,
  visibility text NOT NULL DEFAULT 'public',
  community_id uuid,
  organization_id uuid,
  moderation_status text NOT NULL DEFAULT 'active'
);
CREATE TABLE public.resa_comments (
  id uuid PRIMARY KEY,
  content_id uuid NOT NULL REFERENCES public.resa_contents(id),
  author_id uuid NOT NULL REFERENCES auth.users(id),
  parent_id uuid REFERENCES public.resa_comments(id),
  body text NOT NULL,
  status text NOT NULL DEFAULT 'active'
);
CREATE TABLE public.resa_mentions (
  id uuid PRIMARY KEY,
  content_id uuid NOT NULL REFERENCES public.resa_contents(id),
  mentioned_by uuid NOT NULL REFERENCES auth.users(id),
  mentioned_user_id uuid NOT NULL REFERENCES public.profiles(id)
);
CREATE TABLE public.resa_feed_impressions (
  user_id uuid NOT NULL REFERENCES auth.users(id),
  content_id uuid NOT NULL REFERENCES public.resa_contents(id),
  viewed_on date NOT NULL,
  duration_ms bigint NOT NULL DEFAULT 0,
  view_count bigint NOT NULL DEFAULT 0,
  completed_count bigint NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id,content_id,viewed_on)
);

CREATE FUNCTION private.resa_is_blocked_by_or_blocking(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE
AS $$ SELECT coalesce(current_setting('test.blocked_user',true),'') = p_user_id::text $$;
CREATE FUNCTION private.resa_can_view_content(p_author uuid,p_visibility text,p_community uuid,p_organization uuid)
RETURNS boolean LANGUAGE sql STABLE
AS $$ SELECT true $$;
CREATE FUNCTION private.resa_guard_content_interaction()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;

ALTER TABLE public.resa_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resa_mentions ENABLE ROW LEVEL SECURITY;
CREATE POLICY resa_comments_insert ON public.resa_comments
  FOR INSERT TO authenticated WITH CHECK (author_id = (SELECT auth.uid()));
CREATE POLICY resa_mentions_insert ON public.resa_mentions
  FOR INSERT TO authenticated WITH CHECK (mentioned_by = (SELECT auth.uid()));
GRANT INSERT ON public.resa_comments, public.resa_mentions TO authenticated;
CREATE TRIGGER resa_comments_block_guard
BEFORE INSERT OR UPDATE ON public.resa_comments
FOR EACH ROW EXECUTE FUNCTION private.resa_guard_content_interaction();

INSERT INTO auth.users(id,email) VALUES
 ('97000000-0000-4000-8000-000000000001','creator-a@example.test'),
 ('97000000-0000-4000-8000-000000000002','creator-b@example.test'),
 ('97000000-0000-4000-8000-000000000011','viewer-1@example.test'),
 ('97000000-0000-4000-8000-000000000012','viewer-2@example.test'),
 ('97000000-0000-4000-8000-000000000013','viewer-3@example.test'),
 ('97000000-0000-4000-8000-000000000014','viewer-4@example.test'),
 ('97000000-0000-4000-8000-000000000015','viewer-5@example.test');
INSERT INTO public.profiles(id,display_name,privacy) VALUES
 ('97000000-0000-4000-8000-000000000001','Creator A','{}'::jsonb),
 ('97000000-0000-4000-8000-000000000002','Creator B','{}'::jsonb),
 ('97000000-0000-4000-8000-000000000011','Viewer 1','{}'::jsonb),
 ('97000000-0000-4000-8000-000000000012','Viewer 2','{}'::jsonb),
 ('97000000-0000-4000-8000-000000000013','Viewer 3','{}'::jsonb),
 ('97000000-0000-4000-8000-000000000014','Viewer 4','{}'::jsonb),
 ('97000000-0000-4000-8000-000000000015','Viewer 5','{}'::jsonb);
INSERT INTO public.resa_contents(id,author_id,type,title,body,visibility,moderation_status) VALUES
 ('97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000001','video','Public active','Public active content','public','active'),
 ('97000000-0000-4000-8000-000000000102','97000000-0000-4000-8000-000000000002','video','Other creator','Other creator content','public','active'),
 ('97000000-0000-4000-8000-000000000103','97000000-0000-4000-8000-000000000001','video','Removed','Moderated content','public','removed');
INSERT INTO public.resa_comments(id,content_id,author_id,parent_id,body,status) VALUES
 ('97000000-0000-4000-8000-000000000201','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000002',NULL,'Parent comment','active'),
 ('97000000-0000-4000-8000-000000000202','97000000-0000-4000-8000-000000000101','97000000-0000-4000-8000-000000000002',NULL,'Inactive parent','removed');
