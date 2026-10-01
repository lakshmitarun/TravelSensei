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
      className={`bg-surface-container-low rounded-xl p-3.5 sm:p-4 flex gap-3 sm:gap-3.5 items-start hover:shadow-md hover:border-primary/30 border border-transparent transition-all duration-200 cursor-pointer group text-left ${className}`}
    >
      {/* Photo Container */}
      <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden shrink-0 bg-surface-container-high/40 flex items-center justify-center">
        {item.sourceType === "attraction" && item.rawAttraction ? (
          <AttractionPhoto
            attraction={item.rawAttraction}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : item.sourceType === "restaurant" && item.rawRestaurant ? (
          <RestaurantPhoto
            restaurant={item.rawRestaurant}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : item.directPhotoUrl && !imageError ? (
          <img
            src={item.directPhotoUrl}
            alt={item.title}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/10 via-surface-container-high to-surface-container flex items-center justify-center text-primary/70">
            <span className="material-symbols-outlined text-[26px]">
              {iconName}
            </span>
          </div>
        )}

        {/* Small source icon pill */}
        <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-surface/80 backdrop-blur-xs flex items-center justify-center text-on-surface shadow-xs">
          <span className="material-symbols-outlined text-[11px] text-primary">
            {iconName}
          </span>
        </span>
      </div>

      {/* Content */}
      <div className="flex flex-col min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <h4 className="font-headline-sm text-sm sm:text-[15px] font-bold text-on-surface truncate group-hover:text-primary transition-colors">
            {item.title}
          </h4>
          {item.rating !== null && typeof item.rating === "number" && !isNaN(item.rating) && (
            <span className="flex items-center text-xs font-bold text-on-surface shrink-0">
              <span className="text-amber-500 mr-0.5">★</span>
              {item.rating.toFixed(1)}
            </span>
          )}
        </div>

        <span className={`text-[12px] truncate pt-0.5 ${badgeColorClass}`}>
          {item.subtitle}
        </span>

        {/* Real address or distance */}
        <p className="text-[11.5px] text-on-surface-variant line-clamp-1 pt-1 leading-snug">
          {item.distanceFormatted ? (
            <span className="font-medium text-on-surface/80 mr-1">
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
