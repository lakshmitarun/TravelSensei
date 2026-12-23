"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/auth/AuthContext";
import { FlightSearchWidget, FlightResultsList } from "@/components/flights";
import { FlightSearchRequest, FlightSearchResponseData } from "@/lib/flights/types";
import { TrainSearchForm, TrainResultsList, TrainSearchFormValues } from "@/components/trains";
import { TrainSearchData } from "@/lib/trains/types";
import { MultiLegResultsList } from "@/components/routing";
import { RoutingSearchData } from "@/lib/routing/types";
import { HotelSearchWidget, HotelResultsList } from "@/components/hotels";
import { HotelSearchParams, HotelSearchResult } from "@/lib/hotels/types";
import { RouteMapContainer } from "@/components/maps";
import { CurrencyConverter } from "@/components/currency";
import { RestaurantSearch } from "@/components/restaurants";
import { AttractionSearch } from "@/components/attractions";
import { EventSearch } from "@/components/events";
import { MapCoordinate, RouteProfile } from "@/lib/maps/types";
import { GeocodingLocation } from "@/lib/geocoding/types";
import { fetchJsonCached, invalidateFetchCache } from "@/lib/client/fetchCache";
import {
  Plane,
  Train,
  Hotel,
  MapPin,
  CircleDollarSign,
  UtensilsCrossed,
  Sparkles,
  Ticket,
  Compass,
} from "lucide-react";

type ServiceId =
  | "flights"
  | "trains"
  | "hotels"
  | "route-planner"
  | "currency"
  | "restaurants"
  | "attractions"
  | "events";

const SERVICES_NAV = [
  { id: "flights", label: "Flights", icon: Plane, emoji: "✈️", path: "/services/flights" },
  { id: "trains", label: "Trains", icon: Train, emoji: "🚆", path: "/services/trains" },
  { id: "hotels", label: "Hotels", icon: Hotel, emoji: "🏨", path: "/services/hotels" },
  { id: "route-planner", label: "Route Planner", icon: MapPin, emoji: "🗺️", path: "/services/route-planner" },
  { id: "currency", label: "Currency", icon: CircleDollarSign, emoji: "💱", path: "/services/currency" },
  { id: "restaurants", label: "Restaurants", icon: UtensilsCrossed, emoji: "🍽️", path: "/services/restaurants" },
  { id: "attractions", label: "Attractions", icon: Sparkles, emoji: "🎡", path: "/services/attractions" },
  { id: "events", label: "Events", icon: Ticket, emoji: "🎟️", path: "/services/events" },
];

const FALLBACK_RESTAURANT_DESTINATIONS = [
  { name: "Goa", lat: 15.2993, lng: 74.124 },
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "Delhi", lat: 28.6139, lng: 77.209 },
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { name: "Kerala (Kochi)", lat: 9.9312, lng: 76.2673 },
];

const FALLBACK_ATTRACTION_DESTINATIONS = [
  { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { name: "Goa", lat: 15.2993, lng: 74.124 },
  { name: "Manali", lat: 32.2396, lng: 77.1887 },
  { name: "Kerala", lat: 9.9312, lng: 76.2673 },
  { name: "Agra", lat: 27.1767, lng: 78.0081 },
  { name: "Varanasi", lat: 25.3176, lng: 82.9739 },
];

const FALLBACK_EVENT_DESTINATIONS = [
  { name: "Goa", lat: 15.2993, lng: 74.124 },
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "Delhi", lat: 28.6139, lng: 77.209 },
  { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
];

function normalizeServiceId(idParam: string): ServiceId {
  const clean = idParam.toLowerCase();
  if (clean === "routing" || clean === "route" || clean === "route-planner") return "route-planner";
  if (clean === "currency-converter" || clean === "currency") return "currency";
  if (clean === "trains" || clean === "train") return "trains";
  if (clean === "hotels" || clean === "hotel") return "hotels";
  if (clean === "restaurants" || clean === "restaurant") return "restaurants";
  if (clean === "attractions" || clean === "attraction") return "attractions";
  if (clean === "events" || clean === "event") return "events";
  return "flights";
}

export default function TravelServicePage() {
  const params = useParams();
  const rawService = (params?.service as string) || "flights";
  const activeService = normalizeServiceId(rawService);
  const serviceNavRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const nav = serviceNavRef.current;
    if (!nav) return;

    const revealActiveService = () => {
      const activeLink = nav.querySelector<HTMLAnchorElement>('[aria-current="page"]');
      if (!activeLink) return;

      const navBounds = nav.getBoundingClientRect();
      const linkBounds = activeLink.getBoundingClientRect();
      if (linkBounds.left >= navBounds.left && linkBounds.right <= navBounds.right) return;

      // Scroll only the service strip, keeping the page's vertical position intact.
      nav.scrollTo({
        left: nav.scrollLeft + linkBounds.left - navBounds.left - (nav.clientWidth - linkBounds.width) / 2,
        behavior: "instant",
      });
    };

    revealActiveService();
    const observer = new ResizeObserver(revealActiveService);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [activeService]);

  // Shared auth state from RootLayout-hydrated AuthProvider
  const {
    isAuthenticated,
    user: currentUser,
    setUnauthenticated,
  } = useAuth();

  // 1. FLIGHTS STATE & HANDLER
  const [flightData, setFlightData] = useState<FlightSearchResponseData | null>(null);
  const [isSearchingFlights, setIsSearchingFlights] = useState<boolean>(false);
  const [flightError, setFlightError] = useState<string | null>(null);
  const [lastFlightParams, setLastFlightParams] = useState<FlightSearchRequest | null>(null);
  const flightAbortRef = useRef<AbortController | null>(null);

  const handleFlightSearch = async (searchParams: FlightSearchRequest) => {
    if (flightAbortRef.current) {
      flightAbortRef.current.abort();
    }
    const controller = new AbortController();
    flightAbortRef.current = controller;

    setIsSearchingFlights(true);
    setFlightError(null);
    setLastFlightParams(searchParams);

    try {
      const res = await fetch("/api/flights/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(searchParams),
        signal: controller.signal,
      });
      const json = await res.json().catch(() => ({}));

      if (controller.signal.aborted) return;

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
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setFlightData(null);
      setFlightError("Network error while searching flights. Please check your connection.");
    } finally {
      if (!controller.signal.aborted) {
        setIsSearchingFlights(false);
      }
    }
  };

  // 2. TRAINS STATE & HANDLER
  const [trainData, setTrainData] = useState<TrainSearchData | null>(null);
  const [isSearchingTrains, setIsSearchingTrains] = useState<boolean>(false);
  const [trainError, setTrainError] = useState<string | null>(null);
  const [lastTrainParams, setLastTrainParams] = useState<TrainSearchFormValues | null>(null);

  const [connectingRouteData, setConnectingRouteData] = useState<RoutingSearchData | null>(null);
  const [isSearchingConnecting, setIsSearchingConnecting] = useState<boolean>(false);
  const [connectingError, setConnectingError] = useState<string | null>(null);

  const handleTrainSearch = async (values: TrainSearchFormValues) => {
    setIsSearchingTrains(true);
    setTrainError(null);
    setLastTrainParams(values);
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
    if (!lastTrainParams) return;
    setIsSearchingConnecting(true);
    setConnectingError(null);

    try {
      const queryParams = new URLSearchParams();
      queryParams.set("origin", lastTrainParams.fromStation.code);
      queryParams.set("destination", lastTrainParams.toStation.code);
      queryParams.set("date", lastTrainParams.journeyDate);
      queryParams.set("mode", "trains");
      if (lastTrainParams.byCity) queryParams.set("byCity", "true");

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

  // 3. HOTELS STATE & HANDLER
  const [hotelData, setHotelData] = useState<HotelSearchResult | null>(null);
  const [isSearchingHotels, setIsSearchingHotels] = useState<boolean>(false);
  const [hotelError, setHotelError] = useState<string | null>(null);
  const [lastHotelParams, setLastHotelParams] = useState<HotelSearchParams | null>(null);

  const handleHotelSearch = async (searchParams: HotelSearchParams) => {
    setIsSearchingHotels(true);
    setHotelError(null);
    setLastHotelParams(searchParams);

    try {
      const queryParams = new URLSearchParams();
      if (searchParams.destination) queryParams.set("destination", searchParams.destination);
      if (searchParams.city) queryParams.set("city", searchParams.city);
      if (searchParams.countryCode) queryParams.set("countryCode", searchParams.countryCode);
      if (searchParams.checkin) queryParams.set("checkin", searchParams.checkin);
      if (searchParams.checkout) queryParams.set("checkout", searchParams.checkout);
      if (searchParams.adults) queryParams.set("adults", String(searchParams.adults));
      if (searchParams.children !== undefined) queryParams.set("children", String(searchParams.children));
      if (searchParams.rooms) queryParams.set("rooms", String(searchParams.rooms));
      if (searchParams.currency) queryParams.set("currency", searchParams.currency);

      const res = await fetch(`/api/hotels/search?${queryParams.toString()}`);
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success && json.data) {
        setHotelData(json.data);
      } else {
        setHotelData(null);
        if (res.status === 401) {
          setHotelError("Please sign in to search hotels.");
        } else {
          setHotelError(json.message || "No hotels found matching your search criteria.");
        }
      }
    } catch {
      setHotelData(null);
      setHotelError("Network error while searching hotels. Please check your connection.");
    } finally {
      setIsSearchingHotels(false);
    }
  };

  // 4. ROUTE PLANNER STATE & HANDLERS
  const [originQuery, setOriginQuery] = useState<string>("");
  const [selectedOrigin, setSelectedOrigin] = useState<GeocodingLocation | null>(null);
  const [originSuggestions, setOriginSuggestions] = useState<GeocodingLocation[]>([]);
  const [isSearchingOrigin, setIsSearchingOrigin] = useState<boolean>(false);
  const [showOriginSuggestions, setShowOriginSuggestions] = useState<boolean>(false);

  const [destinationQuery, setDestinationQuery] = useState<string>("");
  const [selectedDestination, setSelectedDestination] = useState<GeocodingLocation | null>(null);
  const [destSuggestions, setDestSuggestions] = useState<GeocodingLocation[]>([]);
  const [isSearchingDest, setIsSearchingDest] = useState<boolean>(false);
  const [showDestSuggestions, setShowDestSuggestions] = useState<boolean>(false);

  const [selectedProfile, setSelectedProfile] = useState<RouteProfile>("driving-car");
  const [isRouteCalculated, setIsRouteCalculated] = useState<boolean>(false);

  // Search Origin Suggestions
  useEffect(() => {
    const trimmed = originQuery.trim();
    if (
      (selectedOrigin && trimmed === selectedOrigin.name) ||
      trimmed.length < 2
    ) {
      const resetTimer = setTimeout(() => {
        setOriginSuggestions([]);
        setShowOriginSuggestions(false);
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingOrigin(true);
      try {
        const res = await fetch(`/api/geocoding/search?q=${encodeURIComponent(trimmed)}&count=5&language=en`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (!controller.signal.aborted && res.ok && json.success && Array.isArray(json.data?.results)) {
          setOriginSuggestions(json.data.results);
          setShowOriginSuggestions(true);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        setOriginSuggestions([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingOrigin(false);
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [originQuery, selectedOrigin]);

  // Search Destination Suggestions
  useEffect(() => {
    const trimmed = destinationQuery.trim();
    if (
      (selectedDestination && trimmed === selectedDestination.name) ||
      trimmed.length < 2
    ) {
      const resetTimer = setTimeout(() => {
        setDestSuggestions([]);
        setShowDestSuggestions(false);
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingDest(true);
      try {
        const res = await fetch(`/api/geocoding/search?q=${encodeURIComponent(trimmed)}&count=5&language=en`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (!controller.signal.aborted && res.ok && json.success && Array.isArray(json.data?.results)) {
          setDestSuggestions(json.data.results);
          setShowDestSuggestions(true);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        setDestSuggestions([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingDest(false);
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [destinationQuery, selectedDestination]);

  // 5. RESTAURANTS / ATTRACTIONS / EVENTS DESTINATION STATE & DYNAMIC TRIP SYNC
  const [plannedDestinations, setPlannedDestinations] = useState<
    { name: string; lat: number; lng: number }[]
  >([]);
  const [exploreCity, setExploreCity] = useState<string>("Goa");
  const [exploreCoords, setExploreCoords] = useState<{ latitude: number; longitude: number }>({
    latitude: 15.2993,
    longitude: 74.124,
  });

  const handleSelectExploreCity = (name: string, lat: number, lng: number) => {
    setExploreCity(name);
    setExploreCoords({ latitude: lat, longitude: lng });
  };

  // Dynamically fetch and sync planned destinations strictly from current existing trips
  const fetchPlannedDestinations = async () => {
    try {
      const [tripsRes, destsRes] = await Promise.all([
        fetchJsonCached<{ success?: boolean; trips?: Array<{ destination_id: string }> }>("/api/trips", 30000),
        fetchJsonCached<{ success?: boolean; destinations?: Array<{ id: string; name: string; latitude: number; longitude: number }> }>("/api/destinations", 300000),
      ]);

      if (!tripsRes.ok || !destsRes.ok) {
        setPlannedDestinations([]);
        return;
      }

      const tripsData = tripsRes.data;
      const destsData = destsRes.data;

      if (
        tripsData?.success &&
        Array.isArray(tripsData.trips) &&
        destsData?.success &&
        Array.isArray(destsData.destinations)
      ) {
        const destsMap = new Map<string, { name: string; latitude: number; longitude: number }>();
        for (const d of destsData.destinations) {
          destsMap.set(d.id, {
            name: d.name,
            latitude: d.latitude,
            longitude: d.longitude,
          });
        }

        const seenNames = new Set<string>();
        const currentPlanned: { name: string; lat: number; lng: number }[] = [];

        for (const trip of tripsData.trips) {
          const dest = destsMap.get(trip.destination_id);
          if (dest && typeof dest.latitude === "number" && typeof dest.longitude === "number") {
            const trimmedName = dest.name.trim();
            if (!seenNames.has(trimmedName.toLowerCase())) {
              seenNames.add(trimmedName.toLowerCase());
              currentPlanned.push({
                name: trimmedName,
                lat: dest.latitude,
                lng: dest.longitude,
              });
            }
          }
        }

        setPlannedDestinations(currentPlanned);

        // If the currently selected exploreCity is not in the remaining planned trips,
        // update selection appropriately.
        if (currentPlanned.length > 0) {
          const matchesCurrent = currentPlanned.some(
            (p) => p.name.toLowerCase() === exploreCity.toLowerCase()
          );
          if (!matchesCurrent) {
            setExploreCity(currentPlanned[0].name);
            setExploreCoords({
              latitude: currentPlanned[0].lat,
              longitude: currentPlanned[0].lng,
            });
          }
        }
      } else {
        setPlannedDestinations([]);
      }
    } catch {
      setPlannedDestinations([]);
    }
  };

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void fetchPlannedDestinations();
    }, 0);

    // Re-fetch only when trips are explicitly updated (invalidating trips cache)
    const handleTripsChanged = () => {
      invalidateFetchCache("/api/trips");
      void fetchPlannedDestinations();
    };

    window.addEventListener("trips-updated", handleTripsChanged);

    return () => {
      clearTimeout(initialTimer);
      window.removeEventListener("trips-updated", handleTripsChanged);
    };
  }, []);

  return (
    <div className="bg-[#f8faf6] font-sans text-[#0a1c1d] antialiased min-h-screen flex flex-col">
      {/* GLOBAL NAVBAR */}
      <Navbar
        activeNav="services"
        isAuthenticated={isAuthenticated}
        currentUser={currentUser}
        onLogoutSuccess={setUnauthenticated}
      />

      {/* MAIN CONTENT AREA */}
      <main className="w-full pt-[76px] flex-1 pb-20">
        {/* Top Header & Service Quick Switcher */}
        <div className="bg-[#071a1c] text-white py-8 sm:py-10 px-4 sm:px-8 border-b border-white/10 shadow-md">
          <div className="max-w-[1440px] mx-auto flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
                  Independent Travel Suite
                </h1>
                <p className="text-xs sm:text-sm text-white/70">
                  Search flights, trains, stays, routes, FX rates, dining, and sights freely anytime without creating a trip.
                </p>
              </div>

              {/* My Trips Shortcut */}
              <Link
                href="/my-trips"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-semibold text-white transition-colors self-start sm:self-auto shadow-sm"
              >
                <Compass className="w-4 h-4 text-[#9ce062]" />
                <span>View My Trips</span>
              </Link>
            </div>

            {/* In-Page Quick Switcher Bar (All 8 Services) */}
            <nav
              ref={serviceNavRef}
              aria-label="Travel services"
              className="flex min-w-0 items-center gap-2 overflow-x-auto overscroll-x-contain py-1 scrollbar-none"
            >
              {SERVICES_NAV.map((s) => {
                const isActive = activeService === s.id;
                const Icon = s.icon;
                return (
                  <Link
                    key={s.id}
                    href={s.path}
                    scroll={false}
                    aria-current={isActive ? "page" : undefined}
                    className={`inline-flex shrink-0 items-center gap-2 border px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9ce062] ${
                      isActive
                        ? "bg-[#9ce062] text-[#071a1c] border-transparent shadow-md"
                        : "bg-white/10 hover:bg-white/15 text-white/80 hover:text-white border border-white/10"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{s.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* ACTIVE SERVICE CONTENT CONTAINER */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 mt-8">
          {/* 1. FLIGHTS */}
          {activeService === "flights" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <FlightSearchWidget
                initialDepartureDate=""
                initialReturnDate=""
                onSearch={handleFlightSearch}
                isLoading={isSearchingFlights}
              />
              <FlightResultsList
                data={flightData}
                isLoading={isSearchingFlights}
                error={flightError}
                onRetry={() => {
                  if (lastFlightParams) {
                    handleFlightSearch(lastFlightParams);
                  }
                }}
              />
            </div>
          )}

          {/* 2. TRAINS */}
          {activeService === "trains" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <TrainSearchForm
                onSearch={handleTrainSearch}
                isLoading={isSearchingTrains}
              />
              <TrainResultsList
                data={trainData}
                isLoading={isSearchingTrains}
                error={trainError}
                onFindConnectingRoutes={handleFindConnectingTrainRoutes}
                isSearchingConnecting={isSearchingConnecting}
              />
              {connectingRouteData && (
                <div className="mt-4">
                  <MultiLegResultsList
                    data={connectingRouteData}
                    isLoading={isSearchingConnecting}
                    error={connectingError}
                  />
                </div>
              )}
            </div>
          )}

          {/* 3. HOTELS */}
          {activeService === "hotels" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <HotelSearchWidget
                onSearch={handleHotelSearch}
                isLoading={isSearchingHotels}
              />
              <HotelResultsList
                data={hotelData}
                isLoading={isSearchingHotels}
                error={hotelError}
                onRetry={() => {
                  if (lastHotelParams) {
                    handleHotelSearch(lastHotelParams);
                  }
                }}
              />
            </div>
          )}

          {/* 4. ROUTE PLANNER */}
          {activeService === "route-planner" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <div className="bg-surface-container-low rounded-3xl p-6 sm:p-8 border border-surface-container-high/60 shadow-xs flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[24px]">explore</span>
                  </div>
                  <div>
                    <h3 className="font-headline-sm text-lg sm:text-xl font-extrabold text-on-surface">
                      Interactive Route Planner & GPS
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Calculate turn-by-turn routes between any two cities or coordinates with real-time transit modes.
                    </p>
                  </div>
                </div>

                {/* Origin & Destination City Selectors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative">
                  {/* Origin */}
                  <div className="flex flex-col gap-2 relative">
                    <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[18px]">trip_origin</span>
                      <span>Origin Location</span>
                    </label>
                    <input
                      type="text"
                      value={originQuery}
                      onChange={(e) => {
                        setOriginQuery(e.target.value);
                        if (selectedOrigin && e.target.value !== selectedOrigin.name) {
                          setSelectedOrigin(null);
                          setIsRouteCalculated(false);
                        }
                      }}
                      placeholder="e.g., Mumbai, Maharashtra"
                      className="w-full px-4 py-3 bg-white border border-surface-container-high rounded-xl text-sm font-medium text-on-surface focus:ring-2 focus:ring-primary/40 focus:outline-none"
                    />
                    {showOriginSuggestions && originSuggestions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 z-30 bg-white border border-surface-container-high rounded-xl shadow-xl overflow-hidden">
                        {originSuggestions.map((loc, idx) => (
                          <div
                            key={`${loc.name}-${idx}`}
                            onClick={() => {
                              setSelectedOrigin(loc);
                              setOriginQuery(loc.name);
                              setShowOriginSuggestions(false);
                            }}
                            className="p-3 text-xs font-semibold hover:bg-surface-container cursor-pointer border-b border-surface-container-high/40 last:border-none"
                          >
                            <span className="font-bold">{loc.name}</span>
                            {loc.country && <span className="text-on-surface-variant ml-1">({loc.country})</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Destination */}
                  <div className="flex flex-col gap-2 relative">
                    <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-emerald-600 text-[18px]">pin_drop</span>
                      <span>Destination Location</span>
                    </label>
                    <input
                      type="text"
                      value={destinationQuery}
                      onChange={(e) => {
                        setDestinationQuery(e.target.value);
                        if (selectedDestination && e.target.value !== selectedDestination.name) {
                          setSelectedDestination(null);
                          setIsRouteCalculated(false);
                        }
                      }}
                      placeholder="e.g., Goa, India"
                      className="w-full px-4 py-3 bg-white border border-surface-container-high rounded-xl text-sm font-medium text-on-surface focus:ring-2 focus:ring-primary/40 focus:outline-none"
                    />
                    {showDestSuggestions && destSuggestions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 z-30 bg-white border border-surface-container-high rounded-xl shadow-xl overflow-hidden">
                        {destSuggestions.map((loc, idx) => (
                          <div
                            key={`${loc.name}-${idx}`}
                            onClick={() => {
                              setSelectedDestination(loc);
                              setDestinationQuery(loc.name);
                              setShowDestSuggestions(false);
                            }}
                            className="p-3 text-xs font-semibold hover:bg-surface-container cursor-pointer border-b border-surface-container-high/40 last:border-none"
                          >
                            <span className="font-bold">{loc.name}</span>
                            {loc.country && <span className="text-on-surface-variant ml-1">({loc.country})</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Profile Selector & Calculate Button */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-surface-container-high/40">
                  <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center">
                    <span className="text-xs font-bold text-on-surface-variant">Profile:</span>
                    <div className="inline-flex max-w-full flex-wrap p-1 rounded-xl bg-white border border-surface-container-high/60 gap-1">
                      {(
                        [
                          { id: "driving-car", label: "Driving", icon: "directions_car" },
                          { id: "cycling-regular", label: "Cycling", icon: "directions_bike" },
                          { id: "foot-walking", label: "Walking", icon: "directions_walk" },
                        ] as const
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedProfile(p.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                            selectedProfile === p.id
                              ? "bg-primary text-white shadow-xs"
                              : "text-on-surface-variant hover:text-on-surface"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">{p.icon}</span>
                          <span>{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!selectedOrigin || !selectedDestination}
                    onClick={() => setIsRouteCalculated(true)}
                    className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm transition-all flex items-center gap-2 ${
                      selectedOrigin && selectedDestination
                        ? "bg-primary hover:bg-primary-container cursor-pointer shadow-md"
                        : "bg-surface-container-highest text-on-surface-variant/50 cursor-not-allowed opacity-60"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">route</span>
                    <span>Calculate & Preview Route</span>
                  </button>
                </div>
              </div>

              {/* Render Map once calculated */}
              {isRouteCalculated && selectedOrigin && selectedDestination && (
                <div className="bg-surface-container-low rounded-3xl p-6 border border-surface-container-high/60 shadow-xs flex flex-col gap-4">
                  <RouteMapContainer
                    origin={{ latitude: selectedOrigin.latitude, longitude: selectedOrigin.longitude }}
                    destination={{ latitude: selectedDestination.latitude, longitude: selectedDestination.longitude }}
                    originLabel={selectedOrigin.name}
                    destinationLabel={selectedDestination.name}
                    initialProfile={selectedProfile}
                  />
                </div>
              )}
            </div>
          )}

          {/* 5. CURRENCY CONVERTER */}
          {activeService === "currency" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <CurrencyConverter initialAmount={1000} initialFrom="USD" initialTo="INR" />
            </div>
          )}

          {/* 6. RESTAURANTS */}
          {activeService === "restaurants" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <div className="flex flex-wrap items-center gap-2 p-3 bg-surface-container-low rounded-2xl border border-surface-container-high/60">
                <span className="text-xs font-bold text-on-surface-variant mr-1">
                  {plannedDestinations.length > 0
                    ? "Your Planned Destinations:"
                    : "Popular Destinations:"}
                </span>
                {(plannedDestinations.length > 0
                  ? plannedDestinations
                  : FALLBACK_RESTAURANT_DESTINATIONS
                ).map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleSelectExploreCity(c.name, c.lat, c.lng)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      exploreCity.toLowerCase() === c.name.toLowerCase()
                        ? "bg-primary text-white"
                        : "bg-white hover:bg-surface-container text-on-surface border border-surface-container-high"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <RestaurantSearch
                latitude={exploreCoords.latitude}
                longitude={exploreCoords.longitude}
                locationName={exploreCity}
              />
            </div>
          )}

          {/* 7. ATTRACTIONS */}
          {activeService === "attractions" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <div className="flex flex-wrap items-center gap-2 p-3 bg-surface-container-low rounded-2xl border border-surface-container-high/60">
                <span className="text-xs font-bold text-on-surface-variant mr-1">
                  {plannedDestinations.length > 0
                    ? "Your Planned Destinations:"
                    : "Popular Destinations:"}
                </span>
                {(plannedDestinations.length > 0
                  ? plannedDestinations
                  : FALLBACK_ATTRACTION_DESTINATIONS
                ).map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleSelectExploreCity(c.name, c.lat, c.lng)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      exploreCity.toLowerCase() === c.name.toLowerCase()
                        ? "bg-primary text-white"
                        : "bg-white hover:bg-surface-container text-on-surface border border-surface-container-high"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <AttractionSearch
                latitude={exploreCoords.latitude}
                longitude={exploreCoords.longitude}
                destinationName={exploreCity}
              />
            </div>
          )}

          {/* 8. EVENTS */}
          {activeService === "events" && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-200">
              <div className="flex flex-wrap items-center gap-2 p-3 bg-surface-container-low rounded-2xl border border-surface-container-high/60">
                <span className="text-xs font-bold text-on-surface-variant mr-1">
                  {plannedDestinations.length > 0
                    ? "Your Planned Destinations:"
                    : "Popular Event Destinations:"}
                </span>
                {(plannedDestinations.length > 0
                  ? plannedDestinations
                  : FALLBACK_EVENT_DESTINATIONS
                ).map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setExploreCity(c.name);
                      setExploreCoords({ latitude: c.lat, longitude: c.lng });
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      exploreCity.toLowerCase() === c.name.toLowerCase()
                        ? "bg-primary text-white"
                        : "bg-white hover:bg-surface-container text-on-surface border border-surface-container-high"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <EventSearch destinationName={exploreCity} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
