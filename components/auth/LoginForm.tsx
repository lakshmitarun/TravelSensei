"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSafeRedirectPath } from "@/lib/auth/redirect";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const verificationFailed = searchParams?.get("error") === "verification_failed";
  const isConfirmed = searchParams?.get("confirmed") === "true";
  const isPasswordReset = searchParams?.get("reset") === "success";

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    verificationFailed
      ? "Email verification link was invalid or expired. Please sign in or request a new confirmation email."
      : null
  );
  const [bannerNotice] = useState<string | null>(() => {
    if (isPasswordReset) {
      return "Password updated successfully! You can now sign in with your new password.";
    }
    if (isConfirmed) {
      return "Email verified successfully! You can now sign in to your account.";
    }
    return null;
  });
  const [showResendOption, setShowResendOption] = useState(verificationFailed);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setShowResendOption(false);
    setResendSuccess(null);

    // Client-side validation
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        const errorMsg =
          data?.message ||
          data?.error ||
          (response.status === 401
            ? "Invalid email or password."
            : "Sign in failed. Please check your credentials and try again.");

        setError(errorMsg);

        if (
          errorMsg.toLowerCase().includes("email not confirmed") ||
          data?.emailNotConfirmed
        ) {
          setShowResendOption(true);
        }

        setIsLoading(false);
        return;
      }

      // Verify session via /api/auth/me
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (!meRes.ok) {
          console.warn("Session confirmation returned status:", meRes.status);
        }
      } catch (err) {
        console.warn("Failed session confirmation check:", err);
      }

      // Full navigation to preserved destination (if safe) or homepage "/" by default
      // Ensures Next.js Client Router Cache is refreshed with the new session cookies
      const targetPath = getSafeRedirectPath(searchParams?.get("redirect"), "/");
      window.location.assign(targetPath);
    } catch (err: unknown) {
      setError("A network error occurred. Please check your connection and try again.");
      setIsLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = email.trim();
    if (!targetEmail || resendLoading) return;
    setResendLoading(true);
    setResendSuccess(null);

    try {
      const res = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to resend confirmation email.");
      } else {
        setResendSuccess("Confirmation email sent! Please check your inbox and spam folder.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Back to Home Link */}
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#071a1c]/70 hover:text-[#0f4c47] transition-colors py-1 px-2.5 rounded-xl hover:bg-[#071a1c]/5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to TravelSensei</span>
        </Link>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-3xl border border-[#071a1c]/10 shadow-2xl p-7 sm:p-9 relative overflow-hidden">
        {/* Decorative corner glow */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#9ce062]/10 rounded-full blur-2xl pointer-events-none"></div>

        {/* Brand & Heading */}
        <div className="flex flex-col items-center text-center mb-7 relative z-10">
          <Link href="/" className="mb-4 hover:opacity-95 transition-opacity">
            <TravelSenseiLogo className="h-10" />
          </Link>
          <h1 className="font-serif text-3xl font-bold text-[#071a1c] tracking-tight">
            Welcome back
          </h1>
          <p className="text-xs sm:text-sm text-[#071a1c]/70 mt-1.5 max-w-xs">
            Sign in to continue planning your next journey.
          </p>
        </div>

        {/* Notice Banner */}
        {bannerNotice && (
          <div
            role="status"
            className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-900 text-xs sm:text-sm font-semibold animate-in fade-in duration-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span className="flex-1">{bannerNotice}</span>
          </div>
        )}

        {/* Resend Confirmation Success */}
        {resendSuccess && (
          <div
            role="status"
            className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-900 text-xs sm:text-sm font-semibold animate-in fade-in duration-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span className="flex-1">{resendSuccess}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col gap-2 text-rose-900 text-xs sm:text-sm font-medium animate-in fade-in duration-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span className="flex-1 font-semibold">{error}</span>
            </div>

            {showResendOption && (
              <Button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resendLoading || !email.trim()}
                variant="outline"
                className="mt-1 w-full h-8 text-xs font-bold border-rose-300 text-rose-800 hover:bg-rose-100 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {resendLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>
                  {email.trim()
                    ? `Resend confirmation email to ${email.trim()}`
                    : "Enter your email below, then click to resend confirmation"}
                </span>
              </Button>
            )}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative z-10" noValidate>
          {/* Email Field */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5 text-[#0f4c47]" />
              <span>Email</span>
            </label>
            <Input
              id="login-email"
              type="email"
              name="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              autoComplete="email"
              required
              className="bg-[#f7f9f4] border-[#071a1c]/15 focus:bg-white text-sm h-11 rounded-xl text-[#071a1c] placeholder:text-[#071a1c]/40"
            />
          </div>

          {/* Password Field */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-[#0f4c47]" />
                <span>Password</span>
              </label>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                autoComplete="current-password"
                required
                className="bg-[#f7f9f4] border-[#071a1c]/15 focus:bg-white text-sm h-11 pr-11 rounded-xl text-[#071a1c] placeholder:text-[#071a1c]/40"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-0 top-0 bottom-0 px-3.5 flex items-center justify-center text-[#071a1c]/60 hover:text-[#071a1c] focus:outline-none transition-colors disabled:opacity-50 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4 text-[#071a1c]/60" />
                ) : (
                  <Eye className="w-4 h-4 text-[#071a1c]/60" />
                )}
              </button>
            </div>
            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-bold text-[#0f4c47] hover:underline transition-colors"
              >
                Forgot Password?
              </Link>
            </div>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 mt-2 bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#071a1c]" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </Button>
        </form>

        {/* Footer / Link to Signup */}
        <div className="mt-6 pt-5 border-t border-[#071a1c]/10 text-center text-xs font-medium text-[#071a1c]/70 relative z-10">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-bold text-[#0f4c47] hover:underline transition-colors"
          >
            Create one
          </Link>
        </div>
      </div>
    </div>
  );
}
