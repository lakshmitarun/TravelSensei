import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rateLimit";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`auth:forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many password reset requests. Please wait a few minutes before trying again."
      );
    }

    const body = await request.json().catch(() => null);
    const email = body?.email;

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { success: false, error: "Email is required." },
        { status: 400 }
      );
    }

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return NextResponse.json(
        { success: false, error: "Invalid email format." },
        { status: 400 }
      );
    }

    const originHeader =
      request.headers.get("origin") ||
      request.headers.get("referer") ||
      "http://localhost:3000";
    let safeOrigin = "http://localhost:3000";
    try {
      safeOrigin = new URL(originHeader).origin;
    } catch {
      safeOrigin = "http://localhost:3000";
    }

    const redirectTo = `${safeOrigin}/auth/confirm?next=/reset-password`;
    const supabase = await createClient();

    const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo,
    });

    if (error) {
      console.error("Supabase resetPasswordForEmail error:", error.message, error.status);
      if (error.message.toLowerCase().includes("rate limit") || error.status === 429) {
        return rateLimitResponse(
          60,
          "Too many password reset requests. Please wait a moment before trying again."
        );
      }
    }

    // Always return a generic 200 response to prevent email enumeration
    return NextResponse.json(
      {
        success: true,
        message:
          "If an account exists with this email, a password reset link has been sent. Please check your inbox and spam folder.",
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error("Unexpected error in forgot-password:", errorMessage);

    return NextResponse.json(
      { success: false, error: "An internal server error occurred." },
      { status: 500 }
    );
  }
}
