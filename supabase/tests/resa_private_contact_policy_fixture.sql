\\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,privacy jsonb NOT NULL DEFAULT '{}'::jsonb);
CREATE TABLE public.resa_user_blocks(blocker_id uuid NOT NULL,blocked_id uuid NOT NULL,PRIMARY KEY(blocker_id,blocked_id));
CREATE TABLE public.resa_follows(follower_id uuid NOT NULL,followed_id uuid NOT NULL,PRIMARY KEY(follower_id,followed_id));
GRANT USAGE ON SCHEMA auth,private TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
INSERT INTO public.profiles(id,privacy) VALUES
 ('c3000000-0000-4000-8000-000000000001','{}'::jsonb),
 ('c3000000-0000-4000-8000-000000000002','{"profile_visibility":"community","message_policy":"everyone","call_policy":"followers","group_invite_policy":"following","follow_policy":"auto"}'::jsonb),
 ('c3000000-0000-4000-8000-000000000003','{"profile_visibility":"private","message_policy":"everyone","call_policy":"everyone","group_invite_policy":"everyone","follow_policy":"auto"}'::jsonb),
 ('c3000000-0000-4000-8000-000000000004','{"profile_visibility":"community","message_policy":"followers","call_policy":"followers","group_invite_policy":"following","follow_policy":"none"}'::jsonb);
