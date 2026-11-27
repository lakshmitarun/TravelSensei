"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Loader2,
  Mail,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Send,
} from "lucide-react";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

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

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: trimmedEmail }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        setError(
          data?.error ||
            data?.message ||
            "Unable to send password reset email. Please try again."
        );
        setIsLoading(false);
        return;
      }

      setSuccessMessage(
        data?.message ||
          "If an account exists with this email, a password reset link has been sent. Please check your inbox and spam folder."
      );
      setIsLoading(false);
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
            Forgot password?
          </h1>
          <p className="text-xs sm:text-sm text-[#071a1c]/70 mt-1.5 max-w-xs">
            Enter your email address and we&apos;ll send you a link to reset your password.
          </p>
        </div>

        {/* Success Alert */}
        {successMessage && (
          <div
            role="status"
            className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-900 text-xs sm:text-sm font-semibold animate-in fade-in duration-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span className="flex-1">{successMessage}</span>
          </div>
        )}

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

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative z-10" noValidate>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="forgot-email"
              className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5 text-[#0f4c47]" />
              <span>Email</span>
            </label>
            <Input
              id="forgot-email"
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

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 mt-2 bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#071a1c]" />
                <span>Sending reset link...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 text-[#071a1c]" />
                <span>Send Reset Link</span>
              </>
            )}
          </Button>
        </form>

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
