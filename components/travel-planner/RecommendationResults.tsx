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
        className="bg-surface-container-low/90 backdrop-blur-md rounded-2xl p-4 border border-primary/20 shadow-xs flex flex-col gap-3 my-1 animate-in fade-in duration-200"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[18px]">auto_awesome</span>
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-on-surface">
              Recommended for You
            </h3>
          </div>
          <span className="text-xs font-bold text-primary flex items-center gap-1.5">
            <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
            <span>Refreshing...</span>
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl p-4 border border-surface-container-high/60 bg-surface-container/50 animate-pulse flex flex-col gap-3"
            >
              <div className="h-4 bg-surface-container-high rounded-md w-3/5"></div>
              <div className="h-3 bg-surface-container-high rounded-md w-2/5"></div>
              <div className="h-10 bg-surface-container-high/70 rounded-xl w-full"></div>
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
        className="bg-rose-50/90 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900 my-1 animate-in fade-in duration-200"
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
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors shrink-0 cursor-pointer self-end sm:self-center"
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
        className="bg-surface-container-low rounded-2xl p-4 border border-surface-container-high flex items-center justify-between gap-3 text-xs text-on-surface-variant my-1"
      >
        <div>
          <p className="font-semibold text-on-surface">No recommendations available right now.</p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            Try adjusting your budget or travel style to see more recommendations.
          </p>
        </div>
        {onRefresh && (
          <button
            type="button"
            id="btn-refresh-empty"
            onClick={onRefresh}
            className="text-xs font-bold text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[14px]">refresh</span>
            <span>Refresh</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      id="recommendation-results-container"
      className="flex flex-col gap-3 my-1 animate-in fade-in slide-in-from-top-2 duration-300"
    >
      {/* Subheader: 'Recommended for You' on the left, [Refresh] on the right */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[18px]">
            auto_awesome
          </span>
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-on-surface">
            Recommended for You
          </h3>
        </div>

        {onRefresh && (
          <button
            type="button"
            id="btn-refresh-recommendations"
            onClick={onRefresh}
            disabled={isLoading}
            className="text-xs font-bold text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                <span>Refreshing...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[14px]">refresh</span>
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
                  ? "bg-primary/5 border-primary shadow-md ring-1 ring-primary cursor-default"
                  : "bg-surface-container-low/80 hover:bg-surface-container border-surface-container-high/60 hover:border-primary/40 shadow-xs hover:shadow-sm"
              }`}
            >
              {/* Card Header: Title, Location, Match Score Badge */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-sm sm:text-base text-on-surface leading-tight">
                      {dest.name}
                    </h4>
                    {isCurrentSelected && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-1.5 py-0.2 rounded-md">
                        Selected
                      </span>
                    )}
                  </div>
                  {dest.state_country && (
                    <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
                      {dest.state_country}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span
                    id={`rec-match-badge-${index}`}
                    className="text-xs font-black px-2 py-0.5 rounded-lg bg-primary text-white shadow-xs"
                  >
                    {displayScore}% Match
                  </span>
                </div>
              </div>

              {/* Metrics Grid: Rule Score, ML Similarity, Hybrid Score */}
              <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-surface-container-lowest/80 border border-surface-container-high/40 text-center">
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-on-surface-variant/70 font-bold">
                    Rule Score
                  </span>
                  <span className="text-xs font-extrabold text-on-surface font-mono">
                    {ruleScore !== null ? ruleScore : "—"}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-on-surface-variant/70 font-bold">
                    ML Similarity
                  </span>
                  <span className="text-xs font-extrabold text-primary font-mono">
                    {mlSimPercent || (mlScore ? `${mlScore}%` : "—")}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-on-surface-variant/70 font-bold">
                    Hybrid Score
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700 font-mono">
                    {displayScore}
                  </span>
                </div>
              </div>

              {/* Reasons List */}
              {rec.reasons && rec.reasons.length > 0 && (
                <div className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
                  {rec.reasons.slice(0, 2).map((r, rIdx) => (
                    <div key={rIdx} className="flex items-start gap-1 leading-tight">
                      <span className="text-emerald-600 font-bold text-xs shrink-0">✓</span>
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
                className={`w-full py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  isCurrentSelected
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-300 cursor-default font-semibold"
                    : "bg-primary hover:bg-primary/90 text-white shadow-xs hover:shadow-md active:scale-[0.99]"
                }`}
              >
                {isCurrentSelected ? (
                  <>
                    <span className="material-symbols-outlined text-[14px]">check</span>
                    <span>Currently Selected</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[14px]">pin_drop</span>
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
