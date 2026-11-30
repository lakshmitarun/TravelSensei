"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { TravelPlanner } from "@/components/travel-planner";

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
        const res = await fetch("/api/auth/me", { cache: "no-store" });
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
    <div className="bg-[#f8faf6] font-sans text-[#0a1c1d] antialiased min-h-screen flex flex-col">
      {/* GLOBAL NAVBAR */}
      <Navbar
        activeNav="planning"
        isAuthenticated={isAuthenticated}
        currentUser={currentUser}
        onLogoutSuccess={() => {
          setIsAuthenticated(false);
          setCurrentUser(null);
        }}
      />

      {/* 2. MAIN CONTENT (Back to Home in separate row, followed by compact planner card) */}
      <main className="w-full flex-1 bg-[#f7f9f4] pt-24 sm:pt-28 pb-6 flex flex-col items-center relative overflow-hidden">
        {/* Subtle Ambient Decorative Gradients */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#9ce062]/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-[#145e57]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-[620px] mx-auto px-3 sm:px-4 flex flex-col gap-2.5 relative z-10">
          {/* Back to Home row - separate from header */}
          <div className="flex items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f4c47] hover:text-[#071a1c] transition-colors py-1 px-2.5 rounded-full hover:bg-white/80"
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
