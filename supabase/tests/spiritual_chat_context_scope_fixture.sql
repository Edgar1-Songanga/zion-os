\\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.organizations (id uuid PRIMARY KEY);
CREATE TABLE public.organization_memberships (
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'active',
  PRIMARY KEY (organization_id,user_id)
);
CREATE FUNCTION private.is_org_member(p_organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public,auth AS $$
  SELECT p_organization_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.organization_memberships m
    WHERE m.organization_id=p_organization_id
      AND m.user_id=auth.uid()
      AND m.status='active'
  )
$$;
GRANT USAGE ON SCHEMA auth,private TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid(),private.is_org_member(uuid) TO authenticated;

CREATE TABLE public.spiritual_chat_conversations (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.spiritual_chat_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY spiritual_chat_conversations_owner_insert
  ON public.spiritual_chat_conversations FOR INSERT TO authenticated
  WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY spiritual_chat_conversations_owner_select
  ON public.spiritual_chat_conversations FOR SELECT TO authenticated
  USING (user_id=(SELECT auth.uid()));
CREATE POLICY spiritual_chat_conversations_owner_update
  ON public.spiritual_chat_conversations FOR UPDATE TO authenticated
  USING (user_id=(SELECT auth.uid()))
  WITH CHECK (user_id=(SELECT auth.uid()));
GRANT SELECT,INSERT,UPDATE ON public.spiritual_chat_conversations TO authenticated;
