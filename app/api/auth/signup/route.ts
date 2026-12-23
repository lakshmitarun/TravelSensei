import { NextResponse } from "next/server";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ensurePublicUserProfile } from "@/lib/auth/profileSync";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rateLimit";
import { getTrustedAppOrigin } from "@/lib/auth/origin";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`auth:signup:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many signup attempts. Please wait a few minutes before trying again."
      );
    }

    const body = await request.json();
    const { email, password, full_name } = body;

    // 1. Input validations
    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Email is required.",
        },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email format.",
        },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        {
          success: false,
          error: "Password is required.",
        },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        {
          success: false,
          error: "Password must be at least 6 characters long.",
        },
        { status: 400 }
      );
    }

    if (!full_name || typeof full_name !== "string" || !full_name.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Full name is required.",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const redirectUrl = `${getTrustedAppOrigin(request)}/auth/confirm`;

    // 2. Register user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: full_name.trim(),
        },
        emailRedirectTo: redirectUrl,
      },
    });

    if (authError) {
      console.error("Supabase auth signUp error:", authError.message, "status:", authError.status, "code:", authError.code);

      if (isAuthRetryableFetchError(authError) || authError.status === 0 || (authError.status ?? 0) >= 500) {
        return NextResponse.json(
          { success: false, error: "Registration service is temporarily unavailable. Please try again shortly." },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }

      if (
        authError.message.includes("already registered") ||
        authError.message.includes("already exists") ||
        authError.status === 422
      ) {
        // Generic response prevents email enumeration while preserving confirmation UX
        return NextResponse.json(
          {
            success: true,
            requireConfirmation: true,
            message:
              "If this email is eligible, a confirmation link has been sent. Please check your inbox and spam folder, or sign in if you already have an account.",
          },
          { status: 200 }
        );
      }

      if (authError.message.includes("rate limit") || authError.status === 429) {
        return NextResponse.json(
          {
            success: false,
            error: "Signup rate limit exceeded. Please wait a moment and try again.",
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: authError.message || "Failed to sign up user.",
        },
        { status: 400 }
      );
    }

    if (!authData.user) {
      return NextResponse.json(
        {
          success: false,
          error: "Registration failed. No user returned.",
        },
        { status: 500 }
      );
    }

    // Supabase Auth returns an obfuscated user with empty identities[] when the email already exists.
    // Return a generic 200 response without writing to public.users to prevent email enumeration and UUID conflicts.
    if (Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
      return NextResponse.json(
        {
          success: true,
          requireConfirmation: true,
          message:
            "If this email is eligible, a confirmation link has been sent. Please check your inbox and spam folder, or sign in if you already have an account.",
        },
        { status: 200 }
      );
    }

    const authUserId = authData.user.id;
    const userEmail = authData.user.email || email.trim();

    // 3. Synchronize user profile into public.users when an authenticated session exists.
    // When email confirmation is pending (session === null), the auth.users database trigger
    // (on_auth_user_created) creates the profile securely without requiring anonymous INSERT on public.users.
    if (authData.session) {
      await ensurePublicUserProfile(supabase, authData.user, full_name.trim());
    }

    return NextResponse.json(
      {
        success: true,
        message: "User registered successfully.",
        requireConfirmation: !authData.session,
        user: {
          id: authUserId,
          email: userEmail,
          full_name: full_name.trim(),
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown error";

    console.error("Unexpected error during signup:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        error: "An internal server error occurred.",
      },
      { status: 500 }
    );
  }
}
