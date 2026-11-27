"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Send,
  RefreshCw,
} from "lucide-react";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SignupForm() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showExistingResend, setShowExistingResend] = useState(false);

  // Email confirmation state
  const [isConfirmationSent, setIsConfirmationSent] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setShowExistingResend(false);
    setResendStatus(null);
    setResendError(null);

    // 1. Client-side validation
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }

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
      setError("Please enter a password.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (!confirmPassword) {
      setError("Please confirm your password.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: trimmedName,
          email: trimmedEmail,
          password,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        if (response.status === 429) {
          setError("Signup rate limit reached. Please wait a moment and try again.");
        } else {
          setError(data?.error || data?.message || "Failed to create account. Please try again.");
        }
        setIsLoading(false);
        return;
      }

      // 2. If email confirmation is NOT required and session was immediately established
      if (!data?.requireConfirmation) {
        try {
          const meRes = await fetch("/api/auth/me");
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData?.success && meData?.user) {
              router.push("/");
              router.refresh();
              return;
            }
          }
        } catch (err) {
          console.warn("Session check after signup:", err);
        }
      }

      // 3. Show the dedicated Email Confirmation UI with resend cooldown
      setIsConfirmationSent(true);
      setResendCooldown(60);
      setIsLoading(false);
    } catch (err: unknown) {
      setError("A network error occurred. Please check your connection and try again.");
      setIsLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim() || resendLoading || resendCooldown > 0) return;
    setResendLoading(true);
    setResendStatus(null);
    setResendError(null);

    try {
      const res = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        setResendError(
          data?.error || "Failed to resend confirmation email. Please wait a moment."
        );
      } else {
        setResendStatus(
          data?.message || "Confirmation email resent! Please check your inbox and spam."
        );
        setResendCooldown(60);
      }
    } catch {
      setResendError("Network error. Please try again.");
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
        <div className="flex flex-col items-center text-center mb-6 relative z-10">
          <Link href="/" className="mb-3 hover:opacity-95 transition-opacity">
            <TravelSenseiLogo className="h-10" />
          </Link>
          <h1 className="font-serif text-3xl font-bold text-[#071a1c] tracking-tight">
            {isConfirmationSent ? "Check your email" : "Create your account"}
          </h1>
          <p className="text-xs sm:text-sm text-[#071a1c]/70 mt-1.5 max-w-xs">
            {isConfirmationSent
              ? "We sent a confirmation link to activate your account."
              : "Start planning personalized trips with AI."}
          </p>
        </div>

        {/* --- CONFIRMATION SENT VIEW --- */}
        {isConfirmationSent ? (
          <div className="flex flex-col items-center text-center gap-5 animate-in fade-in zoom-in-95 duration-200 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-md">
              <Mail className="w-8 h-8 text-[#9ce062]" />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs sm:text-sm text-[#071a1c] font-medium leading-relaxed">
                A verification email was sent to:
                <br />
                <span className="font-bold text-[#0f4c47] break-all">{email}</span>
              </p>
              <p className="text-xs text-[#071a1c]/70 leading-relaxed">
                Click the confirmation link inside the email to activate your account and start planning trips.
              </p>
            </div>

            {/* Resend Status Notifications */}
            {resendStatus && (
              <div className="w-full p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 text-left">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{resendStatus}</span>
              </div>
            )}

            {resendError && (
              <div className="w-full p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-center gap-2 text-left">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{resendError}</span>
              </div>
            )}

            <div className="w-full flex flex-col gap-2.5 pt-2">
              <Button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resendLoading || resendCooldown > 0}
                variant="outline"
                className="w-full h-11 text-xs sm:text-sm font-bold border-[#071a1c]/20 text-[#071a1c] hover:bg-[#071a1c]/5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {resendLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending email...</span>
                  </>
                ) : resendCooldown > 0 ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Resend in {resendCooldown}s</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Resend Confirmation Email</span>
                  </>
                )}
              </Button>

              <Link
                href="/login"
                className="w-full h-11 rounded-xl bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-xs sm:text-sm shadow-md flex items-center justify-center transition-all cursor-pointer"
              >
                Back to Sign In
              </Link>
            </div>

            <div className="pt-2 text-xs text-[#071a1c]/70 flex items-center justify-center gap-1">
              <span>Entered the wrong email?</span>
              <button
                type="button"
                onClick={() => {
                  setIsConfirmationSent(false);
                  setResendStatus(null);
                  setResendError(null);
                }}
                className="font-bold text-[#0f4c47] hover:underline cursor-pointer"
              >
                Edit details
              </button>
            </div>
          </div>
        ) : (
          /* --- SIGNUP FORM VIEW --- */
          <>
            {/* Error Alert */}
            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col gap-2 text-rose-900 text-xs sm:text-sm font-medium animate-in fade-in duration-200 relative z-10"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
                  <span className="flex-1 font-semibold">{error}</span>
                </div>

                {showExistingResend && email.trim() && (
                  <Button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resendLoading || resendCooldown > 0}
                    variant="outline"
                    className="mt-1 w-full h-8 text-xs font-bold border-rose-300 text-rose-800 hover:bg-rose-100 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {resendLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {resendCooldown > 0
                        ? `Resend confirmation in ${resendCooldown}s`
                        : `Resend confirmation email to ${email.trim()}`}
                    </span>
                  </Button>
                )}

                {resendStatus && (
                  <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5">
                    {resendStatus}
                  </p>
                )}
                {resendError && (
                  <p className="text-xs font-semibold text-rose-800">{resendError}</p>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative z-10" noValidate>
              {/* Full Name Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="signup-fullname"
                  className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[#0f4c47]" />
                  <span>Full Name</span>
                </label>
                <Input
                  id="signup-fullname"
                  type="text"
                  name="name"
                  placeholder="e.g. Maya Lin"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={isLoading}
                  autoComplete="name"
                  required
                  className="bg-[#f7f9f4] border-[#071a1c]/15 focus:bg-white text-sm h-11 rounded-xl text-[#071a1c] placeholder:text-[#071a1c]/40"
                />
              </div>

              {/* Email Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="signup-email"
                  className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#0f4c47]" />
                  <span>Email</span>
                </label>
                <Input
                  id="signup-email"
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
                <label
                  htmlFor="signup-password"
                  className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-[#0f4c47]" />
                  <span>Password</span>
                </label>
                <div className="relative">
                  <Input
                    id="signup-password"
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

              {/* Confirm Password Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="signup-confirm-password"
                  className="text-xs font-bold text-[#071a1c] flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-[#0f4c47]" />
                  <span>Confirm Password</span>
                </label>
                <div className="relative">
                  <Input
                    id="signup-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    placeholder="Repeat your password"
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
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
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

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 mt-2 bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#071a1c]" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </Button>
            </form>

            {/* Footer / Link to Login */}
            <div className="mt-6 pt-5 border-t border-[#071a1c]/10 text-center text-xs font-medium text-[#071a1c]/70 relative z-10">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold text-[#0f4c47] hover:underline transition-colors"
              >
                Sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
