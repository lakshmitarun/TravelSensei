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
    if (selectedDestination && destinationSearchQuery.trim() === selectedDestination.name) {
      setSuggestions([]);
      setIsDropdownOpen(false);
      setIsSearching(false);
      return;
    }

    const trimmed = destinationSearchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      setIsDropdownOpen(false);
      setSearchError(null);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/geocoding/search?q=${encodeURIComponent(trimmed)}&count=10&language=en`,
          { signal: controller.signal }
        );
        const json = await res.json().catch(() => ({}));

        if (res.ok && json.success && Array.isArray(json.data?.results)) {
          const geocoded: SelectedDestinationData[] = json.data.results.map((r: any) => {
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
      className="bg-surface/95 backdrop-blur-2xl rounded-xl p-3 sm:p-3.5 shadow-md flex flex-col gap-2 border border-white/50"
    >
      <div className="flex items-center justify-between border-b border-surface-container-high/40 pb-1">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
          <span className="font-label-md text-[11px] text-on-surface font-bold tracking-wider uppercase">
            AI Travel Architect
          </span>
        </div>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-bold">
          Stage 5 Ready
        </span>
      </div>

      {/* Unauthenticated Alert Banner */}
      {!isAuthenticated && (
        <div className="py-0.5 px-2 bg-amber-50 border border-amber-200 rounded-md flex items-center gap-1.5 text-amber-900 text-[10px] leading-tight">
          <span className="material-symbols-outlined text-amber-600 text-[13px] shrink-0">info</span>
          <span>
            <strong className="font-semibold">Authentication Notice:</strong> Please sign in to generate and save your personalized itinerary.
          </span>
        </div>
      )}

      {/* 1. SINGLE EDITABLE DESTINATION SEARCH INPUT */}
      <div className="flex flex-col gap-0.5 relative" ref={destContainerRef}>
        <label
          htmlFor="destination-search-input"
          className="text-[9.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-primary text-[14px]">location_on</span>
          Where do you want to go?
        </label>

        {isLoadingDestinations ? (
          <div className="p-1.5 bg-surface-container-low rounded-lg text-[10px] text-on-surface-variant flex items-center gap-1.5">
            <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
            Loading curated destinations catalog...
          </div>
        ) : destinationsError ? (
          <div className="p-1 bg-red-50 border border-red-200 rounded-md text-[10px] text-red-800">
            {destinationsError}
          </div>
        ) : (
          <div className="relative w-full">
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-2 text-on-surface-variant/70 text-[15px] pointer-events-none">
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
                placeholder="Search destination..."
                className={`w-full pl-7 pr-12 py-0.5 h-[32px] bg-surface-container-low border rounded-lg text-on-surface text-xs font-medium focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary shadow-xs transition-colors ${
                  errors.destination
                    ? "border-red-500 focus:ring-red-500"
                    : "border-surface-container-high/60"
                }`}
                aria-expanded={isDropdownOpen && destinationSearchQuery.trim().length >= 2}
                aria-autocomplete="list"
                aria-controls="destination-suggestions-list"
              />

              <div className="absolute right-2 flex items-center gap-1">
                {isSearching && (
                  <div
                    id="destination-loading-spinner"
                    className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"
                    title="Searching destinations..."
                  />
                )}
                {destinationSearchQuery && (
                  <button
                    type="button"
                    onClick={handleClearDestination}
                    className="w-4 h-4 rounded-full bg-surface-container-high/60 hover:bg-surface-container-high text-on-surface-variant flex items-center justify-center text-[10px] transition-colors cursor-pointer"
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
                className="absolute left-0 right-0 top-full mt-1 max-h-52 overflow-y-auto bg-surface-container-lowest border border-surface-container-high/80 rounded-xl shadow-xl z-50 py-1 divide-y divide-surface-container-high/30"
              >
                {isSearching ? (
                  <div className="px-2.5 py-2 text-xs text-on-surface-variant flex items-center gap-1.5">
                    <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                    <span>Searching destinations...</span>
                  </div>
                ) : searchError ? (
                  <div className="px-2.5 py-2 text-xs text-rose-600">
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
                        className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isHighlighted
                            ? "bg-primary/10 text-primary"
                            : isSelected
                            ? "bg-surface-container text-on-surface"
                            : "hover:bg-surface-container-low text-on-surface"
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-on-surface">
                            {dest.name}
                          </span>
                          {dest.state_country && (
                            <span className="text-[10px] text-on-surface-variant font-normal">
                              {dest.state_country}
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <span className="material-symbols-outlined text-primary text-[16px]">
                            check
                          </span>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-2.5 py-2 text-center text-xs text-on-surface-variant">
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
            className="p-2 rounded-lg bg-surface-container-low border border-primary/40 flex items-center justify-between gap-2 animate-in fade-in duration-150 mt-0.5"
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[16px] shrink-0">
                check_circle
              </span>
              <div>
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-primary">
                    Selected:
                  </span>
                  <span className="font-bold text-on-surface text-xs">
                    {selectedDestination.name}
                  </span>
                  {selectedDestination.state_country && (
                    <span className="text-[10px] text-on-surface-variant font-medium">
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
              className="text-[10px] font-bold text-primary hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
              title="Change destination"
            >
              <span className="material-symbols-outlined text-[12px]">edit</span>
              <span>Change</span>
            </button>
          </div>
        )}

        {errors.destination && (
          <p className="text-red-600 text-[10px] font-semibold">{errors.destination}</p>
        )}
      </div>

      {/* 2. DATES & DURATION ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {/* Travel Date */}
        <div className="flex flex-col gap-0.5">
          <label className="text-[9.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
            <span className="material-symbols-outlined text-primary text-[14px]">calendar_month</span>
            Travel Date
          </label>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={`w-full text-left px-2 py-0.5 h-[30px] bg-surface-container-low border border-surface-container-high/60 hover:bg-surface-container rounded-lg text-on-surface text-xs font-medium focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary shadow-xs flex items-center justify-between transition-colors ${
                  errors.travelDate ? "border-red-500" : ""
                }`}
              >
                <span>{travelDate ? format(travelDate, "MMM dd, yyyy") : "Select date"}</span>
                <span className="material-symbols-outlined text-primary text-[14px]">calendar_today</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 border border-surface-container-high bg-surface-container-lowest shadow-2xl rounded-2xl" align="start">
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
            <p className="text-red-600 text-[9px] font-semibold">{errors.travelDate}</p>
          )}
        </div>

        {/* Duration Slider */}
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center justify-between">
            <label className="text-[9.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
              <span className="material-symbols-outlined text-primary text-[14px]">schedule</span>
              Duration
            </label>
            <span className="text-[11px] font-extrabold text-primary">
              {duration} {duration === 1 ? "Day" : "Days"}
            </span>
          </div>
          <div className="bg-surface-container-low/70 px-2 py-0.5 rounded-lg border border-surface-container-high/60 flex flex-col gap-0.5 justify-center h-[30px]">
            <Slider
              value={[duration]}
              onValueChange={(val) => setDuration(val[0])}
              min={1}
              max={14}
              step={1}
              className="my-0"
            />
            <div className="flex justify-between text-[8.5px] text-on-surface-variant font-medium leading-none">
              <span>1D</span>
              <span>7D (Week)</span>
              <span>14D</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. BUDGET SLIDER */}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between">
          <label className="text-[9.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
            <span className="material-symbols-outlined text-primary text-[14px]">payments</span>
            Estimated Budget
          </label>
          <span className="text-[11px] font-extrabold text-primary">
            ₹{budget.toLocaleString("en-IN")}
          </span>
        </div>
        <div className="bg-surface-container-low/70 px-2 py-0.5 rounded-lg border border-surface-container-high/60 flex flex-col gap-0.5 justify-center h-[30px]">
          <Slider
            value={[budget]}
            onValueChange={(val) => setBudget(val[0])}
            min={5000}
            max={150000}
            step={2500}
            className="my-0"
          />
          <div className="flex justify-between text-[8.5px] text-on-surface-variant font-medium leading-none">
            <span>₹5k (Backpacker)</span>
            <span>₹50k (Comfort)</span>
            <span>₹1.5L+ (Luxury)</span>
          </div>
        </div>
      </div>

      {/* 4. TRAVEL STYLE & SEASON */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {/* Travel Style */}
        <div className="flex flex-col gap-0.5">
          <label className="text-[9.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
            <span className="material-symbols-outlined text-primary text-[14px]">travel_explore</span>
            Travel Style
          </label>
          <div className="flex flex-wrap gap-1">
            {TRAVEL_STYLES.map((style) => {
              const isSelected = travelStyle === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => setTravelStyle(style)}
                  className={`text-[9.5px] px-1.5 py-0.5 rounded transition-all font-medium ${
                    isSelected
                      ? "bg-primary text-white font-bold shadow-xs scale-105"
                      : "bg-surface-container hover:bg-surface-container-high text-on-surface"
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
        </div>

        {/* Season */}
        <div className="flex flex-col gap-0.5">
          <label className="text-[9.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
            <span className="material-symbols-outlined text-primary text-[14px]">wb_sunny</span>
            Target Season
          </label>
          <div className="flex flex-wrap gap-1">
            {SEASONS.map((s) => {
              const isSelected = season === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeason(s)}
                  className={`text-[9.5px] px-2 py-0.5 rounded transition-all font-medium ${
                    isSelected
                      ? "bg-primary text-white font-bold shadow-xs scale-105"
                      : "bg-surface-container hover:bg-surface-container-high text-on-surface"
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
      <div className="flex flex-col gap-1 pt-1 border-t border-surface-container-high/40" id="destination-inspiration-section">
        <button
          type="button"
          id="btn-toggle-inspiration"
          onClick={handleToggleInspiration}
          aria-expanded={showInspirationSection}
          aria-controls="inspiration-recommendations-content"
          className="w-full flex items-center justify-between text-on-surface-variant hover:text-on-surface px-2 py-1 rounded-md bg-surface-container-low/80 hover:bg-surface-container border border-surface-container-high/60 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-on-surface-variant group-hover:text-primary transition-colors">
            <span className="material-symbols-outlined text-primary text-[14px]">smart_toy</span>
            <span>Need Destination Inspiration</span>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant/70 group-hover:text-primary text-[14px] transition-transform duration-200">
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
        <div className="py-0.5 px-2 bg-rose-50 border border-rose-200 rounded-md flex items-start gap-1 text-rose-900 text-[9.5px] font-semibold">
          <span className="material-symbols-outlined text-rose-600 text-[14px] shrink-0">error</span>
          <span>{apiError}</span>
        </div>
      )}

      {/* Submit Button */}
      <Button
        id="btn-generate-travel-plan"
        type="submit"
        disabled={!selectedDestination || isGenerating || isLoadingDestinations}
        title={!selectedDestination ? "Please search and select a destination first" : "Generate Travel Plan"}
        className={`w-full py-1 h-[34px] rounded-lg font-headline-sm text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 ${
          !selectedDestination || isGenerating || isLoadingDestinations
            ? "bg-surface-container-high text-on-surface-variant/60 cursor-not-allowed shadow-none opacity-80"
            : "bg-primary hover:bg-primary-container text-white hover:shadow-md cursor-pointer"
        }`}
      >
        {isGenerating ? (
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            <span>Designing Your Trip...</span>
          </div>
        ) : (
          <>
            <span>Generate Personalized Trip</span>
            <span className="text-xs">✨</span>
          </>
        )}
      </Button>
    </form>
  );
}
