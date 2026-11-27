-- ==============================================================================
-- TravelSensei — Combined Atomic Database Security Migration
-- Combines:
--   1. 20261127103000_sync_auth_users_to_public_users.sql
--   2. 20261127140000_secure_public_users_rls.sql
-- Execute manually in Supabase SQL Editor. Wrapped in a single BEGIN ... COMMIT.
-- ==============================================================================

BEGIN;

-- Fail safely rather than waiting indefinitely; lock auth.users before public.users
SET LOCAL lock_timeout = '5s';
LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE;

-- ------------------------------------------------------------------------------
-- PART 1: Pre-flight Conflict, Integrity & Existing-Trigger Safeguards
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  v_email_uuid_conflicts integer := 0;
  v_duplicate_public_emails integer := 0;
  v_duplicate_auth_emails integer := 0;
  v_uuid_email_mismatches integer := 0;
  v_null_auth_emails integer := 0;
  v_unexpected_trigger record;
BEGIN
  SELECT COUNT(*)
  INTO v_email_uuid_conflicts
  FROM auth.users AS au
  INNER JOIN public.users AS pu
    ON pg_catalog.lower(pg_catalog.btrim(au.email)) = pg_catalog.lower(pg_catalog.btrim(pu.email))
  WHERE au.id <> pu.id
    AND au.email IS NOT NULL
    AND pu.email IS NOT NULL;

  SELECT COUNT(*)
  INTO v_duplicate_public_emails
  FROM (
    SELECT pg_catalog.lower(pg_catalog.btrim(pu.email))
    FROM public.users AS pu
    WHERE pu.email IS NOT NULL
      AND pg_catalog.btrim(pu.email) <> ''
    GROUP BY pg_catalog.lower(pg_catalog.btrim(pu.email))
    HAVING COUNT(*) > 1
  ) AS dup_pub;

  SELECT COUNT(*)
  INTO v_duplicate_auth_emails
  FROM (
    SELECT pg_catalog.lower(pg_catalog.btrim(au.email))
    FROM auth.users AS au
    WHERE au.email IS NOT NULL
      AND pg_catalog.btrim(au.email) <> ''
    GROUP BY pg_catalog.lower(pg_catalog.btrim(au.email))
    HAVING COUNT(*) > 1
  ) AS dup_auth;

  SELECT COUNT(*)
  INTO v_uuid_email_mismatches
  FROM auth.users AS au
  INNER JOIN public.users AS pu ON au.id = pu.id
  WHERE pg_catalog.lower(pg_catalog.btrim(COALESCE(au.email, '')))
     <> pg_catalog.lower(pg_catalog.btrim(COALESCE(pu.email, '')));

  SELECT COUNT(*)
  INTO v_null_auth_emails
  FROM auth.users AS au
  WHERE au.email IS NULL
     OR pg_catalog.btrim(au.email) = '';

  IF v_email_uuid_conflicts > 0
     OR v_duplicate_public_emails > 0
     OR v_duplicate_auth_emails > 0
     OR v_uuid_email_mismatches > 0
     OR v_null_auth_emails > 0 THEN
    RAISE EXCEPTION
      'Aborted migration: % email/UUID conflicts, % duplicate public.users emails, % duplicate auth.users emails, % same-UUID email mismatches, % null/blank auth emails.',
      v_email_uuid_conflicts,
      v_duplicate_public_emails,
      v_duplicate_auth_emails,
      v_uuid_email_mismatches,
      v_null_auth_emails;
  END IF;

  FOR v_unexpected_trigger IN
    SELECT t.tgname, n.nspname AS fn_schema, p.proname AS fn_name
    FROM pg_catalog.pg_trigger AS t
    INNER JOIN pg_catalog.pg_proc AS p ON p.oid = t.tgfoid
    INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE t.tgrelid = 'auth.users'::regclass
      AND NOT t.tgisinternal
      AND NOT (
        t.tgname = 'on_auth_user_created'
        AND n.nspname = 'public'
        AND p.proname = 'handle_auth_user_created'
      )
  LOOP
    RAISE EXCEPTION
      'Aborted migration: unexpected trigger "%" on auth.users calls "%.%()".',
      v_unexpected_trigger.tgname,
      v_unexpected_trigger.fn_schema,
      v_unexpected_trigger.fn_name;
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- PART 2: Profile Synchronization Trigger & Safe Backfill
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_auth_user_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text;
  v_full_name text;
BEGIN
  v_email := NULLIF(pg_catalog.btrim(COALESCE(NEW.email, '')), '');
  IF v_email IS NULL THEN
    RAISE EXCEPTION
      'Cannot sync auth user % without a non-empty email address (non-email auth providers are unsupported).',
      NEW.id;
  END IF;

  v_full_name := NULLIF(
    pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')),
    ''
  );

  INSERT INTO public.users (id, email, full_name)
  VALUES (NEW.id, v_email, v_full_name)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(
          NULLIF(pg_catalog.btrim(public.users.full_name), ''),
          EXCLUDED.full_name
        );

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_auth_user_created() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.handle_auth_user_created() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_created() FROM anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger AS t
    WHERE t.tgrelid = 'auth.users'::regclass
      AND NOT t.tgisinternal
      AND t.tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_auth_user_created();
  END IF;
END;
$$;

INSERT INTO public.users (id, email, full_name)
SELECT
  au.id,
  pg_catalog.btrim(au.email),
  NULLIF(
    pg_catalog.btrim(COALESCE(au.raw_user_meta_data ->> 'full_name', '')),
    ''
  )
FROM auth.users AS au
WHERE au.email IS NOT NULL
  AND pg_catalog.btrim(au.email) <> ''
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- PART 3: Secure public.users RLS, Table & Column Privileges, and Review Author RPC
-- ------------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon delete" ON public.users;
DROP POLICY IF EXISTS "Allow anon update" ON public.users;
DROP POLICY IF EXISTS "Allow anonymous users to insert users" ON public.users;
DROP POLICY IF EXISTS "Allow anonymous users to select users" ON public.users;

DROP POLICY IF EXISTS "Authenticated users can read own profile" ON public.users;
DROP POLICY IF EXISTS "Authenticated users can insert own profile" ON public.users;
DROP POLICY IF EXISTS "Authenticated users can update own profile" ON public.users;

REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
REVOKE ALL (id, email, full_name, avatar_url, created_at) ON TABLE public.users FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.users TO authenticated;
GRANT INSERT (id, email, full_name, avatar_url) ON TABLE public.users TO authenticated;
GRANT UPDATE (full_name, avatar_url) ON TABLE public.users TO authenticated;

CREATE POLICY "Authenticated users can read own profile"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

CREATE POLICY "Authenticated users can insert own profile"
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND pg_catalog.btrim(email) <> ''
    AND pg_catalog.lower(pg_catalog.btrim(email))
      = pg_catalog.lower(pg_catalog.btrim(COALESCE(auth.jwt() ->> 'email', '')))
  );

CREATE POLICY "Authenticated users can update own profile"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.get_public_review_authors(p_user_ids uuid[])
RETURNS TABLE (
  id uuid,
  full_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT
    pu.id,
    pu.full_name,
    pu.avatar_url
  FROM public.users AS pu
  INNER JOIN public.website_reviews AS wr
    ON wr.user_id = pu.id
  WHERE pu.id = ANY(COALESCE(p_user_ids, ARRAY[]::uuid[]))
    AND wr.status = 'published';
$$;

ALTER FUNCTION public.get_public_review_authors(uuid[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_public_review_authors(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_review_authors(uuid[]) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- PART 4: Strengthened Pre-Commit Security & Integrity Assertions
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  v_rls_enabled boolean;
  v_policy_names text[];
  v_anon_or_public_policies integer;
  v_col text;
  v_priv text;
  v_fn_owner name;
  v_fn_secdef boolean;
  v_fn_config text[];
  v_fn_acl aclitem[];
  v_trig_enabled char;
  v_trig_type smallint;
  v_trig_fn oid;
  v_rpc_owner name;
  v_rpc_secdef boolean;
  v_rpc_config text[];
  v_rpc_acl aclitem[];
  v_rpc_result text;
  v_rpc_def text;
  v_missing_profiles integer;
BEGIN
  -- 4a. RLS enabled
  SELECT c.relrowsecurity
  INTO v_rls_enabled
  FROM pg_catalog.pg_class AS c
  WHERE c.oid = 'public.users'::regclass;

  IF NOT COALESCE(v_rls_enabled, false) THEN
    RAISE EXCEPTION 'Assertion failed: RLS is not enabled on public.users';
  END IF;

  -- 4b. Exactly the 3 intended authenticated policies exist, and 0 anon/public policies exist
  SELECT ARRAY_AGG(pol.policyname::text ORDER BY pol.policyname)
  INTO v_policy_names
  FROM pg_catalog.pg_policies AS pol
  WHERE pol.schemaname = 'public'
    AND pol.tablename = 'users';

  IF v_policy_names IS DISTINCT FROM ARRAY[
    'Authenticated users can insert own profile',
    'Authenticated users can read own profile',
    'Authenticated users can update own profile'
  ]::text[] THEN
    RAISE EXCEPTION 'Assertion failed: unexpected public.users policies: %', v_policy_names;
  END IF;

  SELECT COUNT(*)
  INTO v_anon_or_public_policies
  FROM pg_catalog.pg_policies AS pol
  WHERE pol.schemaname = 'public'
    AND pol.tablename = 'users'
    AND ('anon' = ANY(pol.roles) OR 'public' = ANY(pol.roles));

  IF v_anon_or_public_policies > 0 THEN
    RAISE EXCEPTION 'Assertion failed: % anon/public RLS policies remain on public.users', v_anon_or_public_policies;
  END IF;

  -- 4c. anon has ZERO table or column privileges (SELECT, INSERT, UPDATE, REFERENCES, DELETE, TRUNCATE)
  FOREACH v_priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] LOOP
    IF has_table_privilege('anon', 'public.users', v_priv) THEN
      RAISE EXCEPTION 'Assertion failed: anon holds table privilege % on public.users', v_priv;
    END IF;
  END LOOP;

  FOREACH v_col IN ARRAY ARRAY['id', 'email', 'full_name', 'avatar_url', 'created_at'] LOOP
    FOREACH v_priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'REFERENCES'] LOOP
      IF has_column_privilege('anon', 'public.users', v_col, v_priv) THEN
        RAISE EXCEPTION 'Assertion failed: anon holds column privilege % on public.users.%', v_priv, v_col;
      END IF;
    END LOOP;
  END LOOP;

  -- 4d. authenticated cannot DELETE/TRUNCATE, cannot INSERT created_at, cannot UPDATE id/email/created_at
  IF has_table_privilege('authenticated', 'public.users', 'DELETE')
     OR has_table_privilege('authenticated', 'public.users', 'TRUNCATE') THEN
    RAISE EXCEPTION 'Assertion failed: authenticated holds DELETE or TRUNCATE on public.users';
  END IF;

  IF has_column_privilege('authenticated', 'public.users', 'created_at', 'INSERT') THEN
    RAISE EXCEPTION 'Assertion failed: authenticated can INSERT created_at on public.users';
  END IF;

  FOREACH v_col IN ARRAY ARRAY['id', 'email', 'full_name', 'avatar_url'] LOOP
    IF NOT has_column_privilege('authenticated', 'public.users', v_col, 'INSERT') THEN
      RAISE EXCEPTION 'Assertion failed: authenticated missing INSERT on public.users.%', v_col;
    END IF;
  END LOOP;

  FOREACH v_col IN ARRAY ARRAY['id', 'email', 'created_at'] LOOP
    IF has_column_privilege('authenticated', 'public.users', v_col, 'UPDATE') THEN
      RAISE EXCEPTION 'Assertion failed: authenticated can UPDATE protected column public.users.%', v_col;
    END IF;
  END LOOP;

  IF NOT has_column_privilege('authenticated', 'public.users', 'full_name', 'UPDATE')
     OR NOT has_column_privilege('authenticated', 'public.users', 'avatar_url', 'UPDATE') THEN
    RAISE EXCEPTION 'Assertion failed: authenticated missing UPDATE on full_name or avatar_url';
  END IF;

  -- 4e. Trigger function owner, SECURITY DEFINER, empty search_path, and EXECUTE restrictions
  SELECT pg_catalog.pg_get_userbyid(p.proowner), p.prosecdef, p.proconfig, p.proacl
  INTO v_fn_owner, v_fn_secdef, v_fn_config, v_fn_acl
  FROM pg_catalog.pg_proc AS p
  INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'handle_auth_user_created';

  IF v_fn_owner IS DISTINCT FROM 'postgres'
     OR NOT COALESCE(v_fn_secdef, false)
     OR v_fn_config IS NULL
     OR NOT (
       v_fn_config = ARRAY['search_path=']::text[]
       OR v_fn_config = ARRAY['search_path=""']::text[]
     ) THEN
    RAISE EXCEPTION 'Assertion failed: handle_auth_user_created() security attributes invalid (owner=%, secdef=%, config=%)',
      v_fn_owner, v_fn_secdef, v_fn_config;
  END IF;

  IF v_fn_acl IS NULL
     OR EXISTS (
       SELECT 1
       FROM pg_catalog.aclexplode(v_fn_acl) AS a
       WHERE a.grantee = 0
         AND a.privilege_type = 'EXECUTE'
     )
     OR has_function_privilege('anon', 'public.handle_auth_user_created()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.handle_auth_user_created()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Assertion failed: handle_auth_user_created() is executable by PUBLIC, anon, or authenticated';
  END IF;

  -- 4f. auth.users trigger is enabled, AFTER INSERT FOR EACH ROW (exact tgtype = 5), and targets handle_auth_user_created()
  SELECT t.tgenabled, t.tgtype, t.tgfoid
  INTO v_trig_enabled, v_trig_type, v_trig_fn
  FROM pg_catalog.pg_trigger AS t
  WHERE t.tgrelid = 'auth.users'::regclass
    AND NOT t.tgisinternal
    AND t.tgname = 'on_auth_user_created';

  IF v_trig_enabled IS DISTINCT FROM 'O'
     OR v_trig_type IS DISTINCT FROM 5
     OR v_trig_fn IS DISTINCT FROM 'public.handle_auth_user_created()'::regprocedure THEN
    RAISE EXCEPTION 'Assertion failed: on_auth_user_created trigger invalid (enabled=%, tgtype=%, tgfoid=%)',
      v_trig_enabled, v_trig_type, v_trig_fn;
  END IF;

  -- 4g. Public review author RPC owner, SECURITY DEFINER, empty search_path, return columns, and EXECUTE privileges
  SELECT
    pg_catalog.pg_get_userbyid(p.proowner),
    p.prosecdef,
    p.proconfig,
    p.proacl,
    pg_catalog.pg_get_function_result(p.oid),
    p.prosrc
  INTO v_rpc_owner, v_rpc_secdef, v_rpc_config, v_rpc_acl, v_rpc_result, v_rpc_def
  FROM pg_catalog.pg_proc AS p
  INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'get_public_review_authors';

  IF v_rpc_owner IS DISTINCT FROM 'postgres'
     OR NOT COALESCE(v_rpc_secdef, false)
     OR v_rpc_config IS NULL
     OR NOT (
       v_rpc_config = ARRAY['search_path=']::text[]
       OR v_rpc_config = ARRAY['search_path=""']::text[]
     )
     OR v_rpc_acl IS NULL
     OR EXISTS (
       SELECT 1
       FROM pg_catalog.aclexplode(v_rpc_acl) AS a
       WHERE a.grantee = 0
         AND a.privilege_type = 'EXECUTE'
     )
     OR NOT has_function_privilege('anon', 'public.get_public_review_authors(uuid[])', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.get_public_review_authors(uuid[])', 'EXECUTE')
     OR v_rpc_result IS NULL
     OR v_rpc_result ILIKE '%email%'
     OR v_rpc_result NOT ILIKE '%id uuid%'
     OR v_rpc_result NOT ILIKE '%full_name text%'
     OR v_rpc_result NOT ILIKE '%avatar_url text%'
     OR v_rpc_def NOT ILIKE '%published%' THEN
    RAISE EXCEPTION 'Assertion failed: get_public_review_authors() configuration, privileges, or signature invalid (owner=%, secdef=%, config=%, result=%)',
      v_rpc_owner, v_rpc_secdef, v_rpc_config, v_rpc_result;
  END IF;

  -- 4h. Zero missing profiles
  SELECT COUNT(*)
  INTO v_missing_profiles
  FROM auth.users AS au
  LEFT JOIN public.users AS pu ON pu.id = au.id
  WHERE pu.id IS NULL;

  IF v_missing_profiles > 0 THEN
    RAISE EXCEPTION 'Assertion failed: % auth.users accounts still lack public.users profiles', v_missing_profiles;
  END IF;
END;
$$;

COMMIT;
