"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  AlertCircle,
  ArrowLeft,
  KeyRound,
} from "lucide-react";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isRecoveryExpired = searchParams?.get("error") === "recovery_expired";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(!isRecoveryExpired);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    isRecoveryExpired
      ? "This password reset link is invalid or has expired. Please request a new reset link."
      : null
  );

  useEffect(() => {
    if (isRecoveryExpired) {
      return;
    }

    let isMounted = true;

    async function verifyRecoverySession() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data?.success && data?.user) {
            setHasValidSession(true);
            setIsCheckingSession(false);
            return;
          }
        }
        if (isMounted) {
          setHasValidSession(false);
          setError(
            "Your password reset link is invalid or has expired. Please request a new reset link."
          );
        }
      } catch {
        if (isMounted) {
          setHasValidSession(false);
          setError("Unable to verify your reset session. Please request a new reset link.");
        }
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    }

    void verifyRecoverySession();

    return () => {
      isMounted = false;
    };
  }, [isRecoveryExpired]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError("Please enter a new password.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (!confirmPassword) {
      setError("Please confirm your new password.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        setError(
          data?.error ||
            data?.message ||
            "Failed to reset password. Your link may have expired."
        );
        if (response.status === 401) {
          setHasValidSession(false);
        }
        setIsLoading(false);
        return;
      }

      router.push("/login?reset=success");
      router.refresh();
    } catch {
      setError("A network error occurred. Please check your connection and try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Back to Login Link */}
      <div className="mb-6">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#071a1c]/70 hover:text-[#0f4c47] transition-colors py-1 px-2.5 rounded-xl hover:bg-[#071a1c]/5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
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
            Reset password
          </h1>
          <p className="text-xs sm:text-sm text-[#071a1c]/70 mt-1.5 max-w-xs">
            Choose a strong new password for your TravelSensei account.
          </p>
        </div>

        {/* Loading Session Check */}
        {isCheckingSession ? (
          <div className="py-8 flex flex-col items-center gap-3 text-xs font-semibold text-[#071a1c]/70">
            <Loader2 className="w-6 h-6 animate-spin text-[#0f4c47]" />
            <span>Verifying recovery session...</span>
          </div>
        ) : (
          <>
            {/* Error Alert */}
            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-900 text-xs sm:text-sm font-medium animate-in fade-in duration-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span className="flex-1 font-semibold">{error}</span>
              </div>
            )}

            {hasValidSession ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative z-10" noValidate>
                {/* New Password */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="reset-password"
                    className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#0f4c47]" />
                    <span>New Password</span>
                  </label>
                  <div className="relative">
                    <Input
                      id="reset-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading}
                      autoComplete="new-password"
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
                </div>

                {/* Confirm New Password */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="reset-confirm-password"
                    className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#0f4c47]" />
                    <span>Confirm New Password</span>
                  </label>
                  <div className="relative">
                    <Input
                      id="reset-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      placeholder="Re-enter your new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={isLoading}
                      autoComplete="new-password"
                      required
                      className="bg-[#f7f9f4] border-[#071a1c]/15 focus:bg-white text-sm h-11 pr-11 rounded-xl text-[#071a1c] placeholder:text-[#071a1c]/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      disabled={isLoading}
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                      aria-pressed={showConfirmPassword}
                      className="absolute right-0 top-0 bottom-0 px-3.5 flex items-center justify-center text-[#071a1c]/60 hover:text-[#071a1c] focus:outline-none transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4 text-[#071a1c]/60" />
                      ) : (
                        <Eye className="w-4 h-4 text-[#071a1c]/60" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 mt-2 bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#071a1c]" />
                      <span>Updating password...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4 text-[#071a1c]" />
                      <span>Update Password</span>
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <Link
                href="/forgot-password"
                className="w-full h-12 bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <span>Request New Reset Link</span>
              </Link>
            )}
          </>
        )}

        {/* Footer */}
        <div className="mt-6 pt-5 border-t border-[#071a1c]/10 text-center text-xs font-medium text-[#071a1c]/70 relative z-10">
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-bold text-[#0f4c47] hover:underline transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
