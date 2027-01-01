\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE authenticator NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE SCHEMA storage;
CREATE SCHEMA realtime;
CREATE TABLE auth.users (id uuid PRIMARY KEY, deleted_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
CREATE FUNCTION private.is_verified_zion_global_admin() RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,auth AS $$
  SELECT coalesce(auth.jwt()->'app_metadata'->>'zion_global_role'='global_admin' AND auth.jwt()->'app_metadata'->>'zion_verified'='true',false)
$$;
GRANT USAGE ON SCHEMA auth,private,storage,realtime TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION auth.uid(),auth.jwt(),private.is_verified_zion_global_admin() TO authenticated,service_role;

CREATE TABLE public.account_identity_status (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  is_founder boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'not_verified',
  verification_type text,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.account_identity_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY account_identity_status_read ON public.account_identity_status
  FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()) OR verification_status='verified' OR private.is_verified_zion_global_admin());
CREATE POLICY account_identity_status_admin_insert ON public.account_identity_status
  FOR INSERT TO authenticated WITH CHECK (private.is_verified_zion_global_admin());
CREATE POLICY account_identity_status_admin_update ON public.account_identity_status
  FOR UPDATE TO authenticated USING (private.is_verified_zion_global_admin()) WITH CHECK (private.is_verified_zion_global_admin());
GRANT SELECT,INSERT,UPDATE ON public.account_identity_status TO authenticated;

CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id),display_name text NOT NULL);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_select_all_test ON public.profiles FOR SELECT TO authenticated USING (true);
GRANT SELECT ON public.profiles TO authenticated;

CREATE TABLE public.test_private_data(id uuid PRIMARY KEY,value text NOT NULL);
ALTER TABLE public.test_private_data ENABLE ROW LEVEL SECURITY;
CREATE POLICY test_private_data_all ON public.test_private_data FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.test_private_data TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.test_private_data TO service_role;

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid,
  actor_user_id uuid,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_logs_select_test ON public.audit_logs FOR SELECT TO authenticated USING (true);
GRANT SELECT,INSERT ON public.audit_logs TO authenticated;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  channel text NOT NULL,
  priority text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT,SELECT ON public.notifications TO authenticated;

CREATE TABLE public.resa_account_sanctions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id uuid NOT NULL REFERENCES auth.users(id),
  restriction_type text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  expires_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_by uuid,
  revoked_at timestamptz,
  revocation_note text
);
ALTER TABLE public.resa_account_sanctions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sanctions_insert_test ON public.resa_account_sanctions FOR INSERT TO authenticated WITH CHECK (true);
GRANT INSERT,SELECT,UPDATE ON public.resa_account_sanctions TO authenticated;

CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text NOT NULL,name text NOT NULL);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY storage_objects_all_test ON storage.objects FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO service_role;

CREATE TABLE realtime.messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,topic text NOT NULL,extension text NOT NULL,payload jsonb NOT NULL DEFAULT '{}'::jsonb);
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY realtime_messages_all_test ON realtime.messages FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT SELECT,INSERT,UPDATE,DELETE ON realtime.messages TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON realtime.messages TO service_role;
