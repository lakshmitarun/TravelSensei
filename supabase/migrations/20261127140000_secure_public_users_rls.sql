-- Migration: Secure public.users Row-Level Security (RLS), column-level privileges,
-- and narrowly scoped public review author lookup RPC.
-- IMPORTANT: Execute 20261127103000_sync_auth_users_to_public_users.sql FIRST,
-- then execute this migration in Supabase SQL Editor.

BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE;

-- 1. Ensure RLS is enabled on public.users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 2. Remove all four unrestricted anonymous policies
DROP POLICY IF EXISTS "Allow anon delete" ON public.users;
DROP POLICY IF EXISTS "Allow anon update" ON public.users;
DROP POLICY IF EXISTS "Allow anonymous users to insert users" ON public.users;
DROP POLICY IF EXISTS "Allow anonymous users to select users" ON public.users;

DROP POLICY IF EXISTS "Authenticated users can read own profile" ON public.users;
DROP POLICY IF EXISTS "Authenticated users can insert own profile" ON public.users;
DROP POLICY IF EXISTS "Authenticated users can update own profile" ON public.users;

-- 3. Restrict table and column privileges for anon and authenticated roles
-- anon receives ZERO table or column privileges on public.users.
-- authenticated receives SELECT, column-scoped INSERT (id, email, full_name, avatar_url),
-- and column-scoped UPDATE (full_name, avatar_url), protecting created_at and identity fields.
REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
REVOKE ALL (id, email, full_name, avatar_url, created_at) ON TABLE public.users FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.users TO authenticated;
GRANT INSERT (id, email, full_name, avatar_url) ON TABLE public.users TO authenticated;
GRANT UPDATE (full_name, avatar_url) ON TABLE public.users TO authenticated;

-- 4. Strict RLS policies on public.users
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

-- 5. Narrowly scoped public review author lookup RPC (never exposes email or created_at)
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

COMMIT;
