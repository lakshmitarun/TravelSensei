import { NextResponse } from "next/server";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ensurePublicUserProfile } from "@/lib/auth/profileSync";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rateLimit";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`auth:login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many login attempts. Please wait a few minutes before trying again."
      );
    }

    const body = await request.json();
    const { email, password } = body;

    // 1. Validation
    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Email is required",
        },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email format",
        },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Password is required",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 2. Perform Supabase Auth Sign In
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

    if (authError || !authData.user) {
      if (authError && (isAuthRetryableFetchError(authError) || authError.status === 0 || (authError.status ?? 0) >= 500)) {
        return NextResponse.json(
          { success: false, message: "Sign-in service is temporarily unavailable. Please try again shortly." },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }

      if (authError?.message?.toLowerCase().includes("email not confirmed")) {
        return NextResponse.json(
          {
            success: false,
            message: "Email not confirmed. Please check your email to confirm your account.",
            emailNotConfirmed: true,
          },
          { status: 401 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: "Invalid email or password",
        },
        { status: 401 }
      );
    }

    const authUserId = authData.user.id;
    const userEmail = authData.user.email || email.trim();

    // 3. Ensure public.users profile exists and resolve full_name
    const { fullName: resolvedName } = await ensurePublicUserProfile(
      supabase,
      authData.user
    );

    return NextResponse.json(
      {
        success: true,
        message: "Login successful",
        user: {
          id: authUserId,
          email: userEmail,
          full_name: resolvedName,
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown error";

    console.error("Unexpected error during login:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        message: "An internal server error occurred",
      },
      { status: 500 }
    );
  }
}
