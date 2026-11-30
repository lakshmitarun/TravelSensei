"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Car,
  Check,
  Hotel,
  Landmark,
  MapPin,
  Mountain,
  Trees,
  Utensils,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { fetchJsonCached } from "@/lib/client/fetchCache";
import { Destination } from "@/lib/recommendations/types";
import { TripItem } from "./TripCard";
import { ItineraryItem, ActivityItem } from "./ItineraryDay";
import {
  getTripDateRange,
  getTripStatus,
  getDaySchedule,
  TripStatus,
} from "@/lib/trips/dates";

interface SmartSchedulesSectionProps {
  isAuthenticated: boolean | null;
  currentUser?: { id: string; email: string; full_name?: string | null } | null;
}

function getActivityLucideIcon(title: string = "", time: string = ""): LucideIcon {
  const text = `${title} ${time}`.toLowerCase();
  if (
    text.includes("hotel") ||
    text.includes("check-in") ||
    text.includes("check in") ||
    text.includes("checkin") ||
    text.includes("check-out") ||
    text.includes("check out") ||
    text.includes("checkout") ||
    text.includes("resort") ||
    text.includes("stay") ||
    text.includes("lodge")
  ) {
    return Hotel;
  }
  if (
    text.includes("drive") ||
    text.includes("car") ||
    text.includes("taxi") ||
    text.includes("cab") ||
    text.includes("uber") ||
    text.includes("transfer") ||
    text.includes("airport") ||
    text.includes("flight") ||
    text.includes("train") ||
    text.includes("bus") ||
    text.includes("metro") ||
    text.includes("ferry") ||
    text.includes("transit") ||
    text.includes("commute") ||
    text.includes("depart") ||
    text.includes("arrival")
  ) {
    return Car;
  }
  if (
    text.includes("breakfast") ||
    text.includes("lunch") ||
    text.includes("dinner") ||
    text.includes("brunch") ||
    text.includes("food") ||
    text.includes("restaurant") ||
    text.includes("cafe") ||
    text.includes("coffee") ||
    text.includes("eat") ||
    text.includes("dining") ||
    text.includes("biryani") ||
    text.includes("cuisine") ||
    text.includes("bakery") ||
    text.includes("snack")
  ) {
    return Utensils;
  }
  if (
    text.includes("beach") ||
    text.includes("coast") ||
    text.includes("shore") ||
    text.includes("bay") ||
    text.includes("ocean") ||
    text.includes("sea") ||
    text.includes("island")
  ) {
    return Waves;
  }
  if (
    text.includes("hill") ||
    text.includes("mountain") ||
    text.includes("peak") ||
    text.includes("summit") ||
    text.includes("trek") ||
    text.includes("ridge") ||
    text.includes("viewpoint") ||
    text.includes("ghat") ||
    text.includes("valley") ||
    text.includes("cliff") ||
    text.includes("sunrise") ||
    text.includes("sunset")
  ) {
    return Mountain;
  }
  if (
    text.includes("park") ||
    text.includes("garden") ||
    text.includes("botanical") ||
    text.includes("forest") ||
    text.includes("nature") ||
    text.includes("reserve") ||
    text.includes("wildlife") ||
    text.includes("lake") ||
    text.includes("waterfall") ||
    text.includes("hike") ||
    text.includes("walk")
  ) {
    return Trees;
  }
  if (
    text.includes("museum") ||
    text.includes("palace") ||
    text.includes("temple") ||
    text.includes("monument") ||
    text.includes("heritage") ||
    text.includes("fort") ||
    text.includes("castle") ||
    text.includes("ruin") ||
    text.includes("historic") ||
    text.includes("memorial") ||
    text.includes("church") ||
    text.includes("mosque") ||
    text.includes("shrine") ||
    text.includes("tour") ||
    text.includes("sightseeing")
  ) {
    return Landmark;
  }
  return MapPin;
}

export default function SmartSchedulesSection({
  isAuthenticated,
}: SmartSchedulesSectionProps) {
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [destinationsMap, setDestinationsMap] = useState<Record<string, Destination>>({});
  const [isLoadingTrips, setIsLoadingTrips] = useState<boolean>(false);
  const [tripsError, setTripsError] = useState<string | null>(null);

  // Selected Trip & Itinerary state
  const [selectedTripId, setSelectedTripId] = useState<string>("");
  const [itineraries, setItineraries] = useState<ItineraryItem[]>([]);
  const [isLoadingItineraries, setIsLoadingItineraries] = useState<boolean>(false);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);

  // 1. Fetch user's trips and destination catalog when authenticated
  useEffect(() => {
    if (isAuthenticated !== true) {
      const resetTimer = setTimeout(() => {
        setTrips([]);
        setSelectedTripId("");
        setItineraries([]);
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    let isMounted = true;
    async function fetchUserData() {
      setIsLoadingTrips(true);
      setTripsError(null);
      try {
        const [tripsRes, destsRes] = await Promise.all([
          fetchJsonCached<{ success?: boolean; trips?: TripItem[]; message?: string }>("/api/trips", 30000),
          fetchJsonCached<{ success?: boolean; destinations?: Destination[] }>("/api/destinations", 300000),
        ]);

        const tripsData = tripsRes.data || {};
        const destsData = destsRes.data || {};

        if (!isMounted) return;

        if (destsRes.ok && destsData.success && Array.isArray(destsData.destinations)) {
          const map: Record<string, Destination> = {};
          for (const d of destsData.destinations) {
            map[d.id] = d;
          }
          setDestinationsMap(map);
        }

        if (tripsRes.ok && tripsData.success && Array.isArray(tripsData.trips)) {
          setTrips(tripsData.trips);
          if (tripsData.trips.length > 0) {
            // Find in-progress trip or default to the first one
            const inProgress = tripsData.trips.find((t: TripItem) => {
              const st = getTripStatus(t.travel_date, 1);
              return st === "In Progress";
            });
            setSelectedTripId(inProgress ? inProgress.id : tripsData.trips[0].id);
          } else {
            setSelectedTripId("");
          }
        } else if (tripsRes.status !== 401) {
          setTripsError(tripsData.message || "Unable to load trips.");
        }
      } catch (err: unknown) {
        if (isMounted) {
          setTripsError("Network error while loading your trips.");
        }
      } finally {
        if (isMounted) {
          setIsLoadingTrips(false);
        }
      }
    }

    fetchUserData();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // 2. Fetch itineraries whenever selectedTripId changes
  useEffect(() => {
    if (!selectedTripId) {
      const resetTimer = setTimeout(() => {
        setItineraries([]);
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    let isMounted = true;
    async function fetchTripItineraries() {
      setIsLoadingItineraries(true);
      try {
        const res = await fetch(`/api/itineraries?trip_id=${encodeURIComponent(selectedTripId)}`);
        const data = await res.json().catch(() => ({}));

        if (!isMounted) return;

        if (res.ok && data.success && Array.isArray(data.itineraries)) {
          const sorted = [...data.itineraries].sort((a, b) => a.day_number - b.day_number);
          setItineraries(sorted);

          // Find current trip and determine initial day
          const curTrip = trips.find((t) => t.id === selectedTripId);
          if (curTrip && curTrip.travel_date && sorted.length > 0) {
            const todayDay = sorted.find((it) => {
              const sched = getDaySchedule(curTrip.travel_date, it.day_number);
              return sched.isToday;
            });
            setSelectedDayNumber(todayDay ? todayDay.day_number : sorted[0].day_number);
          } else if (sorted.length > 0) {
            setSelectedDayNumber(sorted[0].day_number);
          } else {
            setSelectedDayNumber(1);
          }
        } else {
          setItineraries([]);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setItineraries([]);
        }
      } finally {
        if (isMounted) {
          setIsLoadingItineraries(false);
        }
      }
    }

    fetchTripItineraries();
    return () => {
      isMounted = false;
    };
  }, [selectedTripId, trips]);

  // Current selected trip and date info
  const selectedTrip = trips.find((t) => t.id === selectedTripId);
  const selectedDest = selectedTrip ? destinationsMap[selectedTrip.destination_id] : undefined;
  const destName = selectedDest?.name || "Your Travel Destination";
  const destLocation = selectedDest?.state_country || "Confirmed Location";

  const sortedItineraries = [...itineraries].sort((a, b) => a.day_number - b.day_number);
  const totalDays = Math.max(1, sortedItineraries.length || 1);
  const dateRange = selectedTrip ? getTripDateRange(selectedTrip.travel_date, totalDays) : null;
  const tripStatus: TripStatus = selectedTrip ? getTripStatus(selectedTrip.travel_date, totalDays, itineraries) : "Upcoming";

  const selectedItinerary = sortedItineraries.find((it) => it.day_number === selectedDayNumber);
  const selectedDaySchedule = selectedTrip
    ? getDaySchedule(selectedTrip.travel_date, selectedDayNumber)
    : null;

  const currentActivities: ActivityItem[] = Array.isArray(selectedItinerary?.schedule_data?.activities)
    ? selectedItinerary.schedule_data.activities
    : [];

  const handlePrevDay = () => {
    const curIdx = sortedItineraries.findIndex((it) => it.day_number === selectedDayNumber);
    if (curIdx > 0) {
      setSelectedDayNumber(sortedItineraries[curIdx - 1].day_number);
    }
  };

  const handleNextDay = () => {
    const curIdx = sortedItineraries.findIndex((it) => it.day_number === selectedDayNumber);
    if (curIdx >= 0 && curIdx < sortedItineraries.length - 1) {
      setSelectedDayNumber(sortedItineraries[curIdx + 1].day_number);
    }
  };

  return (
    <section className="w-full py-24 bg-[#f7f9f4]" id="smart-schedules">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Dynamic Real Schedule Preview Card */}
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col gap-6 border border-[#e2e8df]">
              {/* Scenario A: Logged Out Visitor */}
              {isAuthenticated === false ? (
                <div className="flex flex-col items-center text-center py-8 gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-lg">
                    <span className="material-symbols-outlined text-[32px]">calendar_month</span>
                  </div>

                  <div className="flex flex-col gap-1.5 max-w-md">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#0f4c47]">
                      Personalized Itineraries
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#071a1c]">
                      View Your Live Trip Schedules
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4a6360] leading-relaxed">
                      Sign in to view your saved multi-day itineraries, track scheduled activities, and experience intelligent sequential routing.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Link
                      href="/login"
                      className="px-6 py-3 rounded-full bg-[#071a1c] hover:bg-[#0f4c47] text-[#9ce062] font-bold text-xs sm:text-sm shadow-md transition-all hover:scale-105 active:scale-95"
                    >
                      Sign In to Account
                    </Link>
                    <Link
                      href="/planning"
                      prefetch={false}
                      className="px-6 py-3 rounded-full bg-[#c8f59d] hover:bg-[#9ce062] text-[#071a1c] font-bold text-xs sm:text-sm shadow-sm transition-all hover:scale-105 active:scale-95"
                    >
                      Plan a Trip →
                    </Link>
                  </div>
                </div>
              ) : isLoadingTrips ? (
                /* Scenario B: Loading Trips */
                <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-10 h-10 rounded-full border-3 border-[#0f4c47] border-t-transparent animate-spin"></div>
                  <p className="text-xs text-[#071a1c]/70 font-medium">Loading your trip schedules...</p>
                </div>
              ) : tripsError ? (
                /* Scenario C: Error State */
                <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col items-center text-center gap-3">
                  <span className="material-symbols-outlined text-rose-600 text-3xl">error</span>
                  <p className="text-xs sm:text-sm text-rose-900">{tripsError}</p>
                  <button
                    onClick={() => window.location.reload()}
                    className="px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all"
                  >
                    Retry
                  </button>
                </div>
              ) : trips.length === 0 ? (
                /* Scenario D: Logged-in User With No Saved Trips */
                <div className="flex flex-col items-center text-center py-8 gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-lg">
                    <span className="material-symbols-outlined text-[32px]">luggage</span>
                  </div>

                  <div className="flex flex-col gap-1.5 max-w-md">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#0f4c47]">
                      Smart Schedules
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#071a1c]">
                      No Travel Plans Saved Yet
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4a6360] leading-relaxed">
                      You haven&apos;t created any trips yet. Generate your first custom AI itinerary with optimized transit, times, and activities.
                    </p>
                  </div>

                  <Link
                    href="/planning"
                    prefetch={false}
                    className="px-6 py-3 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-xs sm:text-sm shadow-md transition-all hover:scale-105 active:scale-95 flex items-center gap-2"
                  >
                    <span>Plan Your First Trip</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              ) : selectedTrip ? (
                /* Scenario E: Logged-in User With Real Trips */
                <div className="flex flex-col gap-5">
                  {/* Multiple Trips Selector Strip */}
                  {trips.length > 1 && (
                    <div className="flex flex-col gap-1.5 pb-2 border-b border-[#edf2ea]">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#0f4c47]">
                        Select Trip ({trips.length} Saved)
                      </span>
                      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar scroll-smooth">
                        {trips.map((t) => {
                          const d = destinationsMap[t.destination_id];
                          const name = d?.name || "Trip";
                          const isSel = t.id === selectedTripId;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSelectedTripId(t.id)}
                              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                isSel
                                  ? "bg-[#071a1c] text-[#9ce062] shadow-sm ring-1 ring-[#9ce062]"
                                  : "bg-[#f7f9f4] hover:bg-[#edf3eb] text-[#071a1c] border border-[#e2e8df]"
                              }`}
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                {isSel ? "check_circle" : "location_on"}
                              </span>
                              <span>{name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Header Row: Destination, Dates, and Dynamic Status */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#edf2ea]">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center font-serif text-lg font-bold shadow-sm">
                        <span className="material-symbols-outlined text-[20px]">explore</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg sm:text-xl font-bold text-[#071a1c] font-serif leading-tight">
                            {destName}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              tripStatus === "In Progress"
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                : tripStatus === "Upcoming"
                                ? "bg-[#9ce062]/25 text-[#071a1c] border border-[#9ce062]/40"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {tripStatus}
                          </span>
                        </div>
                        <p className="text-xs text-[#4a6360] flex items-center gap-1 mt-0.5">
                          <span>{destLocation}</span>
                          {dateRange && <span>• {dateRange.formattedRange} ({dateRange.formattedDuration})</span>}
                        </p>
                      </div>
                    </div>

                    {/* Day Navigation Controls */}
                    {sortedItineraries.length > 1 && (
                      <div className="flex items-center gap-1.5 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={handlePrevDay}
                          disabled={selectedDayNumber <= 1}
                          className="w-8 h-8 rounded-full border border-[#e2e8df] hover:bg-[#f7f9f4] flex items-center justify-center text-[#071a1c] transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          title="Previous Day"
                        >
                          <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                        </button>
                        <span className="text-xs font-bold text-[#071a1c] px-1">
                          Day {selectedDayNumber} of {totalDays}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextDay}
                          disabled={selectedDayNumber >= totalDays}
                          className="w-8 h-8 rounded-full border border-[#e2e8df] hover:bg-[#f7f9f4] flex items-center justify-center text-[#071a1c] transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          title="Next Day"
                        >
                          <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Day Pills Bar */}
                  {sortedItineraries.length > 1 && (
                    <div className="w-full max-w-full min-w-0 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
                      {sortedItineraries.map((it) => {
                        const sched = selectedTrip
                          ? getDaySchedule(selectedTrip.travel_date, it.day_number)
                          : null;
                        const isSel = it.day_number === selectedDayNumber;
                        const isDone = Boolean(it.schedule_data?.completed);

                        return (
                          <button
                            key={it.id || it.day_number}
                            type="button"
                            onClick={() => setSelectedDayNumber(it.day_number)}
                            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              isSel
                                ? "bg-[#071a1c] text-white shadow-sm ring-1 ring-[#9ce062]"
                                : isDone
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                                : "bg-[#f7f9f4] hover:bg-[#edf3eb] text-[#071a1c] border border-[#e2e8df]"
                            }`}
                          >
                            <span>Day {it.day_number}</span>
                            {sched?.formattedShort && (
                              <span className={isSel ? "text-[#9ce062]" : "text-[#4a6360]"}>
                                • {sched.formattedShort}
                              </span>
                            )}
                            {sched?.isToday && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#9ce062] animate-pulse"></span>
                            )}
                            {isDone && (
                              <span className="material-symbols-outlined text-[12px] text-emerald-600">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Selected Day Title Banner */}
                  <div className="flex items-center justify-between gap-2 bg-[#f7f9f4] px-4 py-2.5 rounded-2xl border border-[#e2e8df]">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#071a1c] text-[#9ce062] text-[11px] font-extrabold uppercase tracking-wide">
                        DAY {String(selectedDayNumber).padStart(2, "0")}
                      </span>
                      <h4 className="font-serif text-sm sm:text-base font-bold text-[#071a1c]">
                        {selectedItinerary?.schedule_data?.title || `Day ${selectedDayNumber} Schedule`}
                      </h4>
                    </div>

                    {selectedDaySchedule?.formattedMedium && (
                      <span className="text-xs font-semibold text-[#0f4c47] hidden sm:inline-block">
                        {selectedDaySchedule.formattedFull}
                      </span>
                    )}
                  </div>

                  {/* Real Activities Timeline */}
                  {isLoadingItineraries ? (
                    <div className="w-full py-10 flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 rounded-full border-2 border-[#0f4c47] border-t-transparent animate-spin"></div>
                      <p className="text-xs text-[#071a1c]/60">Loading day schedule...</p>
                    </div>
                  ) : currentActivities.length > 0 ? (
                    <div className="relative pl-10 space-y-3.5 before:absolute before:left-[15px] before:top-4 before:bottom-4 before:w-0.5 before:bg-[#edf2ea]">
                      {currentActivities.map((act, idx) => {
                        const ActivityIcon = getActivityLucideIcon(act.activity, act.time);
                        const isDone = Boolean(act.completed);

                        return (
                          <div key={idx} className="relative flex items-start gap-3.5">
                            <div
                              className={`absolute -left-10 top-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-sm shrink-0 overflow-hidden transition-colors ${
                                isDone
                                  ? "bg-emerald-600 text-white"
                                  : "bg-[#0f4c47] text-white"
                              }`}
                              aria-hidden="true"
                            >
                              {isDone ? (
                                <Check className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                              ) : (
                                <ActivityIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                              )}
                            </div>

                            <div
                              className={`flex-1 p-3.5 rounded-2xl flex items-center justify-between border transition-all ${
                                isDone
                                  ? "bg-emerald-50/50 border-emerald-200"
                                  : "bg-[#f7f9f4] border-[#e2e8df] hover:border-[#0f4c47]/30"
                              }`}
                            >
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[10.5px] font-bold text-[#0f4c47] tracking-wider uppercase">
                                  {act.time || "Scheduled"}
                                </span>
                                <h5
                                  className={`text-sm font-bold transition-colors ${
                                    isDone ? "line-through text-slate-500" : "text-[#071a1c]"
                                  }`}
                                >
                                  {act.activity || "Explore"}
                                </h5>
                                {act.description && (
                                  <p className="text-xs text-[#4a6360] line-clamp-2">
                                    {act.description}
                                  </p>
                                )}
                              </div>

                              {/* Only show cost if real data exists */}
                              {Boolean(act.cost || act.price) && (
                                <span className="text-xs font-bold px-2.5 py-1 bg-white rounded-lg text-[#071a1c] shadow-xs shrink-0 ml-2">
                                  {String(act.cost || act.price)}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Day has no activities recorded */
                    <div className="p-6 rounded-2xl bg-[#f7f9f4] border border-[#e2e8df] text-center flex flex-col items-center gap-2">
                      <span className="material-symbols-outlined text-[#071a1c]/40 text-[28px]">
                        event_note
                      </span>
                      <p className="text-xs sm:text-sm text-[#071a1c]/70 font-medium">
                        No activities scheduled for Day {selectedDayNumber} yet.
                      </p>
                    </div>
                  )}

                  {/* Bottom CTA connecting directly to existing Trip Details page */}
                  <div className="pt-2 border-t border-[#edf2ea] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#4a6360]">
                      {currentActivities.length} {currentActivities.length === 1 ? "Activity" : "Activities"} scheduled
                    </span>

                    <Link
                      href={`/my-trips/${selectedTrip.id}`}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                        tripStatus === "In Progress"
                          ? "bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c]"
                          : "bg-[#071a1c] hover:bg-[#0f4c47] text-white"
                      }`}
                    >
                      <span>{tripStatus === "In Progress" ? "Continue Trip" : "View Full Itinerary"}</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Column: Smart Schedules Narrative & Technical Highlights */}
          <div className="lg:col-span-5 flex flex-col gap-4 order-1 lg:order-2">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#0f4c47]">
              Smart Schedules
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold font-serif text-[#071a1c] leading-tight">
              An itinerary that actually fits your trip.
            </h2>
            <p className="text-sm sm:text-base text-[#4a6360] leading-relaxed">
              No more rushing across town during peak rush hours or discovering closed gates. TravelSensei groups points of interest sequentially along physical traffic corridors, inserting realistic 30-minute buffers.
            </p>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-2.5 text-[#071a1c] font-medium text-sm">
                <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">check_circle</span>
                <span>Dynamic opening/closing hours verification</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#071a1c] font-medium text-sm">
                <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">check_circle</span>
                <span>Predictive pedestrian walking fatigue index</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#071a1c] font-medium text-sm">
                <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">check_circle</span>
                <span>Automatic wet-weather backup suggestions</span>
              </div>
            </div>

            {/* Quick Link to My Trips or Trip Planner */}
            <div className="pt-4 flex items-center gap-4">
              {isAuthenticated ? (
                <Link
                  href="/my-trips"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0f4c47] hover:text-[#071a1c] transition-colors"
                >
                  <span>Manage all saved trips</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </Link>
              ) : (
                <Link
                  href="/planning"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0f4c47] hover:text-[#071a1c] transition-colors"
                >
                  <span>Explore the AI trip generator</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
