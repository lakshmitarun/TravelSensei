"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { getSafeRedirectPath } from "@/lib/auth/redirect";

export default function LoginPage() {
  const router = useRouter();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.user) {
            const redirectParam =
              typeof window !== "undefined"
                ? new URLSearchParams(window.location.search).get("redirect")
                : null;
            const target = getSafeRedirectPath(redirectParam, "/");
            if (typeof window !== "undefined") {
              window.location.replace(target);
            } else {
              router.replace(target);
            }
            return;
          }
        }
      } catch (err) {
        // Unauthenticated or network error, show login form
      } finally {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [router]);

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#f7f9f4] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-3 border-[#0f4c47] border-t-transparent animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9f4] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle travel-themed background gradients */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-[#9ce062]/10 via-[#071a1c]/5 to-transparent pointer-events-none blur-3xl -z-10" />
      <div className="absolute -bottom-24 right-10 w-96 h-96 bg-[#9ce062]/10 rounded-full pointer-events-none blur-3xl -z-10" />

      <div className="w-full max-w-md mx-auto relative z-10">
        <LoginForm />
      </div>
    </div>
  );
}
