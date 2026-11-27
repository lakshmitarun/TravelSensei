import type { User } from "@supabase/supabase-js";

/**
 * Verifies administrator privileges using strictly trusted Supabase Auth `app_metadata.role`.
 * Matches the database RLS policy: `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`.
 *
 * Never trusts `user_metadata` or any frontend-supplied role.
 */
export function isAdminUser(user: User | null | undefined): boolean {
  if (!user) return false;

  const appMeta = user.app_metadata;
  if (!appMeta || typeof appMeta !== "object") {
    return false;
  }

  return appMeta.role === "admin";
}
