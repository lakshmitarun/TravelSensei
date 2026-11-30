"use client";

import React from "react";
import { CuratedCategory, CuratedCategoryCounts } from "@/lib/recommendations/curated";

export interface CuratedCategoryTabsProps {
  activeCategory: CuratedCategory | "all";
  counts: CuratedCategoryCounts;
  onSelectCategory: (category: CuratedCategory | "all") => void;
  className?: string;
}

interface TabConfig {
  id: CuratedCategory | "all";
  label: string;
  count: number;
}

export default function CuratedCategoryTabs({
  activeCategory,
  counts,
  onSelectCategory,
  className = "",
}: CuratedCategoryTabsProps) {
  const tabs: TabConfig[] = [
    { id: "all", label: "All Picks", count: counts.all },
    ...(counts.history > 0 ? [{ id: "history" as const, label: "History", count: counts.history }] : []),
    ...(counts.food > 0 ? [{ id: "food" as const, label: "Food", count: counts.food }] : []),
    ...(counts.culture > 0 ? [{ id: "culture" as const, label: "Culture", count: counts.culture }] : []),
  ];

  return (
    <div
      role="tablist"
      aria-label="Filter curated recommendations by category"
      className={`w-full max-w-full min-w-0 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeCategory === tab.id;
        const buttonId = `curated-tab-${tab.id}`;

        return (
          <button
            key={tab.id}
            id={buttonId}
            role="tab"
            aria-selected={isActive}
            aria-controls="curated-recommendations-list"
            onClick={() => onSelectCategory(tab.id)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#071a1c] ${
              isActive
                ? "bg-[#071a1c] text-[#9ce062] shadow-sm scale-[1.02]"
                : "bg-[#f7f9f4] text-[#071a1c]/80 hover:bg-[#071a1c]/10 hover:text-[#071a1c] border border-[#071a1c]/10"
            }`}
          >
            {tab.label} {tab.count > 0 ? `(${tab.count})` : ""}
          </button>
        );
      })}
    </div>
  );
}
