"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { format } from "date-fns";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Compass,
  Heart,
  IndianRupee,
  Info,
  MapPin,
  Minus,
  Pencil,
  PlaneTakeoff,
  Plus,
  Search,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Destination, ScoredDestination } from "@/lib/recommendations/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import RecommendationResults from "./RecommendationResults";
import {
  MAX_ADDITIONAL_PREFS_LENGTH,
  MAX_ADULTS,
  MAX_BUDGET_INR,
  MAX_CHILDREN,
  MAX_DURATION_DAYS,
  MAX_TOTAL_TRAVELERS,
  MIN_ADULTS,
  MIN_BUDGET_INR,
  MIN_CHILDREN,
  MIN_DURATION_DAYS,
  SEASON_OPTIONS,
  SLIDER_MAX_BUDGET_INR,
  SLIDER_MIN_BUDGET_INR,
  TRAVEL_INTERESTS,
  TRAVEL_STYLES,
  calculateBudgetBreakdown,
  calculateInclusiveTripDates,
  detectStyleConflicts,
  detectSuggestedSeason,
  formatINR,
  isPastDateStr,
  type SeasonSelection,
} from "@/lib/travel-planner/utils";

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
  departure_city?: string;
  travel_date: string;
  end_date: string;
  duration: number;
  adults: number;
  children: number;
  budget: number;
  travel_style: string;
  travel_styles: string[];
  interests: string[];
  season: string;
  season_mode: "auto" | "manual";
  additional_preferences?: string;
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
  const [departureCity, setDepartureCity] = useState<string>("");
  const [travelDate, setTravelDate] = useState<Date | undefined>(() => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    return nextWeek;
  });
  const [duration, setDuration] = useState<number>(5);
  const [adults, setAdults] = useState<number>(1);
  const [children, setChildren] = useState<number>(0);
  const [budget, setBudget] = useState<number>(30000);
  const [budgetInput, setBudgetInput] = useState<string>("30000");
  const [selectedStyles, setSelectedStyles] = useState<string[]>(["Cultural"]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [seasonSelection, setSeasonSelection] = useState<SeasonSelection>("Auto");
  const [additionalPreferences, setAdditionalPreferences] = useState<string>("");
  const [showOptionalPrefs, setShowOptionalPrefs] = useState<boolean>(false);

  const startDateStr = useMemo(
    () => (travelDate ? format(travelDate, "yyyy-MM-dd") : ""),
    [travelDate]
  );

  const inclusiveDates = useMemo(
    () => calculateInclusiveTripDates(startDateStr, duration),
    [startDateStr, duration]
  );

  const suggestedSeasonInfo = useMemo(
    () =>
      detectSuggestedSeason({
        startDateStr,
        destinationName: selectedDestination?.name,
        stateCountry: selectedDestination?.state_country,
        latitude: selectedDestination?.latitude,
        longitude: selectedDestination?.longitude,
      }),
    [startDateStr, selectedDestination]
  );

  const effectiveSeason =
    seasonSelection === "Auto" ? suggestedSeasonInfo.season : seasonSelection;
  const seasonMode: "auto" | "manual" =
    seasonSelection === "Auto" ? "auto" : "manual";

  const budgetBreakdown = useMemo(
    () => calculateBudgetBreakdown(budget, adults, children, duration),
    [budget, adults, children, duration]
  );

  const styleConflictMessage = useMemo(
    () => detectStyleConflicts(selectedStyles, adults + children, children),
    [selectedStyles, adults, children]
  );

  const toggleStyle = (style: string) => {
    setSelectedStyles((prev) => {
      if (prev.includes(style)) {
        return prev.length > 1 ? prev.filter((s) => s !== style) : prev;
      }
      return [...prev, style];
    });
    if (errors.travelStyle) {
      setErrors((prev) => ({ ...prev, travelStyle: "" }));
    }
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((item) => item !== interest)
        : [...prev, interest]
    );
  };

  const handleBudgetSliderChange = (val: number[]) => {
    const next = val[0];
    setBudget(next);
    setBudgetInput(String(next));
    if (errors.budget) setErrors((prev) => ({ ...prev, budget: "" }));
  };

  const handleBudgetInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, "");
    setBudgetInput(raw);
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) {
      setBudget(parsed);
      if (errors.budget && parsed >= MIN_BUDGET_INR && parsed <= MAX_BUDGET_INR) {
        setErrors((prev) => ({ ...prev, budget: "" }));
      }
    } else {
      setBudget(0);
    }
  };

  // ML Hybrid Recommendations State
  const [recommendations, setRecommendations] = useState<ScoredDestination[]>([]);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState<boolean>(false);
  const [recommendationsError, setRecommendationsError] = useState<string | null>(null);
  const [hasFetchedRecommendations, setHasFetchedRecommendations] = useState<boolean>(false);
  const [showInspirationSection, setShowInspirationSection] = useState<boolean>(false);

  const handleGetRecommendations = async () => {
    setIsLoadingRecommendations(true);
    setRecommendationsError(null);
    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          travel_style: selectedStyles.map((s) => s.toLowerCase()).join(", "),
          travel_styles: selectedStyles.map((s) => s.toLowerCase()),
          interests: selectedInterests,
          budget: budget >= MIN_BUDGET_INR ? budget : 30000,
          duration: duration,
          season: effectiveSeason.toLowerCase(),
          adults,
          children,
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

    if (!travelDate || !startDateStr) {
      newErrors.travelDate = "Please select a start date.";
    } else if (isPastDateStr(startDateStr)) {
      newErrors.travelDate = "Start date cannot be in the past.";
    }

    if (!duration || duration < MIN_DURATION_DAYS || duration > MAX_DURATION_DAYS) {
      newErrors.duration = `Duration must be between ${MIN_DURATION_DAYS} and ${MAX_DURATION_DAYS} days.`;
    }

    if (adults < MIN_ADULTS || adults > MAX_ADULTS || children < MIN_CHILDREN || children > MAX_CHILDREN || adults + children > MAX_TOTAL_TRAVELERS) {
      newErrors.travelers = `Travelers must have at least 1 adult and at most ${MAX_TOTAL_TRAVELERS} total travelers.`;
    }

    if (!budget || budget < MIN_BUDGET_INR || budget > MAX_BUDGET_INR) {
      newErrors.budget = `Total trip budget must be between ${formatINR(MIN_BUDGET_INR)} and ${formatINR(MAX_BUDGET_INR)}.`;
    }

    if (selectedStyles.length === 0) {
      newErrors.travelStyle = "Please select at least one travel style.";
    }

    if (additionalPreferences.length > MAX_ADDITIONAL_PREFS_LENGTH) {
      newErrors.additionalPreferences = `Additional preferences must be ${MAX_ADDITIONAL_PREFS_LENGTH} characters or less.`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !selectedDestination) return;

    onSubmit({
      destination_id: selectedDestination.id,
      destination: selectedDestination.name,
      destination_name: selectedDestination.name,
      destination_state_country: selectedDestination.state_country || undefined,
      latitude: selectedDestination.latitude,
      longitude: selectedDestination.longitude,
      departure_city: departureCity.trim() || undefined,
      travel_date: startDateStr,
      end_date: inclusiveDates.endDateStr,
      duration,
      adults,
      children,
      budget,
      travel_style: selectedStyles.join(", "),
      travel_styles: selectedStyles,
      interests: selectedInterests,
      season: effectiveSeason.toLowerCase(),
      season_mode: seasonMode,
      additional_preferences: additionalPreferences.trim() || undefined,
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

        {/* Optional Departure City */}
        <div className="pt-1">
          <label
            htmlFor="departure-city-input"
            className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5 mb-1"
          >
            <PlaneTakeoff className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
            <span>Departure City (Optional)</span>
          </label>
          <input
            id="departure-city-input"
            type="text"
            maxLength={80}
            value={departureCity}
            onChange={(e) => setDepartureCity(e.target.value)}
            placeholder="e.g. Hyderabad, Mumbai, Delhi (optional for local trips)"
            className="w-full px-3 py-1.5 h-[36px] bg-[#f7f9f4] border border-[#071a1c]/15 hover:border-[#071a1c]/30 rounded-xl text-[#071a1c] text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] shadow-xs transition-all placeholder:text-[#071a1c]/40"
          />
        </div>
      </div>

      {/* 2. START DATE & DURATION */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Start Date */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
              <CalendarIcon className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
              <span>Start Date</span>
            </label>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  id="btn-start-date"
                  className={`w-full text-left px-3 py-1.5 h-[36px] bg-[#f7f9f4] border border-[#071a1c]/15 hover:border-[#071a1c]/30 hover:bg-white rounded-xl text-[#071a1c] text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] shadow-xs flex items-center justify-between transition-all ${
                    errors.travelDate ? "border-red-500" : ""
                  }`}
                >
                  <span>{travelDate ? format(travelDate, "dd MMM yyyy") : "Select start date"}</span>
                  <CalendarIcon className="w-4 h-4 text-[#0f4c47]" aria-hidden="true" />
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
                <Clock className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
                <span>Duration</span>
              </label>
              <span className="text-[11px] font-extrabold text-[#071a1c] bg-[#9ce062]/30 px-2 py-0.5 rounded-md">
                {duration} {duration === 1 ? "Day" : "Days"}
              </span>
            </div>
            <div className="bg-[#f7f9f4] px-3 py-1 rounded-xl border border-[#071a1c]/15 flex flex-col gap-1 justify-center h-[36px]">
              <Slider
                value={[duration]}
                onValueChange={(val) => setDuration(val[0])}
                min={MIN_DURATION_DAYS}
                max={MAX_DURATION_DAYS}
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

        {/* Inclusive Travel Date Summary */}
        {inclusiveDates.formattedStart && (
          <div
            id="travel-date-summary"
            className="px-3 py-2 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#071a1c]"
          >
            <span>
              <strong className="text-[#0f4c47]">Start Date:</strong> {inclusiveDates.formattedStart}
            </span>
            <span>
              <strong className="text-[#0f4c47]">Duration:</strong> {duration} {duration === 1 ? "Day" : "Days"}
            </span>
            <span>
              <strong className="text-[#0f4c47]">End Date:</strong> {inclusiveDates.formattedEnd}
            </span>
          </div>
        )}
      </div>

      {/* 3. TRAVELERS */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
            <span>Travelers</span>
          </label>
          <span className="text-[11px] font-extrabold text-[#071a1c] bg-[#9ce062]/30 px-2 py-0.5 rounded-md">
            Total: {adults + children} {adults + children === 1 ? "Traveler" : "Travelers"}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Adults */}
          <div className="bg-[#f7f9f4] px-3 py-2 rounded-xl border border-[#071a1c]/15 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-[#071a1c]">Adults</span>
              <span className="text-[10px] text-[#071a1c]/60">Age 13+ (min 1)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease adults"
                disabled={adults <= MIN_ADULTS}
                onClick={() => setAdults((a) => Math.max(MIN_ADULTS, a - 1))}
                className="w-7 h-7 rounded-lg bg-white border border-[#071a1c]/15 flex items-center justify-center text-[#071a1c] hover:bg-[#071a1c] hover:text-[#9ce062] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center text-xs font-extrabold text-[#071a1c]" id="adults-count">
                {adults}
              </span>
              <button
                type="button"
                aria-label="Increase adults"
                disabled={adults >= MAX_ADULTS || adults + children >= MAX_TOTAL_TRAVELERS}
                onClick={() => setAdults((a) => Math.min(MAX_ADULTS, a + 1))}
                className="w-7 h-7 rounded-lg bg-white border border-[#071a1c]/15 flex items-center justify-center text-[#071a1c] hover:bg-[#071a1c] hover:text-[#9ce062] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Children */}
          <div className="bg-[#f7f9f4] px-3 py-2 rounded-xl border border-[#071a1c]/15 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-[#071a1c]">Children</span>
              <span className="text-[10px] text-[#071a1c]/60">Age 0–12</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease children"
                disabled={children <= MIN_CHILDREN}
                onClick={() => setChildren((c) => Math.max(MIN_CHILDREN, c - 1))}
                className="w-7 h-7 rounded-lg bg-white border border-[#071a1c]/15 flex items-center justify-center text-[#071a1c] hover:bg-[#071a1c] hover:text-[#9ce062] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center text-xs font-extrabold text-[#071a1c]" id="children-count">
                {children}
              </span>
              <button
                type="button"
                aria-label="Increase children"
                disabled={children >= MAX_CHILDREN || adults + children >= MAX_TOTAL_TRAVELERS}
                onClick={() => setChildren((c) => Math.min(MAX_CHILDREN, c + 1))}
                className="w-7 h-7 rounded-lg bg-white border border-[#071a1c]/15 flex items-center justify-center text-[#071a1c] hover:bg-[#071a1c] hover:text-[#9ce062] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        {errors.travelers && (
          <p className="text-red-600 text-[9.5px] font-semibold">{errors.travelers}</p>
        )}
      </div>

      {/* 4. TOTAL TRIP BUDGET (SLIDER + SYNCHRONIZED MANUAL INPUT) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="manual-budget-input"
            className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5"
          >
            <IndianRupee className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
            <span>Total Trip Budget (INR for entire group)</span>
          </label>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-[#071a1c]">₹</span>
            <input
              id="manual-budget-input"
              type="text"
              inputMode="numeric"
              value={budgetInput}
              onChange={handleBudgetInputChange}
              aria-label="Total Trip Budget in INR"
              className={`w-28 px-2.5 py-1 rounded-lg bg-[#f7f9f4] border text-right text-xs font-extrabold text-[#071a1c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] ${
                errors.budget ? "border-red-500" : "border-[#071a1c]/20"
              }`}
            />
          </div>
        </div>

        <div className="bg-[#f7f9f4] px-3 py-1.5 rounded-xl border border-[#071a1c]/15 flex flex-col gap-1 justify-center">
          <Slider
            value={[Math.min(SLIDER_MAX_BUDGET_INR, Math.max(SLIDER_MIN_BUDGET_INR, budget || SLIDER_MIN_BUDGET_INR))]}
            onValueChange={handleBudgetSliderChange}
            min={SLIDER_MIN_BUDGET_INR}
            max={SLIDER_MAX_BUDGET_INR}
            step={2500}
            className="my-0"
          />
          <div className="flex justify-between text-[9px] text-[#071a1c]/60 font-semibold leading-none">
            <span>₹5k</span>
            <span>₹50k</span>
            <span>₹1.5L+ (Manual up to ₹50L)</span>
          </div>
        </div>

        {/* Live Group Budget Breakdown */}
        <div
          id="budget-breakdown-summary"
          className="grid grid-cols-3 gap-2 px-3 py-2 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 text-[10.5px]"
        >
          <div className="flex flex-col">
            <span className="text-[#071a1c]/60 font-semibold">Per Traveler</span>
            <span className="font-extrabold text-[#071a1c]">{formatINR(budgetBreakdown.perTraveler)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#071a1c]/60 font-semibold">Group / Day</span>
            <span className="font-extrabold text-[#071a1c]">{formatINR(budgetBreakdown.groupPerDay)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#071a1c]/60 font-semibold">Per Person / Day</span>
            <span className="font-extrabold text-[#0f4c47]">{formatINR(budgetBreakdown.perTravelerPerDay)}</span>
          </div>
        </div>

        {budgetBreakdown.budgetWarning && (
          <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-[11px] text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{budgetBreakdown.budgetWarning}</span>
          </div>
        )}
        {errors.budget && (
          <p className="text-red-600 text-[9.5px] font-semibold">{errors.budget}</p>
        )}
      </div>

      {/* 5. MULTI-SELECT TRAVEL STYLES */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
          <span>Travel Styles (Select one or more)</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {TRAVEL_STYLES.map((style) => {
            const isSelected = selectedStyles.includes(style);
            return (
              <button
                key={style}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleStyle(style)}
                className={`text-[11px] px-2.5 py-1 rounded-lg transition-all font-semibold cursor-pointer ${
                  isSelected
                    ? "bg-[#071a1c] text-[#9ce062] font-bold shadow-xs"
                    : "bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c] border border-[#071a1c]/10"
                }`}
              >
                {style}
              </button>
            );
          })}
        </div>
        {styleConflictMessage && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-[10.5px] text-amber-900">
            <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{styleConflictMessage}</span>
          </div>
        )}
        {errors.travelStyle && (
          <p className="text-red-600 text-[9.5px] font-semibold">{errors.travelStyle}</p>
        )}
      </div>

      {/* 6. PERSONALIZED TRAVEL INTERESTS ("What Do You Enjoy?") */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
            <span>What Do You Enjoy? (Optional)</span>
          </label>
          {selectedInterests.length > 0 && (
            <span className="text-[10px] font-bold text-[#0f4c47]">
              {selectedInterests.length} selected
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TRAVEL_INTERESTS.map((interest) => {
            const isSelected = selectedInterests.includes(interest);
            return (
              <button
                key={interest}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleInterest(interest)}
                className={`text-[10.5px] px-2.5 py-1 rounded-lg transition-all font-semibold cursor-pointer ${
                  isSelected
                    ? "bg-[#0f4c47] text-white font-bold shadow-xs"
                    : "bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c]/85 border border-[#071a1c]/10"
                }`}
              >
                {interest}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7. INTELLIGENT TARGET SEASON */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#071a1c]/70 flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[#0f4c47]" aria-hidden="true" />
            <span>Target Season</span>
          </label>
          <span
            id="season-mode-badge"
            className="text-[10px] font-bold text-[#0f4c47] bg-[#9ce062]/25 px-2 py-0.5 rounded-md"
          >
            {seasonSelection === "Auto"
              ? `Auto-suggested: ${effectiveSeason}`
              : `Manual: ${effectiveSeason}`}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SEASON_OPTIONS.map((s) => {
            const isSelected = seasonSelection === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSeasonSelection(s)}
                className={`text-[10.5px] px-3 py-1 rounded-lg transition-all font-semibold cursor-pointer ${
                  isSelected
                    ? "bg-[#071a1c] text-[#9ce062] font-bold shadow-xs"
                    : "bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c] border border-[#071a1c]/10"
                }`}
              >
                {s === "Auto" ? `Auto (${suggestedSeasonInfo.season})` : s}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-[#071a1c]/60">
          {seasonSelection === "Auto"
            ? `${suggestedSeasonInfo.reason} (seasonal guidance, not a live weather forecast).`
            : "Manually selected season override (seasonal guidance, not a live weather forecast)."}
        </p>
      </div>

      {/* 8. ADDITIONAL PREFERENCES (EXPANDABLE OPTIONAL TEXTAREA) */}
      <div className="flex flex-col gap-1.5 pt-1 border-t border-[#071a1c]/10">
        <button
          type="button"
          onClick={() => setShowOptionalPrefs((prev) => !prev)}
          aria-expanded={showOptionalPrefs}
          className="w-full flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#071a1c]/80 hover:text-[#0f4c47] py-1 cursor-pointer"
        >
          <span>Additional Preferences (Optional)</span>
          <span className="text-[10px] text-[#0f4c47]">
            {showOptionalPrefs ? "Hide" : additionalPreferences ? "Edit" : "+ Add"}
          </span>
        </button>

        {(showOptionalPrefs || additionalPreferences.length > 0) && (
          <div className="flex flex-col gap-1">
            <label htmlFor="additional-preferences-textarea" className="sr-only">
              Additional Preferences
            </label>
            <textarea
              id="additional-preferences-textarea"
              rows={2}
              maxLength={MAX_ADDITIONAL_PREFS_LENGTH}
              value={additionalPreferences}
              onChange={(e) => setAdditionalPreferences(e.target.value)}
              placeholder="Vegetarian food, avoid crowded places, family-friendly activities, wheelchair accessibility, preferred hotel type..."
              className="w-full px-3 py-2 bg-[#f7f9f4] border border-[#071a1c]/15 rounded-xl text-[#071a1c] text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] resize-y placeholder:text-[#071a1c]/40"
            />
            <div className="flex items-center justify-between text-[10px] text-[#071a1c]/60">
              <span>Treated strictly as trip preference data.</span>
              <span>
                {additionalPreferences.length}/{MAX_ADDITIONAL_PREFS_LENGTH}
              </span>
            </div>
            {errors.additionalPreferences && (
              <p className="text-red-600 text-[9.5px] font-semibold">
                {errors.additionalPreferences}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 9. DESTINATION INSPIRATION SECTION (CLICKABLE HEADER TOGGLE) */}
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
