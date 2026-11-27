import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Idempotently ensures a corresponding row exists in public.users for an authenticated auth.users record.
 * Never throws on duplicate conflicts and never logs secrets or tokens.
 */
export async function ensurePublicUserProfile(
  supabase: SupabaseClient,
  user: User,
  fallbackFullName?: string | null
): Promise<{ fullName: string | null }> {
  const metadataName =
    typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : null;
  const resolvedFallbackName = fallbackFullName?.trim() || metadataName;

  try {
    const { data: existing, error: selectError } = await supabase
      .from("users")
      .select("id, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (selectError) {
      console.error("[Profile Sync] Select error:", selectError.code || "unknown", selectError.message);
    }

    if (existing) {
      return { fullName: existing.full_name || resolvedFallbackName };
    }

    const userEmail = user.email || "";
    if (!userEmail) {
      return { fullName: resolvedFallbackName };
    }

    const { error: insertError } = await supabase.from("users").insert({
      id: user.id,
      email: userEmail,
      full_name: resolvedFallbackName,
    });

    if (insertError && insertError.code !== "23505") {
      console.error("[Profile Sync] Insert error:", insertError.code || "unknown", insertError.message);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("[Profile Sync] Unexpected error:", msg);
  }

  return { fullName: resolvedFallbackName };
}
