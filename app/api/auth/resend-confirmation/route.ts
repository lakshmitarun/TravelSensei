import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rateLimit";
import { getTrustedAppOrigin } from "@/lib/auth/origin";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`auth:resend:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many requests. Please wait a moment before requesting another email."
      );
    }

    const body = await request.json();
    const { email } = body;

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

    const redirectUrl = `${getTrustedAppOrigin(request)}/auth/confirm`;
    const supabase = await createClient();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: {
        emailRedirectTo: redirectUrl,
      },
    });

    if (error) {
      console.error("Supabase resend confirmation error:", error.message, error.status);

      if (error.message.toLowerCase().includes("rate limit") || error.status === 429) {
        return NextResponse.json(
          {
            success: false,
            error: "Too many requests. Please wait a moment before requesting another email.",
          },
          { status: 429 }
        );
      }
    }

    // Generic 200 prevents email enumeration for non-rate-limit cases
    return NextResponse.json(
      {
        success: true,
        message:
          "If an unconfirmed account exists for this email, a confirmation link has been sent! Please check your inbox and spam folder.",
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown error";

    console.error("Unexpected error resending confirmation email:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        error: "An internal server error occurred.",
      },
      { status: 500 }
    );
  }
}
