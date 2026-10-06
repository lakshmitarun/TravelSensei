"use client";

import React, { useEffect, useState } from "react";

const LOADING_STEPS = [
  "Analyzing destination highlights & seasonal weather...",
  "Calculating personalized recommendation compatibility...",
  "Crafting day-by-day tailored itinerary with Groq AI...",
  "Formatting local tips, activities, and budget observations...",
];

interface TravelPlanLoadingProps {
  destinationName?: string;
}

export default function TravelPlanLoading({ destinationName }: TravelPlanLoadingProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full bg-[#071a1c] text-white rounded-3xl p-8 sm:p-12 shadow-2xl border border-[#9ce062]/20 flex flex-col items-center text-center gap-6 animate-in fade-in zoom-in-95 duration-300 relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-[#9ce062]/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Animated Orb & Spinner */}
      <div className="relative flex items-center justify-center">
        <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#9ce062] via-[#0f4c47] to-[#8eed5e] animate-spin blur-md opacity-60"></div>
        <div className="absolute w-20 h-20 rounded-full bg-[#092224] border border-[#9ce062]/30 flex items-center justify-center shadow-inner">
          <span className="text-3xl animate-bounce">✨</span>
        </div>
      </div>

      <div className="flex flex-col gap-2 max-w-md relative z-10">
        <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Designing your personalized trip{destinationName ? ` to ${destinationName}` : ""}...
        </h3>
        <p className="text-sm text-white/80 transition-all duration-300 min-h-[40px] flex items-center justify-center font-medium">
          {LOADING_STEPS[currentStepIndex]}
        </p>
      </div>

      {/* Progress Pills */}
      <div className="flex items-center gap-2 pt-2 relative z-10">
        {LOADING_STEPS.map((_, idx) => (
          <span
            key={idx}
            className={`h-1.5 rounded-full transition-all duration-500 ${
              idx === currentStepIndex
                ? "w-8 bg-[#9ce062]"
                : idx < currentStepIndex
                ? "w-3 bg-[#9ce062]/40"
                : "w-3 bg-white/20"
            }`}
          />
        ))}
      </div>

      <div className="text-xs text-white/80 bg-white/10 px-4 py-2 rounded-full border border-white/10 relative z-10 flex items-center gap-1.5">
        <span className="text-[#9ce062]">⚡</span>
        <span>Powered by Hybrid ML Ranking &amp; Groq LLaMA 3.3</span>
      </div>
    </div>
  );
}
