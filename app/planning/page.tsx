"use client";

import Link from "next/link";
import Navbar from "@/components/Navbar";
import { TravelPlanner } from "@/components/travel-planner";
import { useAuth } from "@/components/auth/AuthContext";

export default function PlanningPage() {
  const { isAuthenticated, user: currentUser, setUnauthenticated } = useAuth();

  return (
    <div className="bg-[#f8faf6] font-sans text-[#0a1c1d] antialiased min-h-screen flex flex-col">
      {/* GLOBAL NAVBAR */}
      <Navbar
        activeNav="planning"
        isAuthenticated={isAuthenticated}
        currentUser={currentUser}
        onLogoutSuccess={setUnauthenticated}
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
