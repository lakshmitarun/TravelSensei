"use client";

import React, { useState } from "react";
import { CuratedItem } from "@/lib/recommendations/curated";
import { getCategoryLucideIcon } from "@/lib/attractions/categoryIcon";
import AttractionPhoto from "@/components/attractions/AttractionPhoto";
import RestaurantPhoto from "@/components/restaurants/RestaurantPhoto";

export interface CuratedRecommendationCardProps {
  item: CuratedItem;
  onSelect?: (item: CuratedItem) => void;
  className?: string;
}

export default function CuratedRecommendationCard({
  item,
  onSelect,
  className = "",
}: CuratedRecommendationCardProps) {
  const [imageError, setImageError] = useState(false);
  const cardElementId = `curated-card-${item.id}`;
  const { Icon: CategoryIcon } = getCategoryLucideIcon(
    item.categoryBadges,
    item.sourceType
  );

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
      className={`bg-white rounded-2xl p-3.5 sm:p-4 flex gap-3.5 sm:gap-4 items-start min-w-0 max-w-full hover:shadow-lg hover:border-[#0f4c47]/30 border border-[#071a1c]/10 transition-all duration-300 cursor-pointer group text-left ${className}`}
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
            <CategoryIcon className="w-6 h-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </div>
        )}

        {/* Category icon badge */}
        <span
          className="absolute bottom-1 right-1 w-[30px] h-[30px] rounded-full bg-[#071a1c]/95 border border-white/15 flex items-center justify-center text-[#9ce062] shadow-md shrink-0 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          <CategoryIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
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
