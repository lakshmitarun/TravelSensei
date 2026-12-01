"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Destination } from "@/lib/recommendations/types";
import { TripItem } from "./TripCard";
import ItineraryDay, { ItineraryItem } from "./ItineraryDay";
import TripPhoto from "./TripPhoto";
import { FlightSearchWidget, FlightResultsList } from "@/components/flights";
import { FlightSearchRequest, FlightSearchResponseData } from "@/lib/flights/types";
import { TrainSearchForm, TrainResultsList, TrainSearchFormValues } from "@/components/trains";
import { TrainSearchData } from "@/lib/trains/types";
import { MultiLegResultsList } from "@/components/routing";
import { RoutingSearchData } from "@/lib/routing/types";
import { HotelSearchWidget, HotelResultsList } from "@/components/hotels";
import { HotelSearchParams, HotelSearchResult } from "@/lib/hotels/types";
import { RouteMapContainer } from "@/components/maps";
import { WeatherCard } from "@/components/weather";
import { CurrencyConverter } from "@/components/currency";
import { RestaurantSearch } from "@/components/restaurants";
import { AttractionSearch } from "@/components/attractions";
import { EventSearch } from "@/components/events";
import { MapCoordinate, RouteProfile } from "@/lib/maps/types";
import { GeocodingLocation } from "@/lib/geocoding/types";
import { format, parseISO, addDays } from "date-fns";
import {
  getTripDateRange,
  getTripStatus,
  getDaySchedule,
  calculateTripProgress,
  TripStatus,
} from "@/lib/trips/dates";

interface TripDetailsProps {
  trip: TripItem;
  itineraries: ItineraryItem[];
  destination?: Destination;
  originCoordinates?: MapCoordinate;
  onDeleteTrip?: () => void;
  isDeleting?: boolean;
}

function getDestinationCurrency(dest?: Destination): string {
  const loc = (dest?.state_country || "").toLowerCase();
  if (loc.includes("japan")) return "JPY";
  if (
    loc.includes("france") ||
    loc.includes("germany") ||
    loc.includes("italy") ||
    loc.includes("spain") ||
    loc.includes("europe")
  ) {
    return "EUR";
  }
  if (loc.includes("uk") || loc.includes("united kingdom") || loc.includes("london")) return "GBP";
  if (loc.includes("australia")) return "AUD";
  if (loc.includes("canada")) return "CAD";
  if (loc.includes("singapore")) return "SGD";
  if (loc.includes("thailand")) return "THB";
  return "INR";
}

export default function TripDetails({
  trip,
  itineraries,
  destination,
  originCoordinates: _initialOriginCoordinates,
  onDeleteTrip,
  isDeleting,
}: TripDetailsProps) {
  const destName = destination?.name || "Destination";
  const destLocation = destination?.state_country || "Verified Location";

  // Real Itinerary and Completion state
  const [currentItineraries, setCurrentItineraries] = useState<ItineraryItem[]>(itineraries);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [viewMode, setViewMode] = useState<"day" | "all">("day");
  const [updatingItineraryId, setUpdatingItineraryId] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [showDetailedBudget, setShowDetailedBudget] = useState<boolean>(false);
  const [showAllFeasibilityNotes, setShowAllFeasibilityNotes] = useState<boolean>(false);
  const dayTabRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const dayStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (viewMode !== "day") return;
    const container = dayStripRef.current;
    const el = dayTabRefs.current[selectedDayNumber];
    if (container && el) {
      const targetLeft = el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
      if (typeof container.scrollTo === "function") {
        container.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
      }
    } else if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [selectedDayNumber, viewMode]);

  // Sync state when incoming prop changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentItineraries(itineraries);
    }, 0);
    return () => clearTimeout(timer);
  }, [itineraries]);

  // Ensure itineraries are sorted by day_number ascending
  const sortedItineraries = [...currentItineraries].sort((a, b) => a.day_number - b.day_number);

  // Compute duration, date range, status and progress
  const totalDays = Math.max(1, sortedItineraries.length || 1);
  const dateRange = getTripDateRange(trip.travel_date, totalDays);
  const status: TripStatus = getTripStatus(trip.travel_date, totalDays, currentItineraries);
  const progress = calculateTripProgress(currentItineraries);

  // Calculate day numbers from 1 to totalDays
  const allDayNumbers = Array.from({ length: totalDays }, (_, i) => i + 1);

  // Highlight and select current calendar day when in progress, or default to Day 1
  useEffect(() => {
    if (trip.travel_date && sortedItineraries.length > 0) {
      const todayDay = sortedItineraries.find((it) => {
        const sched = getDaySchedule(trip.travel_date, it.day_number);
        return sched.isToday;
      });
      const timer = setTimeout(() => {
        if (todayDay) {
          setSelectedDayNumber(todayDay.day_number);
        } else {
          setSelectedDayNumber(sortedItineraries[0].day_number);
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [trip.travel_date, trip.id]);

  const formattedDate = dateRange.formattedRange;

  // Compute departure and return date suggestions for travel services
  const departureDateSuggestion = trip.travel_date || "";
  const returnDateSuggestion = dateRange.endDateStr || "";

  // Single active transportation state: "flights" | "trains" | "hotels" | "route" | "currency" | "restaurants" | "attractions" | "events" | null (default null)
  type ActiveTransport = "flights" | "trains" | "hotels" | "route" | "currency" | "restaurants" | "attractions" | "events" | null;
  const [activeTransport, setActiveTransport] = useState<ActiveTransport>(null);

  // Sync with URL hash for incoming deep linking (#trip-flights / #trip-trains / #trip-hotels / #trip-route / #trip-currency / #trip-restaurants / #trip-attractions / #trip-events)
  // Consumes and removes the hash so the address bar stays clean without hash during normal usage.
  useEffect(() => {
    const handleHash = () => {
      if (typeof window === "undefined") return;
      const hash = window.location.hash;
      if (hash === "#trip-flights") {
        setActiveTransport("flights");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-trains") {
        setActiveTransport("trains");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-hotels") {
        setActiveTransport("hotels");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-route") {
        setActiveTransport("route");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-currency") {
        setActiveTransport("currency");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-restaurants") {
        setActiveTransport("restaurants");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-attractions") {
        setActiveTransport("attractions");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (hash === "#trip-events") {
        setActiveTransport("events");
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        const el = document.getElementById("trip-transport");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    };

    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  // Route Planner: Explicit state separation
  // 1. searchQuery: User typing in the input (text only, NOT coordinates, NOT automatically selected origin)
  const [originQuery, setOriginQuery] = useState<string>("");
  // 2. selectedOrigin: Complete Open-Meteo GeocodingLocation when user explicitly selects a result
  const [selectedLocation, setSelectedLocation] = useState<GeocodingLocation | null>(null);
  const selectedOrigin = selectedLocation;
  // 3. originCoordinates: Derived strictly from selectedOrigin (never inferred from search text)
  const originCoordinates: MapCoordinate | null = selectedOrigin
    ? {
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
    }
    : null;
  // 4. geocodingSuggestions: Array of GeocodingLocation returned from /api/geocoding/search
  const [suggestions, setSuggestions] = useState<GeocodingLocation[]>([]);
  const [isSearchingOrigin, setIsSearchingOrigin] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const [selectedProfile, setSelectedProfile] = useState<RouteProfile>("driving-car");
  // 5. routeResult: Direction calculation state from /api/maps/directions
  const [hasCalculatedRoute, setHasCalculatedRoute] = useState<boolean>(false);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const originInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Debounced Open-Meteo Geocoding Autocomplete
  useEffect(() => {
    const trimmed = originQuery.trim();
    if (
      (selectedLocation && trimmed === selectedLocation.name) ||
      trimmed.length < 2
    ) {
      const resetTimer = setTimeout(() => {
        setSuggestions([]);
        setShowSuggestions(false);
        setIsSearchingOrigin(false);
        if (trimmed.length < 2) {
          setSearchError(null);
          setHasSearched(false);
        }
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const timer = setTimeout(async () => {
      setIsSearchingOrigin(true);
      setSearchError(null);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await fetch(
          `/api/geocoding/search?q=${encodeURIComponent(trimmed)}&count=5&language=en`,
          { signal: controller.signal }
        );
        const json = await res.json().catch(() => ({}));

        if (res.ok && json.success && Array.isArray(json.data?.results)) {
          setSuggestions(json.data.results);
          setShowSuggestions(true);
          setHighlightedIndex(-1);
          setHasSearched(true);
        } else {
          setSuggestions([]);
          setSearchError(json.message || "Unable to search locations. Please try again.");
          setShowSuggestions(true);
          setHasSearched(true);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setSuggestions([]);
        setSearchError("Unable to search locations. Please try again.");
        setShowSuggestions(true);
        setHasSearched(true);
      } finally {
        setIsSearchingOrigin(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [originQuery, selectedLocation]);

  const handleSelectLocation = (loc: GeocodingLocation) => {
    setSelectedLocation(loc);
    setOriginQuery(loc.name);
    setShowSuggestions(false);
    setSuggestions([]);
    setHighlightedIndex(-1);
    setSearchError(null);
    setHasCalculatedRoute(false);
    setRouteError(null);
  };

  const handleClearOrigin = () => {
    setOriginQuery("");
    setSelectedLocation(null);
    setSuggestions([]);
    setShowSuggestions(false);
    setHighlightedIndex(-1);
    setSearchError(null);
    setHasSearched(false);
    setHasCalculatedRoute(false);
    setRouteError(null);
    originInputRef.current?.focus();
  };

  const handleChangeOrigin = () => {
    setSelectedLocation(null);
    setOriginQuery("");
    setHasCalculatedRoute(false);
    setRouteError(null);
    setSuggestions([]);
    setShowSuggestions(false);
    setTimeout(() => {
      originInputRef.current?.focus();
    }, 50);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === "ArrowDown" && suggestions.length > 0) {
        e.preventDefault();
        setShowSuggestions(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter") {
      if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
        e.preventDefault();
        handleSelectLocation(suggestions[highlightedIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setShowSuggestions(false);
      setHighlightedIndex(-1);
    }
  };

  const isCalculateRouteEnabled =
    Boolean(selectedLocation) &&
    typeof selectedLocation?.latitude === "number" &&
    isFinite(selectedLocation.latitude) &&
    typeof selectedLocation?.longitude === "number" &&
    isFinite(selectedLocation.longitude) &&
    typeof destination?.latitude === "number" &&
    isFinite(destination.latitude) &&
    typeof destination?.longitude === "number" &&
    isFinite(destination.longitude) &&
    !isCalculatingRoute;

  const handleCalculateRoute = async () => {
    if (!isCalculateRouteEnabled || !selectedLocation || destination?.latitude === undefined || destination?.longitude === undefined) {
      return;
    }

    setIsCalculatingRoute(true);
    setRouteError(null);

    try {
      const queryParams = new URLSearchParams();
      queryParams.set("originLat", String(selectedLocation.latitude));
      queryParams.set("originLng", String(selectedLocation.longitude));
      queryParams.set("destinationLat", String(destination.latitude));
      queryParams.set("destinationLng", String(destination.longitude));
      queryParams.set("profile", selectedProfile);

      const res = await fetch(`/api/maps/directions?${queryParams.toString()}`);
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success) {
        setHasCalculatedRoute(true);
      } else {
        setRouteError(json.message || "Failed to calculate route directions.");
      }
    } catch {
      setRouteError("Network error calculating route directions. Please check your connection.");
    } finally {
      setIsCalculatingRoute(false);
    }
  };

  function formatLocationSubtitle(loc: GeocodingLocation): string {
    const parts: string[] = [];
    if (loc.admin1 && loc.admin1 !== loc.name) parts.push(loc.admin1);
    if (loc.country) parts.push(loc.country);
    else if (loc.countryCode) parts.push(loc.countryCode);
    return parts.join(", ");
  }

  // Flight search states
  const [flightData, setFlightData] = useState<FlightSearchResponseData | null>(null);
  const [isSearchingFlights, setIsSearchingFlights] = useState<boolean>(false);
  const [flightError, setFlightError] = useState<string | null>(null);

  const handleFlightSearch = async (params: FlightSearchRequest) => {
    setIsSearchingFlights(true);
    setFlightError(null);

    try {
      const res = await fetch("/api/flights/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(params),
      });

      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success && json.data) {
        setFlightData(json.data);
      } else {
        setFlightData(null);
        if (res.status === 401) {
          setFlightError("Please sign in to search live flights.");
        } else {
          setFlightError(json.message || "Failed to search flights. Please try again.");
        }
      }
    } catch {
      setFlightData(null);
      setFlightError("Network error while searching flights. Please check your connection.");
    } finally {
      setIsSearchingFlights(false);
    }
  };

  // Train search states
  const [trainData, setTrainData] = useState<TrainSearchData | null>(null);
  const [isSearchingTrains, setIsSearchingTrains] = useState<boolean>(false);
  const [trainError, setTrainError] = useState<string | null>(null);
  const [lastTrainSearchParams, setLastTrainSearchParams] = useState<TrainSearchFormValues | null>(null);

  // Connecting multi-leg route states
  const [connectingRouteData, setConnectingRouteData] = useState<RoutingSearchData | null>(null);
  const [isSearchingConnecting, setIsSearchingConnecting] = useState<boolean>(false);
  const [connectingError, setConnectingError] = useState<string | null>(null);

  const handleTrainSearch = async (values: TrainSearchFormValues) => {
    setIsSearchingTrains(true);
    setTrainError(null);
    setLastTrainSearchParams(values);
    setConnectingRouteData(null);
    setConnectingError(null);

    try {
      const queryParams = new URLSearchParams();
      queryParams.set("from", values.fromStation.code);
      queryParams.set("to", values.toStation.code);
      if (values.journeyDate) queryParams.set("date", values.journeyDate);
      if (values.type) queryParams.set("type", values.type);
      if (values.category) queryParams.set("category", values.category);
      if (typeof values.byCity === "boolean") queryParams.set("byCity", values.byCity ? "true" : "false");
      if (typeof values.live === "boolean") queryParams.set("live", values.live ? "true" : "false");

      const res = await fetch(`/api/trains/between?${queryParams.toString()}`);
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success && json.data) {
        setTrainData(json.data);
      } else {
        setTrainData(null);
        if (res.status === 401) {
          setTrainError("Please sign in to search trains.");
        } else {
          setTrainError(json.message || "Failed to search trains. Please try again.");
        }
      }
    } catch {
      setTrainData(null);
      setTrainError("Network error while searching trains. Please check your connection.");
    } finally {
      setIsSearchingTrains(false);
    }
  };

  const handleFindConnectingTrainRoutes = async () => {
    if (!lastTrainSearchParams) return;
    setIsSearchingConnecting(true);
    setConnectingError(null);

    try {
      const queryParams = new URLSearchParams();
      queryParams.set("origin", lastTrainSearchParams.fromStation.code);
      queryParams.set("destination", lastTrainSearchParams.toStation.code);
      queryParams.set("date", lastTrainSearchParams.journeyDate);
      queryParams.set("mode", "trains");
      if (lastTrainSearchParams.byCity) queryParams.set("byCity", "true");

      const res = await fetch(`/api/routing/search?${queryParams.toString()}`);
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success && json.data) {
        setConnectingRouteData(json.data);
      } else {
        setConnectingRouteData(null);
        if (res.status === 401) {
          setConnectingError("Please sign in to find connecting routes.");
        } else {
          setConnectingError(json.message || "No connecting routes found.");
        }
      }
    } catch {
      setConnectingRouteData(null);
      setConnectingError("Network error searching connecting routes. Please try again.");
    } finally {
      setIsSearchingConnecting(false);
    }
  };

  // Hotel search states
  const [hotelData, setHotelData] = useState<HotelSearchResult | null>(null);
  const [isSearchingHotels, setIsSearchingHotels] = useState<boolean>(false);
  const [hotelError, setHotelError] = useState<string | null>(null);
  const [lastHotelSearchParams, setLastHotelSearchParams] = useState<HotelSearchParams | null>(null);

  const handleHotelSearch = async (params: HotelSearchParams) => {
    setIsSearchingHotels(true);
    setHotelError(null);
    setLastHotelSearchParams(params);

    try {
      const queryParams = new URLSearchParams();
      if (params.destination) queryParams.set("destination", params.destination);
      if (params.city) queryParams.set("city", params.city);
      if (params.countryCode) queryParams.set("countryCode", params.countryCode);
      if (params.checkin) queryParams.set("checkin", params.checkin);
      if (params.checkout) queryParams.set("checkout", params.checkout);
      if (params.adults) queryParams.set("adults", String(params.adults));
      if (params.children !== undefined) queryParams.set("children", String(params.children));
      if (params.rooms) queryParams.set("rooms", String(params.rooms));
      if (params.currency) queryParams.set("currency", params.currency);

      const res = await fetch(`/api/hotels/search?${queryParams.toString()}`);
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success && json.data) {
        setHotelData(json.data);
      } else {
        setHotelData(null);
        if (res.status === 401) {
          setHotelError("Please sign in to search live hotels.");
        } else {
          setHotelError(json.message || "Failed to search hotels. Please try again.");
        }
      }
    } catch {
      setHotelData(null);
      setHotelError("Network error while searching hotels. Please check your connection.");
    } finally {
      setIsSearchingHotels(false);
    }
  };

  // Activity and Day Completion Handlers
  const handleToggleActivity = async (dayNumber: number, activityIndex: number) => {
    const targetItin = currentItineraries.find((it) => it.day_number === dayNumber);
    if (!targetItin || !targetItin.id) return;

    const currentSchedule = targetItin.schedule_data || {};
    const currentActivities = Array.isArray(currentSchedule.activities)
      ? [...currentSchedule.activities]
      : [];

    if (activityIndex < 0 || activityIndex >= currentActivities.length) return;

    const currentActivity = currentActivities[activityIndex];
    const newCompleted = !currentActivity.completed;

    const updatedActivities = currentActivities.map((act, i) =>
      i === activityIndex ? { ...act, completed: newCompleted } : act
    );

    const allCompleted =
      updatedActivities.length > 0 && updatedActivities.every((a) => Boolean(a.completed));

    const updatedScheduleData = {
      ...currentSchedule,
      completed: allCompleted,
      activities: updatedActivities,
    };

    const prevItineraries = currentItineraries;
    setCurrentItineraries((prev) =>
      prev.map((it) =>
        it.id === targetItin.id ? { ...it, schedule_data: updatedScheduleData } : it
      )
    );
    setUpdatingItineraryId(targetItin.id);
    setUpdateError(null);

    try {
      const res = await fetch("/api/itineraries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: targetItin.id,
          schedule_data: updatedScheduleData,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setCurrentItineraries(prevItineraries);
        setUpdateError(data.message || "Failed to update activity. Please retry.");
      } else if (data.itinerary) {
        setCurrentItineraries((prev) =>
          prev.map((it) => (it.id === targetItin.id ? data.itinerary : it))
        );
      }
    } catch (err: unknown) {
      setCurrentItineraries(prevItineraries);
      setUpdateError("Network error while updating activity.");
    } finally {
      setUpdatingItineraryId(null);
    }
  };

  const handleToggleDay = async (dayNumber: number) => {
    const targetItin = currentItineraries.find((it) => it.day_number === dayNumber);
    if (!targetItin || !targetItin.id) return;

    const currentSchedule = targetItin.schedule_data || {};
    const currentActivities = Array.isArray(currentSchedule.activities)
      ? [...currentSchedule.activities]
      : [];

    const isCurrentlyDone =
      Boolean(currentSchedule.completed) ||
      (currentActivities.length > 0 && currentActivities.every((a) => Boolean(a.completed)));
    const newDone = !isCurrentlyDone;

    const updatedActivities = currentActivities.map((act) => ({
      ...act,
      completed: newDone,
    }));

    const updatedScheduleData = {
      ...currentSchedule,
      completed: newDone,
      activities: updatedActivities,
    };

    const prevItineraries = currentItineraries;
    setCurrentItineraries((prev) =>
      prev.map((it) =>
        it.id === targetItin.id ? { ...it, schedule_data: updatedScheduleData } : it
      )
    );
    setUpdatingItineraryId(targetItin.id);
    setUpdateError(null);

    try {
      const res = await fetch("/api/itineraries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: targetItin.id,
          schedule_data: updatedScheduleData,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setCurrentItineraries(prevItineraries);
        setUpdateError(data.message || "Failed to update day. Please retry.");
      } else if (data.itinerary) {
        setCurrentItineraries((prev) =>
          prev.map((it) => (it.id === targetItin.id ? data.itinerary : it))
        );
      }
    } catch (err: unknown) {
      setCurrentItineraries(prevItineraries);
      setUpdateError("Network error while updating day.");
    } finally {
      setUpdatingItineraryId(null);
    }
  };

  const handlePrevDay = () => {
    if (selectedDayNumber > 1) {
      setSelectedDayNumber((prev) => prev - 1);
    }
  };

  const handleNextDay = () => {
    if (selectedDayNumber < totalDays) {
      setSelectedDayNumber((prev) => prev + 1);
    }
  };

  const selectedItinerary = currentItineraries.find((it) => it.day_number === selectedDayNumber);
  const selectedDaySchedule = getDaySchedule(trip.travel_date, selectedDayNumber);

  return (
    <div className="w-full bg-surface-container-lowest rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-xl border border-surface-container-high/60 flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* 1. Destination Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-surface-container-high/40 pb-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {trip.status || "Planned Trip"}
            </span>
            <span className="text-on-surface-variant/40">•</span>
            <span className="text-[11px] font-medium text-on-surface-variant capitalize">
              {trip.travel_style || "Personalized Style"}
            </span>
          </div>
          <h1 className="font-headline-lg text-2xl sm:text-4xl font-extrabold text-on-surface tracking-tight">
            {destName}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant flex items-center gap-1.5 font-medium">
            <span className="material-symbols-outlined text-[16px] text-primary">location_on</span>
            <span>{destLocation}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onDeleteTrip && (
            <button
              type="button"
              onClick={onDeleteTrip}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              title="Delete Trip"
            >
              <span className="material-symbols-outlined text-[15px]">delete</span>
              <span>Delete</span>
            </button>
          )}

          <Link
            href="/planning"
            prefetch={false}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-xs hover:shadow transition-all"
          >
            <span>+ Plan Trip</span>
          </Link>
        </div>
      </div>

      {/* 2. Overview Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 p-4 rounded-xl bg-surface-container-low border border-surface-container-high/50 text-xs">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
            Travel Dates
          </span>
          <span className="font-bold text-on-surface text-sm sm:text-base">
            {dateRange.formattedRange}
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
            Duration
          </span>
          <span className="font-bold text-on-surface text-sm sm:text-base">
            {dateRange.formattedDuration}
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
            Estimated Budget
          </span>
          <span className="font-bold text-primary text-sm sm:text-base">
            ₹{trip.budget ? trip.budget.toLocaleString("en-IN") : "0"}
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
            Trip Status
          </span>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span
              className={`w-2 h-2 rounded-full ${status === "In Progress"
                ? "bg-emerald-500 animate-pulse"
                : status === "Upcoming"
                  ? "bg-[#0f4c47]"
                  : "bg-slate-400"
                }`}
            />
            <span className="font-bold text-on-surface text-sm sm:text-base">
              {status}
            </span>
          </div>
        </div>
      </div>

      {/* 3. DESTINATION WEATHER & FORECAST SECTION */}
      <WeatherCard
        latitude={destination?.latitude}
        longitude={destination?.longitude}
        locationName={destName}
        startDate={trip.travel_date}
        endDate={dateRange.endDateStr}
      />

      {/* 4. LIVE TRANSPORTATION, STAY & EXPLORER SELECTOR SECTION */}
      <div className="relative flex flex-col gap-6" id="trip-transport">
        {/* Deep linking anchor hooks for #trip-flights, #trip-trains, #trip-hotels, #trip-route, #trip-currency, and #trip-restaurants */}
        <div id="trip-flights" className="absolute -top-24 pointer-events-none" aria-hidden="true" />
        <div id="trip-trains" className="absolute -top-24 pointer-events-none" aria-hidden="true" />
        <div id="trip-hotels" className="absolute -top-24 pointer-events-none" aria-hidden="true" />
        <div id="trip-route" className="absolute -top-24 pointer-events-none" aria-hidden="true" />
        <div id="trip-currency" className="absolute -top-24 pointer-events-none" aria-hidden="true" />
        <div id="trip-restaurants" className="absolute -top-24 pointer-events-none" aria-hidden="true" />
        <div id="trip-attractions" className="absolute -top-24 pointer-events-none" aria-hidden="true" />

        {/* Active Travel Service Header with Close Button */}
        {activeTransport && (
          <div
            id="trip-transport-selector"
            className="w-full flex items-center justify-between px-4 py-3 bg-surface-container-low rounded-2xl border border-surface-container-high/60 shadow-xs animate-in fade-in duration-200"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center shadow-xs">
                <span className="material-symbols-outlined text-[18px]">
                  {activeTransport === "flights" && "flight"}
                  {activeTransport === "trains" && "train"}
                  {activeTransport === "hotels" && "hotel"}
                  {activeTransport === "route" && "explore"}
                  {activeTransport === "currency" && "currency_exchange"}
                  {activeTransport === "restaurants" && "lunch_dining"}
                  {activeTransport === "attractions" && "attractions"}
                  {activeTransport === "events" && "confirmation_number"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-on-surface-variant font-medium uppercase tracking-wider">
                  Travel Service
                </span>
                <span className="text-sm font-bold text-on-surface capitalize">
                  {activeTransport === "flights" && "Flights Search & Live Fares"}
                  {activeTransport === "trains" && "Trains Search & Schedules"}
                  {activeTransport === "hotels" && "Hotel Search & Stays"}
                  {activeTransport === "route" && "Route Planner & Smart GPS"}
                  {activeTransport === "currency" && "Currency Converter"}
                  {activeTransport === "restaurants" && "Nearby Restaurants & Dining"}
                  {activeTransport === "attractions" && "Nearby Attractions & Sights"}
                  {activeTransport === "events" && "Upcoming Events & Festivals"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTransport(null)}
              className="text-xs font-bold text-on-surface-variant hover:text-on-surface px-3 py-1.5 rounded-lg hover:bg-surface-container transition-colors cursor-pointer border border-surface-container-high/50"
            >
              ✕ Close
            </button>
          </div>
        )}

        {/* Flight Search Panel */}
        {activeTransport === "flights" && (
          <div id="flight-search-panel" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <FlightSearchWidget
              initialDepartureDate={departureDateSuggestion}
              initialReturnDate={returnDateSuggestion}
              onSearch={handleFlightSearch}
              isLoading={isSearchingFlights}
            />

            <FlightResultsList
              data={flightData}
              isLoading={isSearchingFlights}
              error={flightError}
              onRetry={() => {
                if (flightData) {
                  handleFlightSearch({
                    origin: flightData.origin,
                    destination: flightData.destination,
                    departure_date: flightData.departureDate,
                    return_date: flightData.returnDate,
                  });
                }
              }}
            />
          </div>
        )}

        {/* Train Search Panel */}
        {activeTransport === "trains" && (
          <div id="train-search-panel" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <TrainSearchForm
              initialDepartureDate={trip.travel_date || undefined}
              onSearch={handleTrainSearch}
              isLoading={isSearchingTrains}
            />

            <TrainResultsList
              data={trainData}
              isLoading={isSearchingTrains}
              error={trainError}
              onRetry={() => {
                if (lastTrainSearchParams) {
                  handleTrainSearch(lastTrainSearchParams);
                }
              }}
              onFindConnectingRoutes={handleFindConnectingTrainRoutes}
              isSearchingConnecting={isSearchingConnecting}
            />

            {/* Connecting Routes Section */}
            {(connectingRouteData || isSearchingConnecting || connectingError) && (
              <div className="pt-4 border-t border-surface-container-high/60 flex flex-col gap-4 animate-in fade-in duration-300">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[22px]">alt_route</span>
                  <h3 className="font-headline-sm text-lg font-bold text-on-surface">
                    Connecting Routes via Interchange Hubs
                  </h3>
                </div>
                <MultiLegResultsList
                  data={connectingRouteData}
                  isLoading={isSearchingConnecting}
                  error={connectingError}
                  onRetry={handleFindConnectingTrainRoutes}
                />
              </div>
            )}
          </div>
        )}

        {/* Hotel Search Panel */}
        {activeTransport === "hotels" && (
          <div id="hotel-search-panel" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <HotelSearchWidget
              initialDestination={destination?.name || (destName !== "Destination" ? destName : "")}
              initialCheckinDate={departureDateSuggestion}
              initialCheckoutDate={returnDateSuggestion}
              onSearch={handleHotelSearch}
              isLoading={isSearchingHotels}
            />

            <HotelResultsList
              data={hotelData}
              isLoading={isSearchingHotels}
              error={hotelError}
              onRetry={() => {
                if (lastHotelSearchParams) {
                  handleHotelSearch(lastHotelSearchParams);
                }
              }}
            />
          </div>
        )}

        {/* Route Planner Panel */}
        {activeTransport === "route" && (
          <div id="route-planner-panel" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <div id="trip-route-planner" className="flex flex-col gap-4">
              {hasCalculatedRoute && selectedLocation && destination?.latitude !== undefined && destination?.longitude !== undefined ? (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-surface-container-low rounded-2xl border border-surface-container-high/60 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
                      <span className="text-primary font-bold">{selectedLocation.name}</span>
                      <span className="material-symbols-outlined text-[16px] text-on-surface-variant">arrow_forward</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">{destName}</span>
                    </div>
                    <button
                      type="button"
                      id="btn-change-origin"
                      onClick={handleChangeOrigin}
                      className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">edit</span>
                      <span>Change Origin</span>
                    </button>
                  </div>

                  <RouteMapContainer
                    origin={{ latitude: selectedLocation.latitude, longitude: selectedLocation.longitude }}
                    destination={{ latitude: destination.latitude, longitude: destination.longitude }}
                    originLabel={selectedLocation.name}
                    destinationLabel={destName}
                    initialProfile={selectedProfile}
                  />
                </div>
              ) : (
                <div className="bg-surface-container-low rounded-3xl p-6 sm:p-7 border border-surface-container-high/60 shadow-xs flex flex-col gap-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[24px]">explore</span>
                    </div>
                    <div className="flex flex-col">
                      <h3 className="font-headline-sm text-base sm:text-lg font-extrabold text-on-surface">
                        Route Planner
                      </h3>
                      {destination?.latitude !== undefined && destination?.longitude !== undefined ? (
                        <p className="text-xs text-on-surface-variant">
                          Destination coordinates verified: {destName} ({destination.latitude.toFixed(4)}, {destination.longitude.toFixed(4)})
                        </p>
                      ) : (
                        <p className="text-xs text-on-surface-variant">
                          Destination: {destName}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Origin Search / Autocomplete Control */}
                  <div id="origin-selector" className="flex flex-col gap-3 relative">
                    <label htmlFor="origin-city-input" className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[18px]">location_on</span>
                      <span>Select Origin</span>
                    </label>

                    <div className="relative flex items-center">
                      <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant text-[20px] pointer-events-none">
                        search
                      </span>
                      <input
                        id="origin-city-input"
                        ref={originInputRef}
                        type="text"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={showSuggestions}
                        aria-controls="origin-suggestions-list"
                        aria-activedescendant={highlightedIndex >= 0 ? `origin-option-${highlightedIndex}` : undefined}
                        value={originQuery}
                        onChange={(e) => {
                          const val = e.target.value;
                          setOriginQuery(val);
                          if (selectedLocation && val !== selectedLocation.name) {
                            setSelectedLocation(null);
                            setHasCalculatedRoute(false);
                          }
                        }}
                        onKeyDown={handleInputKeyDown}
                        onFocus={() => {
                          if (suggestions.length > 0) {
                            setShowSuggestions(true);
                          }
                        }}
                        placeholder="Search origin city..."
                        className="w-full pl-11 pr-24 py-3 bg-surface-container-lowest border border-surface-container-high rounded-2xl text-sm font-medium text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-xs"
                      />

                      <div className="absolute right-3 flex items-center gap-1.5">
                        {isSearchingOrigin && (
                          <div
                            id="origin-loading-spinner"
                            className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin mr-1"
                            title="Searching locations..."
                          />
                        )}
                        {originQuery && (
                          <button
                            type="button"
                            id="btn-clear-origin"
                            onClick={handleClearOrigin}
                            className="px-2.5 py-1 text-xs font-bold text-on-surface-variant hover:text-on-surface rounded-lg hover:bg-surface-container-high/40 transition-colors cursor-pointer"
                            title="Clear origin"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Autocomplete Suggestions Dropdown */}
                    {showSuggestions && (
                      <div
                        id="origin-suggestions-list"
                        role="listbox"
                        aria-label="Origin location suggestions"
                        className="absolute top-full left-0 right-0 mt-1 z-30 bg-surface-container-lowest border border-surface-container-high rounded-2xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
                      >
                        {isSearchingOrigin && (
                          <div className="p-3 text-xs text-on-surface-variant flex items-center gap-2">
                            <div className="w-3.5 h-3.5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                            <span>Searching locations...</span>
                          </div>
                        )}

                        {!isSearchingOrigin && searchError && (
                          <div className="p-3 text-xs text-rose-600 bg-rose-50/50 flex items-center justify-between gap-2">
                            <span>{searchError}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setOriginQuery((prev) => prev);
                              }}
                              className="font-bold underline cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        )}

                        {!isSearchingOrigin && !searchError && suggestions.length === 0 && hasSearched && (
                          <div className="p-3 text-xs text-on-surface-variant">
                            No locations found for &apos;{originQuery.trim()}&apos;.
                          </div>
                        )}

                        {suggestions.length > 0 && (
                          <ul className="max-h-60 overflow-y-auto divide-y divide-surface-container-high/40">
                            {suggestions.map((loc, idx) => {
                              const isSelected = highlightedIndex === idx;
                              const subtitle = formatLocationSubtitle(loc);
                              return (
                                <li
                                  key={`${loc.latitude}-${loc.longitude}-${idx}`}
                                  id={`origin-option-${idx}`}
                                  role="option"
                                  aria-selected={isSelected}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelectLocation(loc);
                                  }}
                                  onMouseEnter={() => setHighlightedIndex(idx)}
                                  className={`px-4 py-2.5 flex items-center justify-between cursor-pointer transition-colors ${isSelected
                                    ? "bg-primary/10 text-primary"
                                    : "hover:bg-surface-container text-on-surface"
                                    }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                                      location_city
                                    </span>
                                    <div className="flex flex-col">
                                      <span className="text-xs sm:text-sm font-bold">{loc.name}</span>
                                      {subtitle && (
                                        <span className="text-[11px] text-on-surface-variant font-medium">
                                          {subtitle}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span className="text-[10px] font-mono text-on-surface-variant opacity-70">
                                    {loc.latitude.toFixed(3)}, {loc.longitude.toFixed(3)}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                      <span className="material-symbols-outlined text-[15px] text-primary">info</span>
                      <span>Search will resolve locations using Open-Meteo.</span>
                    </div>
                  </div>

                  {/* Selected Origin Summary & Explicit Calculate Route CTA */}
                  {destination?.latitude !== undefined && destination?.longitude !== undefined && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-surface-container-lowest border border-surface-container-high/60 flex flex-col gap-4 animate-in fade-in duration-200">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        {/* Origin Card */}
                        {selectedLocation ? (
                          <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low border border-primary/30">
                            <div className="flex items-start gap-2.5">
                              <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">trip_origin</span>
                              <div>
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary">Selected Origin</span>
                                  <span className="text-emerald-600 material-symbols-outlined text-[15px]" title="Location verified">
                                    check_circle
                                  </span>
                                </div>
                                <span className="font-bold text-on-surface block text-sm">
                                  {selectedLocation.name}
                                </span>
                                {formatLocationSubtitle(selectedLocation) && (
                                  <span className="text-xs text-on-surface-variant block font-medium">
                                    {formatLocationSubtitle(selectedLocation)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="text-on-surface-variant text-[11px] font-mono shrink-0">
                              {selectedLocation.latitude.toFixed(4)}, {selectedLocation.longitude.toFixed(4)}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-surface-container border border-dashed border-surface-container-high text-on-surface-variant">
                            <span className="material-symbols-outlined text-[20px]">search</span>
                            <span>Type and select an origin city above</span>
                          </div>
                        )}

                        {/* Destination Card */}
                        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-surface-container-low border border-emerald-600/30">
                          <span className="material-symbols-outlined text-emerald-700 dark:text-emerald-400 text-[20px] shrink-0 mt-0.5">
                            pin_drop
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Destination</span>
                              <span className="text-emerald-600 material-symbols-outlined text-[15px]" title="Trip destination">
                                check_circle
                              </span>
                            </div>
                            <span className="font-bold text-on-surface block text-sm truncate">
                              {destName}
                            </span>
                            {destLocation && (
                              <span className="text-xs text-on-surface-variant block font-medium">
                                {destLocation}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Route Profile Selector & Calculate CTA Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-surface-container-high/40">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-on-surface-variant">Profile:</span>
                          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-surface-container-high/60 gap-1">
                            {(
                              [
                                { id: "driving-car", label: "Driving", icon: "directions_car" },
                                { id: "cycling-regular", label: "Cycling", icon: "directions_bike" },
                                { id: "foot-walking", label: "Walking", icon: "directions_walk" },
                              ] as const
                            ).map((prof) => (
                              <button
                                key={prof.id}
                                type="button"
                                onClick={() => setSelectedProfile(prof.id)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${selectedProfile === prof.id
                                  ? "bg-primary text-white shadow-xs"
                                  : "text-on-surface-variant hover:text-on-surface"
                                  }`}
                              >
                                <span className="material-symbols-outlined text-[15px]">{prof.icon}</span>
                                <span>{prof.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                          {/* Get Directions (TravelSensei Route Preview) */}
                          <button
                            type="button"
                            id="btn-calculate-route"
                            disabled={!isCalculateRouteEnabled}
                            onClick={handleCalculateRoute}
                            className={`px-4 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5 ${isCalculateRouteEnabled
                              ? "bg-primary hover:bg-primary-container hover:shadow-md cursor-pointer"
                              : "bg-surface-container-highest text-on-surface-variant/50 cursor-not-allowed opacity-60"
                              }`}
                            title={!isCalculateRouteEnabled ? "Select a valid origin from suggestions to preview route" : "Preview route in TravelSensei"}
                            aria-label="Get Directions: Preview route in TravelSensei"
                          >
                            {isCalculatingRoute ? (
                              <>
                                <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                                <span>Calculating route...</span>
                              </>
                            ) : (
                              <>
                                <span className="material-symbols-outlined text-[17px]">directions</span>
                                <span>Get Directions</span>
                              </>
                            )}
                          </button>

                          {/* Open in Google Maps (Actual Navigation with origin and destination coordinates, no GPS requested) */}
                          <button
                            type="button"
                            id="btn-open-google-maps-planner"
                            disabled={!isCalculateRouteEnabled}
                            onClick={() => {
                              if (!selectedLocation || destination?.latitude === undefined || destination?.longitude === undefined) return;
                              const url = `https://www.google.com/maps/dir/?api=1&origin=${selectedLocation.latitude},${selectedLocation.longitude}&destination=${destination.latitude},${destination.longitude}&travelmode=driving`;
                              window.open(url, "_blank", "noopener,noreferrer");
                            }}
                            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border ${isCalculateRouteEnabled
                              ? "bg-surface-container hover:bg-surface-container-high text-on-surface border-surface-container-high cursor-pointer shadow-xs"
                              : "bg-surface-container-low text-on-surface-variant/40 border-surface-container-high/40 cursor-not-allowed opacity-50"
                              }`}
                            title={!isCalculateRouteEnabled ? "Select a valid origin to navigate in Google Maps" : "Navigate with Google Maps"}
                            aria-label="Open in Google Maps: Navigate with Google Maps"
                          >
                            <span className="material-symbols-outlined text-[17px] text-primary">map</span>
                            <span>Open in Google Maps</span>
                            <span className="material-symbols-outlined text-[13px] opacity-60">open_in_new</span>
                          </button>
                        </div>
                      </div>

                      {routeError && (
                        <div className="p-3 text-xs text-rose-700 bg-rose-50 rounded-xl border border-rose-200/80 flex items-center justify-between gap-2">
                          <span>{routeError}</span>
                          <button
                            type="button"
                            onClick={handleCalculateRoute}
                            className="font-bold underline cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Currency Converter Panel */}
        {activeTransport === "currency" && (
          <div id="currency-converter-panel" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <CurrencyConverter
              initialAmount={trip.budget && trip.budget > 0 ? trip.budget : 100}
              initialFrom="USD"
              initialTo={getDestinationCurrency(destination)}
            />
          </div>
        )}

        {/* Nearby Restaurants Panel */}
        {activeTransport === "restaurants" && (
          <div id="restaurant-search-panel-container" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <RestaurantSearch
              latitude={destination?.latitude}
              longitude={destination?.longitude}
              locationName={destName}
            />
          </div>
        )}

        {/* Nearby Attractions Panel */}
        {activeTransport === "attractions" && (
          <div id="attraction-search-panel-container" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <AttractionSearch
              latitude={destination?.latitude}
              longitude={destination?.longitude}
              destinationName={destName}
              stateCountry={destLocation}
              destinationType={destination?.destination_type || undefined}
              travelStyles={destination?.travel_styles || undefined}
              activities={destination?.activities || undefined}
              description={destination?.description || undefined}
            />
          </div>
        )}

        {/* Upcoming Events Panel */}
        {activeTransport === "events" && (
          <div id="event-search-panel-container" className="flex flex-col gap-6 animate-in fade-in duration-200">
            <EventSearch
              destinationName={destName}
              stateCountry={destLocation}
              destination={destination}
              itineraries={itineraries}
              travelDate={trip.travel_date || undefined}
            />
          </div>
        )}
      </div>

      {/* 4. ITINERARY DAYS TIMELINE & PROGRESS */}
      <div className="flex flex-col gap-4 sm:gap-6 min-w-0 max-w-full" id="trip-itinerary-timeline">
        {/* Header with Title and Overall Progress */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3 sm:p-6 bg-surface-container-lowest rounded-2xl sm:rounded-3xl border border-surface-container-high/50 shadow-sm">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-md shrink-0">
              <span className="material-symbols-outlined text-[18px] sm:text-[26px]">calendar_month</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[10.5px] sm:text-xs font-extrabold text-[#0f4c47] uppercase tracking-wider">
                  Trip Itinerary
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${status === "In Progress"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : status === "Upcoming"
                      ? "bg-[#9ce062]/25 text-[#071a1c] border border-[#9ce062]/40"
                      : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                >
                  {status}
                </span>
              </div>
              <h2 className="font-serif text-lg sm:text-3xl font-bold text-[#071a1c] leading-tight">
                Daily Schedule &amp; Progress
              </h2>
            </div>
          </div>

          {/* Progress Overview Summary */}
          {sortedItineraries.length > 0 && (
            <div className="flex flex-col sm:items-end gap-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#071a1c]/70 font-semibold">Overall Progress:</span>
                <span className="font-extrabold text-[#071a1c]">
                  {progress.totalActivities > 0
                    ? `${progress.completedActivities} of ${progress.totalActivities} activities (${progress.percentComplete}%)`
                    : `${progress.completedDays} of ${progress.totalDays} days`}
                </span>
              </div>
              <div className="w-full sm:w-48 bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${progress.percentComplete === 100
                    ? "bg-emerald-600"
                    : status === "In Progress"
                      ? "bg-[#9ce062]"
                      : "bg-[#0f4c47]"
                    }`}
                  style={{ width: `${progress.percentComplete}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Error notification if update failed */}
        {updateError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-4 text-rose-900 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-rose-600 text-lg">error</span>
              <span>{updateError}</span>
            </div>
            <button
              onClick={() => setUpdateError(null)}
              className="text-rose-700 hover:text-rose-900 font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Saved Trip Planning Metadata (Compact Responsive Summary & Expandable Budget Breakdown) */}
        {(() => {
          const dayOneMeta = currentItineraries.find((it) => it.day_number === 1)?.schedule_data?.trip_meta as
            | {
              departure_city?: string | null;
              total_travelers?: number;
              adults?: number;
              children?: number;
              interests?: string[];
              journey_summary?: {
                has_departure_city?: boolean;
                departure_city?: string | null;
                departure_date?: string;
                destination_arrival_date?: string;
                expected_return_arrival_date?: string;
                recommended_transport_mode?: string;
              };
              reconciled_budget?: {
                user_total_budget_inr: number;
                total_estimated_inr: number;
                remaining_or_overspend_inr: number;
                is_within_budget: boolean;
                has_missing_prices: boolean;
                estimated_per_traveler_inr?: number;
                estimated_group_per_day_inr?: number;
                items?: Array<{
                  label: string;
                  sharing_mode: "shared" | "per_person";
                  travelers_or_rooms: number;
                  nights_or_days: number;
                  unit_cost_inr: number | null;
                  estimated_total_inr: number | null;
                }>;
                disclaimer?: string;
              };
              feasibility_warnings?: string[];
            }
            | undefined;
          if (!dayOneMeta) return null;
          const adultsCount = dayOneMeta.adults ?? 1;
          const childrenCount = dayOneMeta.children ?? 0;
          const travelerLabel = `${adultsCount} ${adultsCount === 1 ? "Adult" : "Adults"}${childrenCount > 0 ? `, ${childrenCount} ${childrenCount === 1 ? "Child" : "Children"}` : ""
            }`;
          const formatShort = (iso?: string) => {
            if (!iso) return "";
            try {
              return format(parseISO(iso), "d MMM yyyy");
            } catch {
              return iso;
            }
          };

          return (
            <div className="bg-white rounded-2xl p-3 sm:p-5 border border-[#071a1c]/10 shadow-xs flex flex-col gap-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-xs sm:text-sm text-[#071a1c]">
                  Trip Summary &amp; Reconciled Budget
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#f7f9f4] border border-[#071a1c]/10 font-bold text-[11px] text-[#071a1c]">
                  {travelerLabel}
                </span>
              </div>

              {dayOneMeta.journey_summary?.has_departure_city && (() => {
                const rawMode = dayOneMeta.journey_summary.recommended_transport_mode || "Train / Flight";
                const usesTrain = /train|rail/i.test(rawMode);
                const usesFlight = /flight|air/i.test(rawMode) && !usesTrain;
                const suggestedModeLabel = usesTrain
                  ? "Train (Est. ~12h)"
                  : usesFlight
                    ? "Flight (Est. ~1.5h + airport)"
                    : rawMode;
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                    <div className="p-2 sm:p-2.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 min-w-0">
                      <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">From</span>
                      <span className="font-bold text-[#071a1c] truncate block">
                        {dayOneMeta.journey_summary.departure_city}
                      </span>
                    </div>
                    <div className="p-2 sm:p-2.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 min-w-0">
                      <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">To</span>
                      <span className="font-bold text-[#071a1c] truncate block">{destName}</span>
                    </div>
                    <div className="p-2 sm:p-2.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 min-w-0">
                      <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Arrival</span>
                      <span className="font-bold text-[#071a1c]">
                        {formatShort(dayOneMeta.journey_summary.destination_arrival_date)}
                      </span>
                    </div>
                    <div className="p-2 sm:p-2.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 min-w-0">
                      <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Return Arrival</span>
                      <span className="font-bold text-[#071a1c]">
                        {formatShort(dayOneMeta.journey_summary.expected_return_arrival_date)}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-4 p-2 sm:p-2.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 flex flex-wrap items-center justify-between gap-1">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[#071a1c]/60 mr-1.5">Suggested Mode:</span>
                        <span className="font-bold text-[#071a1c]">{suggestedModeLabel}</span>
                      </div>
                      <span className="text-[10px] text-[#071a1c]/60">
                        Estimate only — check live schedules
                      </span>
                    </div>
                  </div>
                );
              })()}

              {dayOneMeta.reconciled_budget && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
                    <span>
                      Budget: <strong>₹{dayOneMeta.reconciled_budget.user_total_budget_inr.toLocaleString("en-IN")}</strong> • Est. Total: <strong>₹{dayOneMeta.reconciled_budget.total_estimated_inr.toLocaleString("en-IN")}</strong>
                    </span>
                    <span
                      className={`font-extrabold ${dayOneMeta.reconciled_budget.has_missing_prices
                        ? "text-amber-700"
                        : dayOneMeta.reconciled_budget.is_within_budget
                          ? "text-emerald-700"
                          : "text-rose-700"
                        }`}
                    >
                      {dayOneMeta.reconciled_budget.has_missing_prices
                        ? "Incomplete Estimates"
                        : dayOneMeta.reconciled_budget.is_within_budget
                          ? `Remaining: ₹${dayOneMeta.reconciled_budget.remaining_or_overspend_inr.toLocaleString("en-IN")}`
                          : `Est. Overspend: ₹${Math.abs(dayOneMeta.reconciled_budget.remaining_or_overspend_inr).toLocaleString("en-IN")}`}
                    </span>
                  </div>

                  {Array.isArray(dayOneMeta.reconciled_budget.items) && dayOneMeta.reconciled_budget.items.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowDetailedBudget((prev) => !prev)}
                        aria-expanded={showDetailedBudget}
                        className="text-[11px] font-bold text-[#0f4c47] hover:underline cursor-pointer"
                      >
                        {showDetailedBudget ? "Hide Detailed Budget Breakdown ▲" : "View Detailed Budget Breakdown ▼"}
                      </button>

                      {showDetailedBudget && (
                        <div className="mt-2 divide-y divide-[#071a1c]/10 border border-[#071a1c]/10 rounded-xl overflow-hidden">
                          {dayOneMeta.reconciled_budget.items.map((item, idx) => (
                            <div key={idx} className="p-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#f7f9f4]/60">
                              <div className="flex flex-col">
                                <span className="font-bold text-[#071a1c]">{item.label}</span>
                                <span className="text-[10.5px] text-[#071a1c]/60">
                                  {item.sharing_mode === "shared" ? "Shared" : "Per person"} • {item.travelers_or_rooms} × {item.nights_or_days} day/night(s)
                                  {item.unit_cost_inr !== null ? ` @ Est. ₹${item.unit_cost_inr.toLocaleString("en-IN")}` : ""}
                                </span>
                              </div>
                              <span className="font-extrabold text-[#071a1c]">
                                {item.estimated_total_inr !== null ? `Est. ₹${item.estimated_total_inr.toLocaleString("en-IN")}` : "Estimate needed"}
                              </span>
                            </div>
                          ))}
                          {dayOneMeta.reconciled_budget.disclaimer && (
                            <div className="p-2.5 text-[10.5px] text-[#071a1c]/60 italic bg-white">
                              {dayOneMeta.reconciled_budget.disclaimer}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {Array.isArray(dayOneMeta.feasibility_warnings) && dayOneMeta.feasibility_warnings.length > 0 && (() => {
                const notes = dayOneMeta.feasibility_warnings;
                const visibleNotes = showAllFeasibilityNotes ? notes : notes.slice(0, 2);
                return (
                  <div className="p-2.5 sm:p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col gap-1">
                    <strong className="text-[11px] sm:text-xs">Schedule &amp; Feasibility Notes</strong>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] leading-snug">
                      {visibleNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                    {notes.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setShowAllFeasibilityNotes((p) => !p)}
                        className="self-start text-[10.5px] font-bold text-amber-900 underline cursor-pointer mt-0.5"
                      >
                        {showAllFeasibilityNotes ? "Show fewer notes" : `Show ${notes.length - 2} more note(s)`}
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })()}

        {sortedItineraries.length > 0 ? (
          <div className="flex flex-col gap-6">
            {/* DAY SELECTOR / TIMELINE TABS */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#071a1c]/70 px-0.5">
                <span className="font-bold flex items-center gap-1 whitespace-nowrap">
                  <span className="material-symbols-outlined text-[16px] text-[#0f4c47]">timeline</span>
                  <span>Select Day</span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode("day")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${viewMode === "day"
                      ? "bg-[#071a1c] text-[#9ce062]"
                      : "text-[#071a1c]/70 hover:text-[#071a1c]"
                      }`}
                  >
                    Day View
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("all")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${viewMode === "all"
                      ? "bg-[#071a1c] text-[#9ce062]"
                      : "text-[#071a1c]/70 hover:text-[#071a1c]"
                      }`}
                  >
                    All Days
                  </button>
                </div>
              </div>

              {/* Day Selector Strip: fits <=3 days on mobile, horizontal scroll for 4+ days */}
              <div
                ref={dayStripRef}
                className={`w-full max-w-full min-w-0 pb-2 pt-1 ${allDayNumbers.length <= 3
                  ? "grid grid-cols-3 sm:flex sm:items-center gap-2"
                  : "overflow-x-auto flex items-center gap-2 scroll-smooth no-scrollbar"
                  }`}
              >
                {allDayNumbers.map((dNum) => {
                  const scheduleInfo = getDaySchedule(trip.travel_date, dNum);
                  const itinForDay = currentItineraries.find((it) => it.day_number === dNum);
                  const isDayDone = itinForDay
                    ? Boolean(itinForDay.schedule_data?.completed) ||
                    (Array.isArray(itinForDay.schedule_data?.activities) &&
                      itinForDay.schedule_data.activities.length > 0 &&
                      itinForDay.schedule_data.activities.every((a) => Boolean(a.completed)))
                    : false;
                  const isSelected = selectedDayNumber === dNum && viewMode === "day";
                  const compactDate = scheduleInfo.formattedShort || scheduleInfo.formattedMedium || `Day ${dNum}`;

                  return (
                    <button
                      key={dNum}
                      ref={(el) => {
                        dayTabRefs.current[dNum] = el;
                      }}
                      type="button"
                      onClick={() => {
                        setSelectedDayNumber(dNum);
                        setViewMode("day");
                      }}
                      className={`${allDayNumbers.length <= 3 ? "min-w-0 sm:min-w-[125px]" : "shrink-0 min-w-[96px] sm:min-w-[125px]"
                        } p-2 sm:p-3 rounded-xl sm:rounded-2xl flex flex-col gap-0.5 sm:gap-1 border transition-all text-left cursor-pointer ${isSelected
                          ? "bg-[#071a1c] text-white border-[#071a1c] shadow-md ring-2 ring-[#9ce062]"
                          : isDayDone
                            ? "bg-emerald-50/80 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                            : "bg-white text-[#071a1c] border-slate-200 hover:border-[#0f4c47]/40 hover:bg-slate-50"
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-wide ${isSelected
                            ? "text-[#9ce062]"
                            : isDayDone
                              ? "text-emerald-700"
                              : "text-[#0f4c47]"
                            }`}
                        >
                          Day {dNum}
                        </span>

                        {/* Status Icon */}
                        {isDayDone ? (
                          <span className="material-symbols-outlined text-[15px] text-emerald-600">
                            check_circle
                          </span>
                        ) : scheduleInfo.isToday ? (
                          <span className="w-2 h-2 rounded-full bg-[#9ce062] animate-pulse"></span>
                        ) : null}
                      </div>

                      <span
                        className={`text-xs sm:text-sm font-bold truncate ${isSelected ? "text-white" : "text-[#071a1c]"
                          }`}
                      >
                        {compactDate}
                      </span>

                      {/* Today Chip */}
                      {scheduleInfo.isToday && (
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full w-fit ${isSelected
                            ? "bg-[#9ce062] text-[#071a1c]"
                            : "bg-[#071a1c] text-[#9ce062]"
                            }`}
                        >
                          Today
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FOCUSED DAY VIEW */}
            {viewMode === "day" ? (
              <div className="flex flex-col gap-6">
                {selectedItinerary ? (
                  <ItineraryDay
                    key={selectedItinerary.id || selectedItinerary.day_number}
                    itinerary={selectedItinerary}
                    destinationName={destName}
                    formattedDate={selectedDaySchedule.formattedFull}
                    isToday={selectedDaySchedule.isToday}
                    onToggleActivity={(actIdx) => handleToggleActivity(selectedDayNumber, actIdx)}
                    onToggleDay={() => handleToggleDay(selectedDayNumber)}
                    isUpdating={updatingItineraryId === selectedItinerary.id}
                  />
                ) : (
                  /* Empty state for this specific day */
                  <div className="bg-surface-container-lowest rounded-3xl p-8 sm:p-12 text-center shadow-md border border-surface-container-high/50 flex flex-col items-center gap-4">
                    <span className="material-symbols-outlined text-on-surface-variant text-[44px]">
                      calendar_today
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-serif text-xl sm:text-2xl font-bold text-on-surface">
                        Day {selectedDayNumber} ({selectedDaySchedule.formattedMedium})
                      </h3>
                      <p className="text-xs sm:text-sm text-on-surface-variant max-w-md">
                        No activities have been recorded for Day {selectedDayNumber} yet. You can use the AI planner to generate day-by-day plans.
                      </p>
                    </div>
                    <Link
                      href="/planning"
                      prefetch={false}
                      className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-md transition-all mt-1"
                    >
                      Plan Activities
                    </Link>
                  </div>
                )}

                {/* Previous & Next Day Navigation Footer Controls */}
                <div className="flex items-center justify-between gap-2 p-3 sm:p-4 bg-surface-container-low rounded-2xl border border-surface-container-high/50">
                  <button
                    type="button"
                    onClick={handlePrevDay}
                    disabled={selectedDayNumber <= 1}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-[#071a1c] border border-slate-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                    <span className="sm:hidden">Prev</span>
                    <span className="hidden sm:inline">Previous Day</span>
                  </button>

                  <span className="text-xs font-extrabold text-[#071a1c]/80 whitespace-nowrap">
                    Day {selectedDayNumber} of {totalDays}
                  </span>

                  <button
                    type="button"
                    onClick={handleNextDay}
                    disabled={selectedDayNumber >= totalDays}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-[#071a1c] border border-slate-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="sm:hidden">Next</span>
                    <span className="hidden sm:inline">Next Day</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            ) : (
              /* ALL DAYS TIMELINE VIEW */
              <div className="flex flex-col gap-6">
                {sortedItineraries.map((itinerary) => {
                  const scheduleInfo = getDaySchedule(trip.travel_date, itinerary.day_number);
                  return (
                    <ItineraryDay
                      key={itinerary.id || itinerary.day_number}
                      itinerary={itinerary}
                      destinationName={destName}
                      formattedDate={scheduleInfo.formattedFull}
                      isToday={scheduleInfo.isToday}
                      onToggleActivity={(actIdx) => handleToggleActivity(itinerary.day_number, actIdx)}
                      onToggleDay={() => handleToggleDay(itinerary.day_number)}
                      isUpdating={updatingItineraryId === itinerary.id}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Entire Trip has zero itinerary rows */
          <div className="bg-surface-container-lowest rounded-3xl p-10 text-center shadow-md border border-surface-container-high/50 flex flex-col items-center gap-4">
            <span className="material-symbols-outlined text-on-surface-variant text-[48px]">event_busy</span>
            <h3 className="font-headline-sm text-lg font-bold text-on-surface">
              No itinerary days recorded yet
            </h3>
            <p className="text-xs sm:text-sm text-on-surface-variant max-w-md">
              This trip was created without daily itinerary details. You can generate a full AI itinerary using the planner.
            </p>
            <Link
              href="/planning"
              prefetch={false}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-md transition-all mt-2"
            >
              Generate Itinerary
            </Link>
          </div>
        )}
      </div>

      {/* 4. FOOTER NAVIGATION */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 sm:p-5 bg-surface-container-low rounded-2xl border border-surface-container-high/50">
        <span className="text-xs text-on-surface-variant flex items-center gap-1.5 text-center sm:text-left">
          <span className="material-symbols-outlined text-emerald-600 text-[18px] shrink-0">verified</span>
          <span>Verified saved trip from your TravelSensei account.</span>
        </span>

        <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2.5 w-full sm:w-auto">
          <Link
            href="/my-trips"
            prefetch={false}
            className="px-4 py-2 rounded-xl border border-surface-container-high bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-on-surface transition-colors whitespace-nowrap"
          >
            All Trips
          </Link>
          <Link
            href="/planning"
            prefetch={false}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-sm transition-all whitespace-nowrap"
          >
            Plan Another Trip
          </Link>
        </div>
      </div>
    </div>
  );
}
