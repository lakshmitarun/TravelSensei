import { createClient } from "@/lib/supabase/server";
import { ensurePublicUserProfile } from "@/lib/auth/profileSync";

export interface AuthUser {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  created_at?: string;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface ServerAuthState {
  status: Exclude<AuthStatus, "loading">;
  user: AuthUser | null;
}

/**
 * Resolves the current user's session strictly on the server via supabase.auth.getUser().
 * Used by RootLayout to hydrate AuthProvider with zero initial client flicker.
 */
export async function getInitialServerAuthState(): Promise<ServerAuthState> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { status: "unauthenticated", user: null };
    }

    const { data: publicUser } = await supabase
      .from("users")
      .select("id, email, full_name, avatar_url, created_at")
      .eq("id", user.id)
      .maybeSingle();

    // Only sync if missing; avoid redundant DB writes when profile already exists
    if (!publicUser) {
      await ensurePublicUserProfile(supabase, user);
    }

    return {
      status: "authenticated",
      user: {
        id: user.id,
        email: publicUser?.email || user.email || "",
        full_name: publicUser?.full_name || user.user_metadata?.full_name || null,
        avatar_url: publicUser?.avatar_url || null,
        created_at: publicUser?.created_at || user.created_at,
      },
    };
  } catch {
    return { status: "unauthenticated", user: null };
  }
}
