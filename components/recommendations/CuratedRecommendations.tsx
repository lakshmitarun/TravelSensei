"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  CuratedItem,
  CuratedCategory,
  CuratedCategoryCounts,
  CuratedDestinationContext,
  CuratedApiResponse,
  filterCuratedItems,
  CURATED_PAGE_SIZE,
} from "@/lib/recommendations/curated";
import { Destination } from "@/lib/recommendations/types";
import CuratedCategoryTabs from "./CuratedCategoryTabs";
import CuratedRecommendationCard from "./CuratedRecommendationCard";
import AttractionDetailModal from "@/components/attractions/AttractionDetailModal";
import RestaurantDetailModal from "@/components/restaurants/RestaurantDetailModal";
import EventDetailModal from "@/components/events/EventDetailModal";

export interface DestinationPreset {
  name: string;
  state_country: string;
  latitude: number;
  longitude: number;
  duration: number;
  travel_style?: string;
  budget?: number;
  tripId?: string;
  travel_date?: string;
  status?: string;
}

const DEFAULT_DESTINATION: DestinationPreset = {
  name: "Hyderabad",
  state_country: "India",
  latitude: 17.3850,
  longitude: 78.4867,
  duration: 5,
  travel_style: "Cultural",
  budget: 30000,
};

export interface CuratedRecommendationsProps {
  initialDestination?: DestinationPreset;
  className?: string;
}

export default function CuratedRecommendations({
  initialDestination = DEFAULT_DESTINATION,
  className = "",
}: CuratedRecommendationsProps) {
  // Destination State
  const [currentDestination, setCurrentDestination] = useState<DestinationPreset>(initialDestination);
  const [isDestinationSelectorOpen, setIsDestinationSelectorOpen] = useState(false);

  // User's Saved Trips State
  const [userTrips, setUserTrips] = useState<DestinationPreset[]>([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState<boolean>(false);
  const selectorRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
        setIsDestinationSelectorOpen(false);
      }
    }
    if (isDestinationSelectorOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDestinationSelectorOpen]);

  // Fetch authenticated user's trips and destinations catalog to populate "My Trips" in the destination selector
  useEffect(() => {
    let isMounted = true;
    async function fetchUserTrips() {
      try {
        setIsLoadingTrips(true);
        const [tripsRes, destsRes] = await Promise.all([
          fetch("/api/trips"),
          fetch("/api/destinations"),
        ]);

        if (!tripsRes.ok || !destsRes.ok) {
          return;
        }

        const [tripsData, destsData] = await Promise.all([
          tripsRes.json(),
          destsRes.json(),
        ]);

        if (
          isMounted &&
          tripsData?.success &&
          Array.isArray(tripsData.trips) &&
          destsData?.success &&
          Array.isArray(destsData.destinations)
        ) {
          const destsMap = new Map<string, Destination>();
          for (const d of destsData.destinations) {
            destsMap.set(d.id, d);
          }

          const parsedPresets: DestinationPreset[] = [];
          for (const trip of tripsData.trips) {
            const dest = destsMap.get(trip.destination_id);
            if (dest && typeof dest.latitude === "number" && typeof dest.longitude === "number") {
              parsedPresets.push({
                name: dest.name,
                state_country: dest.state_country || "",
                latitude: dest.latitude,
                longitude: dest.longitude,
                duration: dest.ideal_duration || 5,
                travel_style: trip.travel_style || (dest.travel_styles?.[0] as string) || "Cultural",
                budget: trip.budget || 30000,
                tripId: trip.id,
                travel_date: trip.travel_date,
                status: trip.status || "planned",
              });
            }
          }

          setUserTrips(parsedPresets);
          if (parsedPresets.length > 0 && !currentDestination.tripId) {
            setCurrentDestination(parsedPresets[0]);
          }
        }
      } catch {
        // Unauthenticated or network error: gracefully keep userTrips empty
      } finally {
        if (isMounted) {
          setIsLoadingTrips(false);
        }
      }
    }

    fetchUserTrips();
    return () => {
      isMounted = false;
    };
  }, [currentDestination.tripId]);

  // Viewport boundary check to guarantee dropdown never overflows screen
  const [dropdownAlignment, setDropdownAlignment] = useState<"right" | "left">("right");

  useEffect(() => {
    if (isDestinationSelectorOpen && selectorRef.current) {
      const buttonRect = selectorRef.current.getBoundingClientRect();
      const dropdownWidth = Math.min(288, window.innerWidth - 24);
      // Align left if aligning right causes left edge to clip < 12px from left viewport
      if (buttonRect.right - dropdownWidth < 12) {
        setDropdownAlignment("left");
      } else {
        setDropdownAlignment("right");
      }
    }
  }, [isDestinationSelectorOpen]);

  // Data & Filter State
  const [items, setItems] = useState<CuratedItem[]>([]);
  const [counts, setCounts] = useState<CuratedCategoryCounts>({
    all: 0,
    history: 0,
    food: 0,
    culture: 0,
  });
  const [activeCategory, setActiveCategory] = useState<CuratedCategory | "all">("all");

  // Client-side Pagination State (Exact 4 items per page)
  const [currentPage, setCurrentPage] = useState<number>(1);

  // UI States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modals for full details
  const [selectedAttraction, setSelectedAttraction] = useState<CuratedItem | null>(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState<CuratedItem | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CuratedItem | null>(null);

  // Fetch real curated data
  const fetchCuratedData = useCallback(async (dest: DestinationPreset) => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        destination: dest.name,
        state_country: dest.state_country,
        latitude: String(dest.latitude),
        longitude: String(dest.longitude),
        duration: String(dest.duration || 5),
        travel_style: dest.travel_style || "Cultural",
        budget: String(dest.budget || 30000),
      });

      const res = await fetch(`/api/curated?${params.toString()}`);
      const json: CuratedApiResponse = await res.json();

      if (res.ok && json.success) {
        setItems(json.items || []);
        setCounts(json.counts || { all: 0, history: 0, food: 0, culture: 0 });
        setActiveCategory("all"); // Reset to All Picks on destination change
        setCurrentPage(1); // Reset pagination on new data fetch
      } else {
        setError(json.message || "Unable to load curated recommendations.");
        setItems([]);
        setCounts({ all: 0, history: 0, food: 0, culture: 0 });
        setCurrentPage(1);
      }
    } catch {
      setError("Unable to load curated recommendations.");
      setItems([]);
      setCounts({ all: 0, history: 0, food: 0, culture: 0 });
      setCurrentPage(1);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch on mount or destination change
  useEffect(() => {
    fetchCuratedData(currentDestination);
  }, [currentDestination, fetchCuratedData]);

  const handleSelectTrip = (trip: DestinationPreset) => {
    setCurrentDestination(trip);
    setIsDestinationSelectorOpen(false);
    setCurrentPage(1); // Reset pagination when destination changes
  };

  const handleCategorySelect = (category: CuratedCategory | "all") => {
    setActiveCategory(category);
    setCurrentPage(1); // Reset pagination when category changes
  };

  const handleCardSelect = (item: CuratedItem) => {
    if (item.sourceType === "attraction" && item.rawAttraction) {
      setSelectedAttraction(item);
    } else if (item.sourceType === "restaurant" && item.rawRestaurant) {
      setSelectedRestaurant(item);
    } else if (item.sourceType === "event" && item.rawEvent) {
      setSelectedEvent(item);
    } else if (item.externalUrl) {
      window.open(item.externalUrl, "_blank", "noopener,noreferrer");
    }
  };

  // 1. Filtering happens FIRST
  const filteredItems = filterCuratedItems(items, activeCategory);

  // 2. Pagination happens SECOND (4 cards per page)
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / CURATED_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * CURATED_PAGE_SIZE;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + CURATED_PAGE_SIZE);

  return (
    <section className={`w-full py-20 bg-surface-container-low ${className}`} id="recommendations">
      <div className="max-w-[1440px] mx-auto px-margin-mobile lg:px-margin">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-center">
          {/* LEFT: Copy & Highlights */}
          <div className="lg:col-span-5 flex flex-col gap-space-md">
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary font-bold">
              Curated Just For You
            </span>
            <h2 className="font-headline-xl-mobile lg:font-headline-xl text-headline-xl-mobile lg:text-headline-xl text-on-surface font-bold leading-tight">
              Not just recommendations.
              <br />
              Recommendations made for you.
            </h2>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Generic top-10 lists result in crowded tourist traps and wasted travel time. TravelSensei analyzes your selected destination, travel style, duration, and budget to surface genuine local attractions, authentic restaurants, and cultural spots.
            </p>
            <div className="space-y-3 pt-space-xs">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-primary text-[22px] mt-0.5">
                  verified
                </span>
                <div>
                  <h4 className="font-headline-sm text-headline-sm text-on-surface">Vibe & Tempo Alignment</h4>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Whether you prefer slow morning coffees or active sightseeing, recommendations adjust to your desired pace.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-primary text-[22px] mt-0.5">
                  verified
                </span>
                <div>
                  <h4 className="font-headline-sm text-headline-sm text-on-surface">Authentic Local Discovery</h4>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Curated directly from verified local places, historical monuments, culinary spots, and cultural venues.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Interactive Simulation Card */}
          <div className="lg:col-span-7">
            <div className="bg-surface-container-lowest rounded-2xl p-space-lg lg:p-space-xl shadow-xl flex flex-col gap-space-md border border-surface-container-high/40">
              {/* Header Context Bar */}
              <div className="flex flex-wrap items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container">
                <div className="flex items-center gap-space-sm relative flex-wrap">
                  <div className="w-3 h-3 rounded-full bg-primary animate-ping shrink-0"></div>
                  <span className="font-label-lg text-label-lg text-on-surface font-bold flex items-center gap-2 flex-wrap">
                    <span>
                      Live Simulation: {currentDestination.name}, {currentDestination.state_country} • {currentDestination.duration} Days
                    </span>
                    {currentDestination.tripId && (
                      <span
                        id="curated-my-trip-badge"
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-bold tracking-normal shadow-2xs border border-primary/20"
                        title="Personalized to your saved trip details"
                      >
                        <span className="material-symbols-outlined text-[13px]">luggage</span>
                        My Trip
                      </span>
                    )}
                  </span>
                  
                  {/* Destination Switcher Trigger */}
                  <div className="relative inline-block" ref={selectorRef}>
                    <button
                      type="button"
                      id="destination-switch-btn"
                      onClick={() => setIsDestinationSelectorOpen(!isDestinationSelectorOpen)}
                      className="text-xs font-semibold text-primary hover:text-primary-container underline ml-1 cursor-pointer"
                      title="Switch destination simulation"
                    >
                      Change
                    </button>

                    {/* Destination Switcher Dropdown */}
                    {isDestinationSelectorOpen && (
                      <div
                        id="destination-selector-dropdown"
                        className={`absolute top-full mt-2 w-[min(18rem,calc(100vw-24px))] max-w-[calc(100vw-24px)] bg-surface-container-lowest rounded-xl shadow-xl border border-surface-container-high z-30 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-80 overflow-y-auto ${
                          dropdownAlignment === "left" ? "left-0" : "right-0"
                        }`}
                      >
                        {/* Section: My Saved Trips */}
                        <div className="text-[11px] font-bold text-primary uppercase px-2 py-1 tracking-wider flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[14px]">luggage</span>
                            <span>MY SAVED TRIPS ({userTrips.length})</span>
                          </div>
                        </div>

                        {/* Saved Trips List */}
                        {userTrips.length > 0 ? (
                          <div className="space-y-1 mt-1">
                            {userTrips.map((trip) => {
                              const isSelected = currentDestination.tripId === trip.tripId;
                              return (
                                <button
                                  key={trip.tripId}
                                  type="button"
                                  onClick={() => handleSelectTrip(trip)}
                                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between group cursor-pointer ${
                                    isSelected
                                      ? "bg-primary/10 text-primary font-bold border border-primary/20"
                                      : "text-on-surface hover:bg-surface-container"
                                  }`}
                                >
                                  <div className="flex flex-col min-w-0 pr-2">
                                    <span className="truncate font-semibold text-[13px]">{trip.name}, {trip.state_country}</span>
                                    <span className="text-[10px] text-on-surface-variant flex items-center gap-1.5 mt-0.5">
                                      <span>{trip.duration} Days</span>
                                      {trip.travel_style && <span>• {trip.travel_style}</span>}
                                      {trip.travel_date && (
                                        <span>• {new Date(trip.travel_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                                      )}
                                    </span>
                                  </div>
                                  {isSelected && (
                                    <span className="material-symbols-outlined text-[16px] text-primary shrink-0">check</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ) : isLoadingTrips ? (
                          <div className="px-3 py-3 text-[11px] text-on-surface-variant flex items-center gap-2">
                            <span className="inline-block w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                            <span>Loading your trips...</span>
                          </div>
                        ) : (
                          /* Empty State */
                          <div className="px-3 py-4 text-center text-xs text-on-surface-variant">
                            <span className="material-symbols-outlined text-[20px] text-on-surface-variant/60 block mb-1 mx-auto">
                              luggage
                            </span>
                            <p className="font-semibold text-on-surface">No saved trips yet</p>
                            <p className="text-[11px] text-on-surface-variant mt-0.5">
                              Plan and save a trip to view personalized recommendations.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Dynamic Filter Category Tabs */}
              <CuratedCategoryTabs
                activeCategory={activeCategory}
                counts={counts}
                onSelectCategory={handleCategorySelect}
              />

              {/* Cards Grid / State View */}
              <div id="curated-recommendations-list" className="min-h-[220px]">
                {isLoading ? (
                  /* Loading Skeletons (4 cards) */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" id="curated-loading-skeleton">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="bg-surface-container-low rounded-xl p-3.5 sm:p-4 flex gap-3.5 items-start animate-pulse"
                      >
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-surface-container-high/60 shrink-0"></div>
                        <div className="flex flex-col gap-2 flex-1 pt-1">
                          <div className="h-4 bg-surface-container-high/70 rounded-md w-3/4"></div>
                          <div className="h-3 bg-surface-container-high/50 rounded-md w-1/2"></div>
                          <div className="h-3 bg-surface-container-high/40 rounded-md w-5/6"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : error ? (
                  /* Error State */
                  <div
                    id="curated-error-state"
                    className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center flex flex-col items-center justify-center gap-3 text-rose-900"
                  >
                    <span className="material-symbols-outlined text-rose-600 text-[28px]">
                      error_outline
                    </span>
                    <div className="text-xs">
                      <p className="font-bold text-rose-900 text-sm">
                        Unable to load curated recommendations.
                      </p>
                      <p className="text-rose-700 mt-1">{error}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchCuratedData(currentDestination)}
                      className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-sm"
                    >
                      Retry
                    </button>
                  </div>
                ) : filteredItems.length === 0 ? (
                  /* Empty State */
                  <div
                    id="curated-empty-state"
                    className="bg-surface-container-low rounded-xl p-8 text-center flex flex-col items-center justify-center gap-2 text-on-surface-variant"
                  >
                    <span className="material-symbols-outlined text-[32px] text-on-surface-variant/60">
                      travel_explore
                    </span>
                    <p className="text-sm font-semibold text-on-surface">
                      No curated places found for this category.
                    </p>
                    <p className="text-xs text-on-surface-variant max-w-sm">
                      Try selecting &quot;All Picks&quot; or explore another destination to see real attractions, restaurants, and events.
                    </p>
                    {activeCategory !== "all" && (
                      <button
                        type="button"
                        onClick={() => handleCategorySelect("all")}
                        className="mt-2 text-xs font-bold text-primary hover:underline cursor-pointer"
                      >
                        View All Picks
                      </button>
                    )}
                  </div>
                ) : (
                  /* Real Cards Grid (Exactly 4 per page) */
                  <div className="flex flex-col gap-space-md">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
                      {paginatedItems.map((item) => (
                        <CuratedRecommendationCard
                          key={item.id}
                          item={item}
                          onSelect={handleCardSelect}
                        />
                      ))}
                    </div>

                    {/* Pagination Controls */}
                    <div
                      id="curated-pagination-controls"
                      className="flex items-center justify-center gap-3 pt-3 mt-1 border-t border-surface-container/60"
                    >
                      <button
                        type="button"
                        id="curated-pagination-prev"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={safePage <= 1}
                        aria-label="Previous recommendation page"
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                          safePage <= 1
                            ? "opacity-40 cursor-not-allowed bg-surface-container/40 text-on-surface-variant/60"
                            : "bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer shadow-xs active:scale-95"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                        <span>Previous</span>
                      </button>

                      <span
                        id="curated-pagination-indicator"
                        className="text-xs font-bold text-on-surface px-3 py-1 rounded-lg bg-surface-container-low border border-surface-container tracking-wider shadow-xs"
                      >
                        {safePage} / {totalPages}
                      </span>

                      <button
                        type="button"
                        id="curated-pagination-next"
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        disabled={safePage >= totalPages}
                        aria-label="Next recommendation page"
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                          safePage >= totalPages
                            ? "opacity-40 cursor-not-allowed bg-surface-container/40 text-on-surface-variant/60"
                            : "bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer shadow-xs active:scale-95"
                        }`}
                      >
                        <span>Next</span>
                        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detail Modals */}
      {selectedAttraction && selectedAttraction.rawAttraction && (
        <AttractionDetailModal
          attraction={selectedAttraction.rawAttraction}
          isOpen={true}
          onClose={() => setSelectedAttraction(null)}
        />
      )}

      {selectedRestaurant && selectedRestaurant.rawRestaurant && (
        <RestaurantDetailModal
          restaurant={selectedRestaurant.rawRestaurant}
          onClose={() => setSelectedRestaurant(null)}
          onGetDirections={(r) => {
            const url = `https://www.google.com/maps/dir/?api=1&destination=${r.latitude},${r.longitude}`;
            window.open(url, "_blank", "noopener,noreferrer");
          }}
          photoUrl={selectedRestaurant.directPhotoUrl}
        />
      )}

      {selectedEvent && selectedEvent.rawEvent && (
        <EventDetailModal
          event={selectedEvent.rawEvent}
          isOpen={true}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </section>
  );
}
