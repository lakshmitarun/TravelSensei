"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import { TravelPlanner } from "@/components/travel-planner";
import AccountMenu from "@/components/auth/AccountMenu";

export default function PlanningPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email: string;
    full_name?: string | null;
  } | null>(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.user) {
            setIsAuthenticated(true);
            setCurrentUser(data.user);
            return;
          }
        }
        setIsAuthenticated(false);
        setCurrentUser(null);
      } catch {
        setIsAuthenticated(false);
        setCurrentUser(null);
      }
    }
    checkAuth();
  }, []);

  return (
    <div className="bg-surface font-body-md text-body-md text-on-surface antialiased min-h-screen flex flex-col">
      {/* 1. HEADER (Only TravelSensei logo on left, My Trips + Profile on right) */}
      <header className="sticky top-0 z-50 bg-surface/90 backdrop-blur-md border-b border-surface-container-high/40 shadow-xs">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between">
          <Link href="/" className="inline-flex items-center hover:opacity-95 transition-opacity">
            <TravelSenseiLogo className="h-8 sm:h-8.5" />
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link
                  href="/my-trips"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface px-3 py-1.5 rounded-xl hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">luggage</span>
                  <span>My Trips</span>
                </Link>
                <AccountMenu
                  user={currentUser}
                  onLogoutSuccess={() => {
                    setIsAuthenticated(false);
                    setCurrentUser(null);
                  }}
                />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-on-surface-variant hover:text-on-surface px-3 py-1.5 rounded-xl text-[13px] font-semibold transition-colors"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="h-[34px] px-3.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-semibold text-[13px] shadow-xs hover:shadow transition-all flex items-center justify-center"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. MAIN CONTENT (Back to Home in separate row, followed by compact planner card) */}
      <main className="w-full flex-1 bg-surface-container-lowest/50 py-2.5 sm:py-4 flex flex-col items-center">
        <div className="w-full max-w-[580px] mx-auto px-3 sm:px-4 flex flex-col gap-2 sm:gap-2.5">
          {/* Back to Home row - separate from header */}
          <div className="flex items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors py-0.5"
            >
              <span className="material-symbols-outlined text-[15px]">arrow_back</span>
              <span>Back to Home</span>
            </Link>
          </div>

          {/* Compact Centered Travel Planner Card */}
          <TravelPlanner />
        </div>
      </main>
    </div>
  );
}
