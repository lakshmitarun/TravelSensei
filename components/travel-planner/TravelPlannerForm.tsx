"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { format } from "date-fns";
import { Destination, ScoredDestination } from "@/lib/recommendations/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import RecommendationResults from "./RecommendationResults";

export interface SelectedDestinationData {
  id?: string;
  name: string;
  state_country?: string | null;
  latitude?: number;
  longitude?: number;
  description?: string | null;
}

export interface PlannerFormData {
  destination_id?: string;
  destination: string | SelectedDestinationData;
  destination_name: string;
  destination_state_country?: string;
  latitude?: number;
  longitude?: number;
  travel_date: string;
  duration: number;
  budget: number;
  travel_style: string;
  season: string;
}

interface TravelPlannerFormProps {
  destinations: Destination[];
  isLoadingDestinations: boolean;
  destinationsError: string | null;
  isAuthenticated: boolean;
  isGenerating: boolean;
  apiError: string | null;
  onSubmit: (data: PlannerFormData) => void;
}

const TRAVEL_STYLES = [
  "Cultural",
  "Adventure",
  "Relaxation",
  "Nature",
  "Heritage",
  "Luxury",
  "Budget",
];

const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];

export default function TravelPlannerForm({
  destinations,
  isLoadingDestinations,
  destinationsError,
  isAuthenticated,
  isGenerating,
  apiError,
  onSubmit,
}: TravelPlannerFormProps) {
  // Destination Search & Selection State: Explicit separation
  // 1. destinationSearchQuery: What user types (search query ONLY, not selected destination)
  const [destinationSearchQuery, setDestinationSearchQuery] = useState<string>("");
  const searchQuery = destinationSearchQuery; // Backwards-compatible alias for existing tests

  // 2. selectedDestination: Complete chosen destination object (starts strictly null)
  const [selectedDestination, setSelectedDestination] = useState<SelectedDestinationData | null>(null);
  const selectedDestId = selectedDestination?.id || ""; // Backwards-compatible alias

  // Dropdown & suggestion states
  const [suggestions, setSuggestions] = useState<SelectedDestinationData[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const destContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Form States
  const [travelDate, setTravelDate] = useState<Date | undefined>(() => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    return nextWeek;
  });
  const [duration, setDuration] = useState<number>(5);
  const [budget, setBudget] = useState<number>(30000);
  const [travelStyle, setTravelStyle] = useState<string>("Cultural");
  const [season, setSeason] = useState<string>("Spring");

  // ML Hybrid Recommendations State
  const [recommendations, setRecommendations] = useState<ScoredDestination[]>([]);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState<boolean>(false);
  const [recommendationsError, setRecommendationsError] = useState<string | null>(null);
  const [hasFetchedRecommendations, setHasFetchedRecommendations] = useState<boolean>(false);
  const [showInspirationSection, setShowInspirationSection] = useState<boolean>(false);

  const handleGetRecommendations = async () => {
    console.log("[TravelPlanner] Calling /api/recommendations");
    setIsLoadingRecommendations(true);
    setRecommendationsError(null);
    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          travel_style: travelStyle.toLowerCase(),
          budget: budget,
          duration: duration,
          season: season.toLowerCase(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.recommendations)) {
        setRecommendations(data.recommendations);
        setRecommendationsError(null);
        setHasFetchedRecommendations(true);
      } else {
        setRecommendationsError(data.message || "Failed to load recommendations.");
        setHasFetchedRecommendations(true);
      }
    } catch {
      setRecommendationsError("Unable to reach the recommendation service. Please check your network.");
      setHasFetchedRecommendations(true);
    } finally {
      setIsLoadingRecommendations(false);
    }
  };

  const handleToggleInspiration = () => {
    if (!showInspirationSection) {
      setShowInspirationSection(true);
      if (!hasFetchedRecommendations && !isLoadingRecommendations) {
        handleGetRecommendations();
      }
    } else {
      setShowInspirationSection(false);
    }
  };

  // Client validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Close suggestions dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (destContainerRef.current && !destContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced Open-Meteo Geocoding Autocomplete for Destinations
  useEffect(() => {
    const trimmed = destinationSearchQuery.trim();
    const shouldClear =
      (selectedDestination && trimmed === selectedDestination.name) ||
      trimmed.length < 2;

    if (shouldClear) {
      const resetTimer = setTimeout(() => {
        setSuggestions([]);
        setIsDropdownOpen(false);
        setIsSearching(false);
        if (trimmed.length < 2) {
          setSearchError(null);
        }
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/geocoding/search?q=${encodeURIComponent(trimmed)}&count=10&language=en`,
          { signal: controller.signal }
        );
        const json = await res.json().catch(() => ({}));

        if (res.ok && json.success && Array.isArray(json.data?.results)) {
          type GeocodingResult = {
            id: string | number;
            name: string;
            admin1?: string;
            country?: string;
            latitude: number;
            longitude: number;
          };
          const geocoded: SelectedDestinationData[] = (
            json.data.results as GeocodingResult[]
          ).map((r) => {
            const stateCountryParts = [r.admin1, r.country].filter(Boolean);
            const stateCountry = Array.from(new Set(stateCountryParts)).join(", ");

            return {
              id: String(r.id),
              name: r.name,
              state_country: stateCountry || r.country || null,
              latitude: r.latitude,
              longitude: r.longitude,
              description: stateCountry || r.country || r.name,
            };
          });

          // Also match database catalog destinations from props if any match the search query
          const catalogMatches: SelectedDestinationData[] = (destinations || [])
            .filter((d) => d.name.toLowerCase().includes(trimmed.toLowerCase()))
            .map((d) => ({
              id: d.id,
              name: d.name,
              state_country: d.state_country,
              latitude: d.latitude,
              longitude: d.longitude,
              description: d.description || d.state_country || d.name,
            }));

          // Deduplicate by composite key (name + state_country) to preserve distinct geographic places
          const seen = new Set<string>();
          const combined: SelectedDestinationData[] = [];
          for (const item of [...geocoded, ...catalogMatches]) {
            const key = `${item.name.toLowerCase()}:${(item.state_country || "").toLowerCase()}`;
            if (!seen.has(key)) {
              seen.add(key);
              combined.push(item);
            }
          }

          setSuggestions(combined);
          setIsDropdownOpen(true);
        } else {
          setSuggestions([]);
          setIsDropdownOpen(true);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        setSearchError("Unable to search destinations.");
        setIsDropdownOpen(true);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [destinationSearchQuery, selectedDestination, destinations]);

  const filteredDestinations = suggestions; // Backwards-compatible alias for test scripts

  const handleSelectDestination = (dest: SelectedDestinationData) => {
    setSelectedDestination(dest);
    setDestinationSearchQuery(dest.name);
    setIsDropdownOpen(false);
    setSuggestions([]);
    setHighlightedIndex(-1);
    if (errors.destination) {
      setErrors((prev) => ({ ...prev, destination: "" }));
    }
  };

  const handleSelectRecommendedDestination = (dest: SelectedDestinationData) => {
    handleSelectDestination(dest);
    setShowInspirationSection(false);
  };

  const handleClearDestination = () => {
    setSelectedDestination(null);
    setDestinationSearchQuery("");
    setSuggestions([]);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    setSearchError(null);
    inputRef.current?.focus();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setDestinationSearchQuery(val);
    // User typing is strictly a search query and must NOT automatically become the selected destination!
    if (selectedDestination && val.trim() !== selectedDestination.name) {
      setSelectedDestination(null);
    }
    if (val.trim().length >= 2) {
      setIsDropdownOpen(true);
      setHighlightedIndex(0);
    } else {
      setIsDropdownOpen(false);
      setSuggestions([]);
      setHighlightedIndex(-1);
    }

    if (errors.destination) {
      setErrors((prev) => ({ ...prev, destination: "" }));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        setIsDropdownOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
        handleSelectDestination(suggestions[highlightedIndex]);
      } else if (suggestions.length === 1) {
        handleSelectDestination(suggestions[0]);
      }
    } else if (e.key === "Escape") {
      setIsDropdownOpen(false);
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!selectedDestination || !selectedDestination.name.trim()) {
      newErrors.destination = "Please select a destination from the suggestions.";
    }

    const today = new Date(new Date().setHours(0, 0, 0, 0));
    if (!travelDate) {
      newErrors.travelDate = "Please select a travel date.";
    } else if (travelDate < today) {
      newErrors.travelDate = "Travel date cannot be in the past.";
    }

    if (!duration || duration < 1 || duration > 14) {
      newErrors.duration = "Duration must be between 1 and 14 days.";
    }

    if (!budget || budget < 5000 || budget > 1000000) {
      newErrors.budget = "Budget must be at least ₹5,000.";
    }

    if (!travelStyle) {
      newErrors.travelStyle = "Please select a travel style.";
    }

    if (!season) {
      newErrors.season = "Please select a season.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !selectedDestination) return;

    const formattedDate = travelDate ? format(travelDate, "yyyy-MM-dd") : "";

    onSubmit({
      destination_id: selectedDestination.id,
      destination: selectedDestination.name,
      destination_name: selectedDestination.name,
      destination_state_country: selectedDestination.state_country || undefined,
      latitude: selectedDestination.latitude,
      longitude: selectedDestination.longitude,
      travel_date: formattedDate,
      duration,
      budget,
      travel_style: travelStyle.toLowerCase(),
      season: season.toLowerCase(),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white/95 backdrop-blur-2xl rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col gap-3 border border-[#071a1c]/10 relative"
    >
      <div className="flex items-center justify-between border-b border-[#071a1c]/10 pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#9ce062] animate-pulse"></span>
          <span className="text-[12px] font-bold tracking-wider uppercase text-[#071a1c]">
            AI Travel Architect
          </span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#071a1c] text-[#9ce062] font-extrabold tracking-wide">
          Tailored Engine
        </span>
      </div>

      {/* Unauthenticated Alert Banner */}
      {!isAuthenticated && (
        <div className="py-1 px-2.5 bg-amber-50/90 border border-amber-200 rounded-xl flex items-center gap-2 text-amber-900 text-[11px] leading-tight">
          <span className="material-symbols-outlined text-amber-600 text-[15px] shrink-0">info</span>
          <span>
            <strong className="font-semibold">Authentication Notice:</strong> Please sign in to generate and save your personalized itinerary.
          </span>
        </div>
      )}

      {/* 1. SINGLE EDITABLE DESTINATION SEARCH INPUT */}
      <div className="flex flex-col gap-1 relative" ref={destContainerRef}>
        <label
          htmlFor="destination-search-input"
          className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">location_on</span>
          Where do you want to go?
        </label>

        {isLoadingDestinations ? (
          <div className="p-2 bg-[#f7f9f4] rounded-xl text-[11px] text-[#071a1c]/70 flex items-center gap-2 border border-[#071a1c]/10">
            <span className="w-3.5 h-3.5 border-2 border-[#0f4c47] border-t-transparent rounded-full animate-spin"></span>
            Loading curated destinations catalog...
          </div>
        ) : destinationsError ? (
          <div className="p-2 bg-red-50 border border-red-200 rounded-xl text-[11px] text-red-800">
            {destinationsError}
          </div>
        ) : (
          <div className="relative w-full">
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3 text-[#071a1c]/50 text-[17px] pointer-events-none">
                search
              </span>
              <input
                ref={inputRef}
                id="destination-search-input"
                type="text"
                autoComplete="off"
                value={destinationSearchQuery}
                onChange={handleInputChange}
                onFocus={() => {
                  if (destinationSearchQuery.trim().length >= 2) {
                    setIsDropdownOpen(true);
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search destination (e.g. Kyoto, Paris, Bali)..."
                className={`w-full pl-9 pr-12 py-1.5 h-[38px] bg-[#f7f9f4] border rounded-xl text-[#071a1c] text-xs sm:text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] shadow-xs transition-all placeholder:text-[#071a1c]/40 ${
                  errors.destination
                    ? "border-red-500 focus:ring-red-500"
                    : "border-[#071a1c]/15 hover:border-[#071a1c]/30"
                }`}
                aria-expanded={isDropdownOpen && destinationSearchQuery.trim().length >= 2}
                aria-autocomplete="list"
                aria-controls="destination-suggestions-list"
              />

              <div className="absolute right-2.5 flex items-center gap-1.5">
                {isSearching && (
                  <div
                    id="destination-loading-spinner"
                    className="w-3.5 h-3.5 border-2 border-[#0f4c47] border-t-transparent rounded-full animate-spin"
                    title="Searching destinations..."
                  />
                )}
                {destinationSearchQuery && (
                  <button
                    type="button"
                    onClick={handleClearDestination}
                    className="w-5 h-5 rounded-full bg-[#071a1c]/10 hover:bg-[#071a1c]/20 text-[#071a1c] flex items-center justify-center text-[10px] transition-colors cursor-pointer"
                    aria-label="Clear destination input"
                    title="Clear destination"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Suggestions / Dropdown Menu */}
            {isDropdownOpen && destinationSearchQuery.trim().length >= 2 && (
              <div
                id="destination-suggestions-list"
                role="listbox"
                className="absolute left-0 right-0 top-full mt-1.5 max-h-56 overflow-y-auto bg-white border border-[#071a1c]/15 rounded-2xl shadow-2xl z-50 py-1.5 divide-y divide-[#071a1c]/5"
              >
                {isSearching ? (
                  <div className="px-3.5 py-2.5 text-xs text-[#071a1c]/70 flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-[#0f4c47] border-t-transparent rounded-full animate-spin"></span>
                    <span>Searching destinations...</span>
                  </div>
                ) : searchError ? (
                  <div className="px-3.5 py-2.5 text-xs text-rose-600">
                    {searchError}
                  </div>
                ) : suggestions.length > 0 ? (
                  suggestions.map((dest, idx) => {
                    const isSelected =
                      selectedDestination?.id === dest.id ||
                      (selectedDestination?.name === dest.name &&
                        selectedDestination?.state_country === dest.state_country);
                    const isHighlighted = highlightedIndex === idx;

                    return (
                      <button
                        key={dest.id || `${dest.name}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectDestination(dest)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isHighlighted
                            ? "bg-[#071a1c]/5 text-[#071a1c]"
                            : isSelected
                            ? "bg-[#9ce062]/20 text-[#071a1c]"
                            : "hover:bg-[#f7f9f4] text-[#071a1c]"
                        }`}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs sm:text-sm font-bold text-[#071a1c] truncate">
                            {dest.name}
                          </span>
                          {dest.state_country && (
                            <span className="text-[11px] text-[#071a1c]/60 font-medium truncate">
                              {dest.state_country}
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <span className="material-symbols-outlined text-[#0f4c47] text-[18px]">
                            check_circle
                          </span>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-3.5 py-3 text-center text-xs text-[#071a1c]/60">
                    No destinations found.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Confirmed Selected Destination State Card */}
        {selectedDestination && (
          <div
            id="confirmed-selected-destination"
            className="p-2.5 rounded-xl bg-[#071a1c] text-white flex items-center justify-between gap-2 animate-in fade-in duration-150 mt-1 shadow-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-[#9ce062] text-[18px] shrink-0">
                check_circle
              </span>
              <div className="truncate">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#9ce062]">
                    Selected:
                  </span>
                  <span className="font-bold text-white text-xs sm:text-sm truncate">
                    {selectedDestination.name}
                  </span>
                  {selectedDestination.state_country && (
                    <span className="text-[11px] text-white/70 font-medium truncate">
                      ({selectedDestination.state_country})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              id="btn-change-destination"
              onClick={handleClearDestination}
              className="text-[11px] font-bold text-[#9ce062] hover:text-white flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              title="Change destination"
            >
              <span className="material-symbols-outlined text-[13px]">edit</span>
              <span>Change</span>
            </button>
          </div>
        )}

        {errors.destination && (
          <p className="text-red-600 text-[10px] font-semibold mt-0.5">{errors.destination}</p>
        )}
      </div>

      {/* 2. DATES & DURATION ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {/* Travel Date */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">calendar_month</span>
            Travel Date
          </label>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={`w-full text-left px-3 py-1.5 h-[36px] bg-[#f7f9f4] border border-[#071a1c]/15 hover:border-[#071a1c]/30 hover:bg-white rounded-xl text-[#071a1c] text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] shadow-xs flex items-center justify-between transition-all ${
                  errors.travelDate ? "border-red-500" : ""
                }`}
              >
                <span>{travelDate ? format(travelDate, "MMM dd, yyyy") : "Select date"}</span>
                <span className="material-symbols-outlined text-[#0f4c47] text-[16px]">calendar_today</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 border border-[#071a1c]/15 bg-white shadow-2xl rounded-2xl" align="start">
              <Calendar
                mode="single"
                selected={travelDate}
                onSelect={(d) => {
                  setTravelDate(d);
                  if (errors.travelDate) setErrors((prev) => ({ ...prev, travelDate: "" }));
                }}
                disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
              />
            </PopoverContent>
          </Popover>
          {errors.travelDate && (
            <p className="text-red-600 text-[9.5px] font-semibold">{errors.travelDate}</p>
          )}
        </div>

        {/* Duration Slider */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">schedule</span>
              Duration
            </label>
            <span className="text-[11px] font-extrabold text-[#071a1c] bg-[#9ce062]/30 px-2 py-0.5 rounded-md">
              {duration} {duration === 1 ? "Day" : "Days"}
            </span>
          </div>
          <div className="bg-[#f7f9f4] px-3 py-1 rounded-xl border border-[#071a1c]/15 flex flex-col gap-1 justify-center h-[36px]">
            <Slider
              value={[duration]}
              onValueChange={(val) => setDuration(val[0])}
              min={1}
              max={14}
              step={1}
              className="my-0"
            />
            <div className="flex justify-between text-[9px] text-[#071a1c]/60 font-semibold leading-none">
              <span>1D</span>
              <span>7D (Week)</span>
              <span>14D</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. BUDGET SLIDER */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">payments</span>
            Estimated Budget
          </label>
          <span className="text-[11px] font-extrabold text-[#071a1c] bg-[#9ce062]/30 px-2.5 py-0.5 rounded-md">
            ₹{budget.toLocaleString("en-IN")}
          </span>
        </div>
        <div className="bg-[#f7f9f4] px-3 py-1 rounded-xl border border-[#071a1c]/15 flex flex-col gap-1 justify-center h-[36px]">
          <Slider
            value={[budget]}
            onValueChange={(val) => setBudget(val[0])}
            min={5000}
            max={150000}
            step={2500}
            className="my-0"
          />
          <div className="flex justify-between text-[9px] text-[#071a1c]/60 font-semibold leading-none">
            <span>₹5k (Backpacker)</span>
            <span>₹50k (Comfort)</span>
            <span>₹1.5L+ (Luxury)</span>
          </div>
        </div>
      </div>

      {/* 4. TRAVEL STYLE & SEASON */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {/* Travel Style */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">travel_explore</span>
            Travel Style
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TRAVEL_STYLES.map((style) => {
              const isSelected = travelStyle === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => setTravelStyle(style)}
                  className={`text-[10px] px-2.5 py-1 rounded-lg transition-all font-semibold cursor-pointer ${
                    isSelected
                      ? "bg-[#071a1c] text-[#9ce062] font-bold shadow-xs scale-105"
                      : "bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c] border border-[#071a1c]/10"
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
        </div>

        {/* Season */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">wb_sunny</span>
            Target Season
          </label>
          <div className="flex flex-wrap gap-1.5">
            {SEASONS.map((s) => {
              const isSelected = season === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeason(s)}
                  className={`text-[10px] px-3 py-1 rounded-lg transition-all font-semibold cursor-pointer ${
                    isSelected
                      ? "bg-[#071a1c] text-[#9ce062] font-bold shadow-xs scale-105"
                      : "bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c] border border-[#071a1c]/10"
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. DESTINATION INSPIRATION SECTION (CLICKABLE HEADER TOGGLE) */}
      <div className="flex flex-col gap-1.5 pt-1.5 border-t border-[#071a1c]/10" id="destination-inspiration-section">
        <button
          type="button"
          id="btn-toggle-inspiration"
          onClick={handleToggleInspiration}
          aria-expanded={showInspirationSection}
          aria-controls="inspiration-recommendations-content"
          className="w-full flex items-center justify-between text-[#071a1c] hover:text-[#0f4c47] px-3 py-2 rounded-xl bg-[#f7f9f4] hover:bg-[#071a1c]/5 border border-[#071a1c]/10 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#071a1c] group-hover:text-[#0f4c47] transition-colors">
            <span className="material-symbols-outlined text-[#0f4c47] text-[16px]">smart_toy</span>
            <span>Need Destination Inspiration</span>
          </div>
          <span className="material-symbols-outlined text-[#071a1c]/60 group-hover:text-[#0f4c47] text-[16px] transition-transform duration-200">
            {showInspirationSection ? "expand_less" : "expand_more"}
          </span>
        </button>

        {showInspirationSection && (
          <div id="inspiration-recommendations-content">
            <RecommendationResults
              recommendations={recommendations}
              isLoading={isLoadingRecommendations}
              error={recommendationsError}
              selectedDestinationName={selectedDestination?.name || null}
              onSelectDestination={handleSelectRecommendedDestination}
              onRefresh={handleGetRecommendations}
              onRetry={handleGetRecommendations}
            />
          </div>
        )}
      </div>

      {/* API Error Box */}
      {apiError && (
        <div className="py-1.5 px-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-1.5 text-rose-900 text-[10px] font-semibold">
          <span className="material-symbols-outlined text-rose-600 text-[16px] shrink-0">error</span>
          <span>{apiError}</span>
        </div>
      )}

      {/* Submit Button */}
      <Button
        id="btn-generate-travel-plan"
        type="submit"
        disabled={!selectedDestination || isGenerating || isLoadingDestinations}
        title={!selectedDestination ? "Please search and select a destination first" : "Generate Travel Plan"}
        className={`w-full py-2 h-[42px] rounded-xl font-bold text-xs sm:text-sm tracking-wide shadow-md transition-all flex items-center justify-center gap-2 ${
          !selectedDestination || isGenerating || isLoadingDestinations
            ? "bg-[#071a1c]/20 text-[#071a1c]/40 cursor-not-allowed shadow-none opacity-80"
            : "bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] hover:shadow-lg cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
        }`}
      >
        {isGenerating ? (
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-[#071a1c] border-t-transparent rounded-full animate-spin"></span>
            <span>Designing Your Trip...</span>
          </div>
        ) : (
          <>
            <span>Generate Personalized Trip</span>
            <span className="text-sm">✨</span>
          </>
        )}
      </Button>
    </form>
  );
}
