"use client";

import React, { useState } from "react";
import { CuratedItem } from "@/lib/recommendations/curated";
import AttractionPhoto from "@/components/attractions/AttractionPhoto";
import RestaurantPhoto from "@/components/restaurants/RestaurantPhoto";

export interface CuratedRecommendationCardProps {
  item: CuratedItem;
  onSelect?: (item: CuratedItem) => void;
  className?: string;
}

function getSourceIcon(sourceType: "attraction" | "restaurant" | "event", categories: string[] = []): string {
  if (sourceType === "restaurant") return "restaurant";
  if (sourceType === "event") return "event";

  const catStr = categories.join(" ").toLowerCase();
  if (catStr.includes("museum")) return "museum";
  if (catStr.includes("castle") || catStr.includes("fort")) return "fort";
  if (catStr.includes("ruin") || catStr.includes("historic")) return "history_edu";
  if (catStr.includes("monument") || catStr.includes("memorial")) return "account_balance";
  if (catStr.includes("art")) return "palette";
  if (catStr.includes("park") || catStr.includes("garden")) return "park";
  if (catStr.includes("worship") || catStr.includes("temple") || catStr.includes("church")) return "temple_hindu";
  return "tour";
}

function getBadgeColor(sourceType: "attraction" | "restaurant" | "event", categories: string[] = []): string {
  if (sourceType === "restaurant") return "text-secondary font-semibold";
  if (sourceType === "event") return "text-tertiary font-semibold";
  const catStr = categories.join(" ").toLowerCase();
  if (catStr.includes("historic") || catStr.includes("monument") || catStr.includes("fort") || catStr.includes("ruin")) {
    return "text-primary font-semibold";
  }
  return "text-primary font-semibold";
}

export default function CuratedRecommendationCard({
  item,
  onSelect,
  className = "",
}: CuratedRecommendationCardProps) {
  const [imageError, setImageError] = useState(false);
  const cardElementId = `curated-card-${item.id}`;
  const iconName = getSourceIcon(item.sourceType, item.categoryBadges);
  const badgeColorClass = getBadgeColor(item.sourceType, item.categoryBadges);

  const handleClick = () => {
    if (onSelect) {
      onSelect(item);
    } else if (item.externalUrl) {
      window.open(item.externalUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <article
      id={cardElementId}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`${item.title} - ${item.subtitle}`}
      className={`bg-white rounded-2xl p-3.5 sm:p-4 flex gap-3.5 sm:gap-4 items-start hover:shadow-lg hover:border-[#0f4c47]/30 border border-[#071a1c]/10 transition-all duration-300 cursor-pointer group text-left ${className}`}
    >
      {/* Photo Container */}
      <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 bg-[#f7f9f4] flex items-center justify-center border border-[#071a1c]/10">
        {item.sourceType === "attraction" && item.rawAttraction ? (
          <AttractionPhoto
            attraction={item.rawAttraction}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
          />
        ) : item.sourceType === "restaurant" && item.rawRestaurant ? (
          <RestaurantPhoto
            restaurant={item.rawRestaurant}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
          />
        ) : item.directPhotoUrl && !imageError ? (
          <img
            src={item.directPhotoUrl}
            alt={item.title}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-[#f7f9f4] flex items-center justify-center text-[#071a1c]/50">
            <span className="material-symbols-outlined text-[26px]">
              {iconName}
            </span>
          </div>
        )}

        {/* Small source icon pill */}
        <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#071a1c] flex items-center justify-center text-[#9ce062] shadow-xs">
          <span className="material-symbols-outlined text-[11px]">
            {iconName}
          </span>
        </span>
      </div>

      {/* Content */}
      <div className="flex flex-col min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <h4 className="font-bold text-sm sm:text-[15px] text-[#071a1c] truncate group-hover:text-[#0f4c47] transition-colors">
            {item.title}
          </h4>
          {item.rating !== null && typeof item.rating === "number" && !isNaN(item.rating) && (
            <span className="flex items-center text-xs font-bold text-[#071a1c] shrink-0 bg-[#f7f9f4] px-1.5 py-0.5 rounded-md border border-[#071a1c]/10">
              <span className="text-amber-500 mr-0.5">★</span>
              {item.rating.toFixed(1)}
            </span>
          )}
        </div>

        <span className="text-[12px] truncate pt-0.5 font-bold text-[#0f4c47]">
          {item.subtitle}
        </span>

        {/* Real address or distance */}
        <p className="text-[11.5px] text-[#071a1c]/60 line-clamp-1 pt-1 leading-snug">
          {item.distanceFormatted ? (
            <span className="font-semibold text-[#071a1c]/80 mr-1">
              {item.distanceFormatted}
            </span>
          ) : null}
          {item.distanceFormatted && item.addressSummary ? "• " : ""}
          {item.addressSummary || "Local point of interest"}
        </p>
      </div>
    </article>
  );
}
