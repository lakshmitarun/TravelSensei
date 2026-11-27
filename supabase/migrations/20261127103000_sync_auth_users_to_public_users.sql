-- Migration: Hardened idempotent auth.users -> public.users profile sync trigger and backfill
-- Execute manually in Supabase SQL Editor after running the read-only pre-migration audit queries.
-- Note: TravelSensei supports email-based authentication only; non-email auth providers with NULL/blank
-- email are explicitly rejected so auth accounts are never created without a required public.users profile.

BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE;

-- 1. Pre-flight conflict, integrity, and existing-trigger safeguards
-- Aborts safely and rolls back the entire transaction if any conflict or unexpected trigger exists.
DO $$
DECLARE
  v_email_uuid_conflicts integer := 0;
  v_duplicate_public_emails integer := 0;
  v_duplicate_auth_emails integer := 0;
  v_uuid_email_mismatches integer := 0;
  v_null_auth_emails integer := 0;
  v_unexpected_trigger record;
BEGIN
  -- 1a. Detect conflicting email/UUID pairs across auth.users and public.users
  SELECT COUNT(*)
  INTO v_email_uuid_conflicts
  FROM auth.users AS au
  INNER JOIN public.users AS pu
    ON pg_catalog.lower(pg_catalog.btrim(au.email)) = pg_catalog.lower(pg_catalog.btrim(pu.email))
  WHERE au.id <> pu.id
    AND au.email IS NOT NULL
    AND pu.email IS NOT NULL;

  -- 1b. Detect case-insensitive duplicate emails in public.users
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

  -- 1c. Detect case-insensitive duplicate emails in auth.users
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

  -- 1d. Detect email mismatches where UUID matches between auth.users and public.users
  SELECT COUNT(*)
  INTO v_uuid_email_mismatches
  FROM auth.users AS au
  INNER JOIN public.users AS pu ON au.id = pu.id
  WHERE pg_catalog.lower(pg_catalog.btrim(COALESCE(au.email, '')))
     <> pg_catalog.lower(pg_catalog.btrim(COALESCE(pu.email, '')));

  -- 1e. Detect auth.users rows with NULL or blank email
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
      'Aborted auth-to-public user sync migration: % email/UUID conflicts, % duplicate public.users emails, % duplicate auth.users emails, % same-UUID email mismatches, % null/blank auth emails.',
      v_email_uuid_conflicts,
      v_duplicate_public_emails,
      v_duplicate_auth_emails,
      v_uuid_email_mismatches,
      v_null_auth_emails;
  END IF;

  -- 1f. Safeguard: do not silently overwrite any existing unrelated trigger on auth.users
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
      'Aborted migration: existing trigger "%" on auth.users calls "%.%()". Inspect and reconcile manually before proceeding.',
      v_unexpected_trigger.tgname,
      v_unexpected_trigger.fn_schema,
      v_unexpected_trigger.fn_name;
  END LOOP;
END;
$$;

-- 2. Hardened SECURITY DEFINER trigger function
-- Never assigns admin privileges; preserves existing profile fields; does not swallow integrity errors.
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

-- Restrict owner and execution privileges on trigger function
ALTER FUNCTION public.handle_auth_user_created() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.handle_auth_user_created() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_created() FROM anon, authenticated;

-- 3. Attach trigger to auth.users only if not already attached (safe idempotent creation)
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

-- 4. Safe, idempotent backfill for existing auth.users missing from public.users
-- Preserves all existing public.users profiles, names, roles, trips, and reviews.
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

COMMIT;
