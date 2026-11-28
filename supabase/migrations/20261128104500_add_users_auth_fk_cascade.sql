-- Migration: Enforce account deletion lifecycle between auth.users and public.users
-- Adds FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE so deleting a user
-- from Supabase Auth automatically removes their public.users profile without leaving
-- orphaned rows that block re-registration with the same email.
--
-- IMPORTANT: Execute manually in Supabase SQL Editor after review.
-- Does NOT modify previously applied migrations or delete any existing user data.

BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE;

-- 1. Preflight checks: orphan guard, conflicting constraint guard, and safe FK creation
DO $$
DECLARE
  v_orphaned_users integer := 0;
  v_users_id_attnum smallint;
  v_auth_id_attnum smallint;
  v_conflict record;
  v_exact_fk_count integer := 0;
BEGIN
  -- 1a. Abort safely if any orphaned public.users rows exist
  SELECT COUNT(*)
  INTO v_orphaned_users
  FROM public.users AS pu
  WHERE NOT EXISTS (
    SELECT 1
    FROM auth.users AS au
    WHERE au.id = pu.id
  );

  IF v_orphaned_users > 0 THEN
    RAISE EXCEPTION
      'Aborted migration: % orphaned public.users row(s) exist without matching auth.users records. Inspect and clean up manually before adding FOREIGN KEY ON DELETE CASCADE.',
      v_orphaned_users;
  END IF;

  -- 1b. Resolve exact attnum for public.users(id) and auth.users(id)
  SELECT a.attnum
  INTO v_users_id_attnum
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = 'public.users'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  SELECT a.attnum
  INTO v_auth_id_attnum
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = 'auth.users'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  IF v_users_id_attnum IS NULL OR v_auth_id_attnum IS NULL THEN
    RAISE EXCEPTION 'Aborted migration: could not resolve id column attnum on public.users or auth.users';
  END IF;

  -- 1c. Abort safely if a conflicting foreign key or conflicting users_id_fkey constraint exists
  FOR v_conflict IN
    SELECT c.conname, c.contype, c.confrelid::regclass AS ref_table, c.conkey, c.confkey, c.confdeltype, c.convalidated
    FROM pg_catalog.pg_constraint AS c
    WHERE c.conrelid = 'public.users'::regclass
      AND (
        (
          c.contype = 'f'
          AND (
            c.confrelid IS DISTINCT FROM 'auth.users'::regclass
            OR c.conkey IS DISTINCT FROM ARRAY[v_users_id_attnum]
            OR c.confkey IS DISTINCT FROM ARRAY[v_auth_id_attnum]
            OR c.confdeltype IS DISTINCT FROM 'c'
            OR NOT c.convalidated
          )
        )
        OR (
          c.conname = 'users_id_fkey'
          AND c.contype <> 'f'
        )
      )
  LOOP
    RAISE EXCEPTION
      'Aborted migration: conflicting constraint "%" (type=%, ref=%, conkey=%, confkey=%, deltype=%, validated=%) on public.users.',
      v_conflict.conname,
      v_conflict.contype,
      v_conflict.ref_table,
      v_conflict.conkey,
      v_conflict.confkey,
      v_conflict.confdeltype,
      v_conflict.convalidated;
  END LOOP;

  -- 1d. Add exact FK if not already present
  SELECT COUNT(*)
  INTO v_exact_fk_count
  FROM pg_catalog.pg_constraint AS c
  WHERE c.conrelid = 'public.users'::regclass
    AND c.confrelid = 'auth.users'::regclass
    AND c.contype = 'f'
    AND c.conkey = ARRAY[v_users_id_attnum]
    AND c.confkey = ARRAY[v_auth_id_attnum];

  IF v_exact_fk_count = 0 THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_id_fkey
      FOREIGN KEY (id)
      REFERENCES auth.users(id)
      ON DELETE CASCADE;
  END IF;
END;
$$;

-- 2. Post-change assertion: verify exact single validated ON DELETE CASCADE FK
DO $$
DECLARE
  v_users_id_attnum smallint;
  v_auth_id_attnum smallint;
  v_fk_count integer := 0;
  v_all_validated boolean := false;
  v_del_types text[];
BEGIN
  SELECT a.attnum
  INTO v_users_id_attnum
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = 'public.users'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  SELECT a.attnum
  INTO v_auth_id_attnum
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = 'auth.users'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  SELECT
    COUNT(*),
    COALESCE(BOOL_AND(c.convalidated), false),
    ARRAY_AGG(c.confdeltype::text)
  INTO v_fk_count, v_all_validated, v_del_types
  FROM pg_catalog.pg_constraint AS c
  WHERE c.conrelid = 'public.users'::regclass
    AND c.confrelid = 'auth.users'::regclass
    AND c.contype = 'f'
    AND c.conkey = ARRAY[v_users_id_attnum]
    AND c.confkey = ARRAY[v_auth_id_attnum];

  IF v_fk_count <> 1
     OR NOT v_all_validated
     OR v_del_types IS DISTINCT FROM ARRAY['c']::text[] THEN
    RAISE EXCEPTION
      'Assertion failed: public.users(id) -> auth.users(id) FK invalid (count=%, validated=%, del_types=%)',
      v_fk_count,
      v_all_validated,
      v_del_types;
  END IF;
END;
$$;

COMMIT;
