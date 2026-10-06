"use client";

import React from "react";
import { ScoredDestination } from "@/lib/recommendations/types";
import { SelectedDestinationData } from "./TravelPlannerForm";

interface RecommendationResultsProps {
  recommendations: ScoredDestination[];
  isLoading: boolean;
  error: string | null;
  selectedDestinationName?: string | null;
  onSelectDestination: (destination: SelectedDestinationData) => void;
  onRefresh?: () => void;
  onRetry?: () => void;
}

export default function RecommendationResults({
  recommendations,
  isLoading,
  error,
  selectedDestinationName,
  onSelectDestination,
  onRefresh,
  onRetry,
}: RecommendationResultsProps) {
  // Loading State
  if (isLoading) {
    return (
      <div
        id="recommendations-loading"
        className="bg-white rounded-2xl p-4 sm:p-5 border border-[#071a1c]/10 shadow-lg flex flex-col gap-3 my-1.5 animate-in fade-in duration-200"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0f4c47] text-[18px]">auto_awesome</span>
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
              Recommended for You
            </h3>
          </div>
          <span className="text-xs font-bold text-[#0f4c47] flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 border-2 border-[#0f4c47] border-t-transparent rounded-full animate-spin"></span>
            <span>Refreshing...</span>
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl p-4 border border-[#071a1c]/10 bg-[#f7f9f4] animate-pulse flex flex-col gap-3"
            >
              <div className="h-4 bg-[#071a1c]/10 rounded-md w-3/5"></div>
              <div className="h-3 bg-[#071a1c]/10 rounded-md w-2/5"></div>
              <div className="h-10 bg-[#071a1c]/5 rounded-xl w-full"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div
        id="recommendations-error"
        className="bg-rose-50/90 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900 my-1.5 animate-in fade-in duration-200"
      >
        <div className="flex items-start gap-2.5">
          <span className="material-symbols-outlined text-rose-600 text-[20px] shrink-0 mt-0.5">
            warning
          </span>
          <div className="text-xs">
            <p className="font-bold text-rose-900">
              Unable to load destination recommendations.
            </p>
            <p className="text-rose-700 mt-0.5">{error}</p>
            <p className="text-[11px] text-rose-600/80 mt-1">
              You can still search and pick any destination above to generate your trip.
            </p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer self-end sm:self-center"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  // Empty State
  if (!recommendations || recommendations.length === 0) {
    return (
      <div
        id="recommendations-empty"
        className="bg-[#f7f9f4] rounded-2xl p-4 border border-[#071a1c]/10 flex items-center justify-between gap-3 text-xs text-[#071a1c]/70 my-1.5"
      >
        <div>
          <p className="font-bold text-[#071a1c]">No recommendations available right now.</p>
          <p className="text-[11px] text-[#071a1c]/60 mt-0.5">
            Try adjusting your budget or travel style to see more recommendations.
          </p>
        </div>
        {onRefresh && (
          <button
            type="button"
            id="btn-refresh-empty"
            onClick={onRefresh}
            className="text-xs font-bold text-[#071a1c] bg-[#9ce062] hover:bg-[#8eed5e] px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1 cursor-pointer shrink-0 shadow-xs"
          >
            <span className="material-symbols-outlined text-[15px]">refresh</span>
            <span>Refresh</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      id="recommendation-results-container"
      className="flex flex-col gap-3 my-1.5 animate-in fade-in slide-in-from-top-2 duration-300"
    >
      {/* Subheader: 'Recommended for You' on the left, [Refresh] on the right */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[#0f4c47] text-[18px]">
            auto_awesome
          </span>
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
            Recommended for You
          </h3>
        </div>

        {onRefresh && (
          <button
            type="button"
            id="btn-refresh-recommendations"
            onClick={onRefresh}
            disabled={isLoading}
            className="text-xs font-bold text-[#071a1c] hover:bg-[#071a1c]/10 bg-[#071a1c]/5 px-3 py-1 rounded-xl transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[#071a1c] border-t-transparent rounded-full animate-spin"></span>
                <span>Refreshing...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[15px]">refresh</span>
                <span>Refresh</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Responsive Cards Grid: Desktop 2 columns, Mobile 1 column */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" id="recommendations-list">
        {recommendations.slice(0, 4).map((rec, index) => {
          const dest = rec.destination;
          const isCurrentSelected = Boolean(
            selectedDestinationName &&
            selectedDestinationName.toLowerCase() === dest.name.toLowerCase()
          );

          // Hybrid score percentage (e.g. 57)
          const displayScore =
            typeof rec.hybrid_score === "number"
              ? rec.hybrid_score
              : typeof rec.score === "number"
              ? rec.score
              : 0;

          // ML similarity percentage (e.g. 50.0%)
          const mlSimPercent =
            typeof rec.ml_similarity === "number"
              ? (rec.ml_similarity * 100).toFixed(1) + "%"
              : null;

          const ruleScore =
            typeof rec.rule_based_score === "number"
              ? rec.rule_based_score
              : null;

          const mlScore =
            typeof rec.ml_score === "number"
              ? rec.ml_score.toFixed(1)
              : null;

          return (
            <div
              key={dest.id || `${dest.name}-${index}`}
              id={`recommendation-card-${index}`}
              onClick={() => {
                if (!isCurrentSelected) {
                  onSelectDestination({
                    id: dest.id,
                    name: dest.name,
                    state_country: dest.state_country,
                    latitude: dest.latitude,
                    longitude: dest.longitude,
                    description: dest.description || dest.state_country || dest.name,
                  });
                }
              }}
              className={`rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                isCurrentSelected
                  ? "bg-[#071a1c] text-white border-[#071a1c] shadow-lg ring-2 ring-[#9ce062] cursor-default"
                  : "bg-white hover:bg-[#f7f9f4] border-[#071a1c]/15 hover:border-[#071a1c]/40 shadow-xs hover:shadow-md"
              }`}
            >
              {/* Card Header: Title, Location, Match Score Badge */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className={`font-bold text-sm sm:text-base leading-tight ${isCurrentSelected ? "text-white" : "text-[#071a1c]"}`}>
                      {dest.name}
                    </h4>
                    {isCurrentSelected && (
                      <span className="text-[9.5px] bg-[#9ce062] text-[#071a1c] font-black px-2 py-0.5 rounded-full">
                        Selected
                      </span>
                    )}
                  </div>
                  {dest.state_country && (
                    <p className={`text-[11px] font-medium mt-0.5 ${isCurrentSelected ? "text-white/70" : "text-[#071a1c]/60"}`}>
                      {dest.state_country}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span
                    id={`rec-match-badge-${index}`}
                    className={`text-xs font-black px-2.5 py-1 rounded-xl shadow-xs ${
                      isCurrentSelected
                        ? "bg-[#9ce062] text-[#071a1c]"
                        : "bg-[#071a1c] text-[#9ce062]"
                    }`}
                  >
                    {displayScore}% Match
                  </span>
                </div>
              </div>

              {/* Metrics Grid: Rule Score, ML Similarity, Hybrid Score */}
              <div className={`grid grid-cols-3 gap-1.5 p-2 rounded-xl border text-center ${
                isCurrentSelected
                  ? "bg-white/10 border-white/15"
                  : "bg-[#f7f9f4] border-[#071a1c]/10"
              }`}>
                <div>
                  <span className={`block text-[9px] uppercase tracking-wider font-bold ${
                    isCurrentSelected ? "text-white/60" : "text-[#071a1c]/50"
                  }`}>
                    Rule Score
                  </span>
                  <span className={`text-xs font-extrabold font-mono ${
                    isCurrentSelected ? "text-white" : "text-[#071a1c]"
                  }`}>
                    {ruleScore !== null ? ruleScore : "—"}
                  </span>
                </div>
                <div>
                  <span className={`block text-[9px] uppercase tracking-wider font-bold ${
                    isCurrentSelected ? "text-[#9ce062]" : "text-[#0f4c47]"
                  }`}>
                    ML Similarity
                  </span>
                  <span className={`text-xs font-extrabold font-mono ${
                    isCurrentSelected ? "text-[#9ce062]" : "text-[#0f4c47]"
                  }`}>
                    {mlSimPercent || (mlScore ? `${mlScore}%` : "—")}
                  </span>
                </div>
                <div>
                  <span className={`block text-[9px] uppercase tracking-wider font-bold ${
                    isCurrentSelected ? "text-white/60" : "text-[#071a1c]/50"
                  }`}>
                    Hybrid Score
                  </span>
                  <span className={`text-xs font-extrabold font-mono ${
                    isCurrentSelected ? "text-[#9ce062]" : "text-[#071a1c]"
                  }`}>
                    {displayScore}
                  </span>
                </div>
              </div>

              {/* Reasons List */}
              {rec.reasons && rec.reasons.length > 0 && (
                <div className={`flex flex-col gap-1 text-[11px] ${
                  isCurrentSelected ? "text-white/80" : "text-[#071a1c]/70"
                }`}>
                  {rec.reasons.slice(0, 2).map((r, rIdx) => (
                    <div key={rIdx} className="flex items-start gap-1.5 leading-tight">
                      <span className={`font-bold text-xs shrink-0 ${
                        isCurrentSelected ? "text-[#9ce062]" : "text-emerald-600"
                      }`}>✓</span>
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Button */}
              <button
                type="button"
                id={`btn-use-destination-${index}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectDestination({
                    id: dest.id,
                    name: dest.name,
                    state_country: dest.state_country,
                    latitude: dest.latitude,
                    longitude: dest.longitude,
                    description: dest.description || dest.state_country || dest.name,
                  });
                }}
                disabled={isCurrentSelected}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  isCurrentSelected
                    ? "bg-[#9ce062]/20 text-[#9ce062] border border-[#9ce062]/40 cursor-default font-bold"
                    : "bg-[#071a1c] hover:bg-[#0f4c47] text-white shadow-xs hover:shadow-md active:scale-[0.99]"
                }`}
              >
                {isCurrentSelected ? (
                  <>
                    <span className="material-symbols-outlined text-[15px]">check_circle</span>
                    <span>Currently Selected</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[15px]">pin_drop</span>
                    <span>Select Destination</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
