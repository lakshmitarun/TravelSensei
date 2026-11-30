import { createServerClient } from "@supabase/ssr";
import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { ensurePublicUserProfile } from "@/lib/auth/profileSync";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const isRecoveryFlow =
    type === "recovery" || searchParams.get("next") === "/reset-password";
  const next = getSafeRedirectPath(
    searchParams.get("next"),
    isRecoveryFlow ? "/reset-password" : "/"
  );

  // Prepare redirect response upfront so Supabase SSR writes session cookies directly onto it
  const redirectResponse = NextResponse.redirect(new URL(next, request.url));
  redirectResponse.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            redirectResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  if (token_hash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });
    if (!error) {
      if (data?.user && !isRecoveryFlow) {
        await ensurePublicUserProfile(supabase, data.user);
      }
      return redirectResponse;
    }
    console.error("[Auth Confirm] verifyOtp failed:", error.status, error.code || error.message);
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data?.user && !isRecoveryFlow) {
        await ensurePublicUserProfile(supabase, data.user);
      }
      return redirectResponse;
    }
    console.error(
      "[Auth Confirm] exchangeCodeForSession failed:",
      error.status,
      error.code || error.message
    );
  }

  // Redirect with error state if confirmation/recovery failed or expired
  if (isRecoveryFlow) {
    return NextResponse.redirect(
      new URL("/reset-password?error=recovery_expired", request.url)
    );
  }

  return NextResponse.redirect(
    new URL("/login?error=verification_failed", request.url)
  );
}
