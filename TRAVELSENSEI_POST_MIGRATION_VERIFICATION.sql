-- ==============================================================================
-- TravelSensei — Read-Only Post-Migration Verification Queries
-- Run in Supabase SQL Editor after executing TRAVELSENSEI_FINAL_DATABASE_MIGRATION.sql
-- ==============================================================================

-- 1. Confirm RLS is enabled on public.users
SELECT relname, relrowsecurity, relforcerowsecurity
FROM pg_class
WHERE oid = 'public.users'::regclass;

-- 2. Confirm only the 3 authenticated policies exist on public.users (0 anon/public policies)
SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users'
ORDER BY policyname;

-- 3. Confirm effective table privileges for anon (all false) and authenticated
SELECT
  has_table_privilege('anon', 'public.users', 'SELECT') AS anon_select,
  has_table_privilege('anon', 'public.users', 'INSERT') AS anon_insert,
  has_table_privilege('anon', 'public.users', 'UPDATE') AS anon_update,
  has_table_privilege('anon', 'public.users', 'DELETE') AS anon_delete,
  has_table_privilege('anon', 'public.users', 'TRUNCATE') AS anon_truncate,
  has_table_privilege('authenticated', 'public.users', 'SELECT') AS auth_select,
  has_table_privilege('authenticated', 'public.users', 'DELETE') AS auth_delete,
  has_table_privilege('authenticated', 'public.users', 'TRUNCATE') AS auth_truncate;

-- 4. Confirm column-level INSERT privileges (id, email, full_name, avatar_url = true; created_at = false)
SELECT
  has_column_privilege('authenticated', 'public.users', 'id', 'INSERT') AS auth_ins_id,
  has_column_privilege('authenticated', 'public.users', 'email', 'INSERT') AS auth_ins_email,
  has_column_privilege('authenticated', 'public.users', 'full_name', 'INSERT') AS auth_ins_full_name,
  has_column_privilege('authenticated', 'public.users', 'avatar_url', 'INSERT') AS auth_ins_avatar_url,
  has_column_privilege('authenticated', 'public.users', 'created_at', 'INSERT') AS auth_ins_created_at;

-- 5. Confirm column-level UPDATE privileges (only full_name & avatar_url true for authenticated)
SELECT
  has_column_privilege('authenticated', 'public.users', 'id', 'UPDATE') AS auth_upd_id,
  has_column_privilege('authenticated', 'public.users', 'email', 'UPDATE') AS auth_upd_email,
  has_column_privilege('authenticated', 'public.users', 'created_at', 'UPDATE') AS auth_upd_created_at,
  has_column_privilege('authenticated', 'public.users', 'full_name', 'UPDATE') AS auth_upd_full_name,
  has_column_privilege('authenticated', 'public.users', 'avatar_url', 'UPDATE') AS auth_upd_avatar_url;

-- 6. Confirm anon has ZERO column privileges on public.users
SELECT grantee, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'users' AND grantee = 'anon';

-- 7. Confirm trigger and trigger function configuration & privileges (exact tgtype = 5, aclexplode PUBLIC check)
SELECT
  tgname,
  tgenabled,
  tgtype,
  tgfoid = 'public.handle_auth_user_created()'::regprocedure AS targets_sync_fn,
  pg_get_triggerdef(oid)
FROM pg_trigger
WHERE tgrelid = 'auth.users'::regclass AND NOT tgisinternal;

SELECT
  p.proname,
  pg_get_userbyid(p.proowner) AS owner,
  p.prosecdef,
  p.proconfig,
  (
    p.proacl IS NULL OR EXISTS (
      SELECT 1 FROM aclexplode(p.proacl) a
      WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
    )
  ) AS public_exec,
  has_function_privilege('anon', 'public.handle_auth_user_created()', 'EXECUTE') AS anon_exec,
  has_function_privilege('authenticated', 'public.handle_auth_user_created()', 'EXECUTE') AS auth_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'handle_auth_user_created';

-- 8. Confirm get_public_review_authors RPC owner, SECURITY DEFINER, empty search_path, return columns, and privileges
SELECT
  p.proname,
  pg_get_userbyid(p.proowner) AS owner,
  p.prosecdef,
  p.proconfig,
  pg_get_function_result(p.oid) AS return_columns,
  (
    p.proacl IS NULL OR EXISTS (
      SELECT 1 FROM aclexplode(p.proacl) a
      WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
    )
  ) AS public_exec,
  has_function_privilege('anon', 'public.get_public_review_authors(uuid[])', 'EXECUTE') AS anon_exec,
  has_function_privilege('authenticated', 'public.get_public_review_authors(uuid[])', 'EXECUTE') AS auth_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'get_public_review_authors';

-- 9. Confirm 0 auth.users accounts are missing a public.users profile
SELECT COUNT(*) AS remaining_missing_profiles
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL;
