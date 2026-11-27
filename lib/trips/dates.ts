import { format, addDays } from "date-fns";
import type { ItineraryItem } from "@/components/trips/ItineraryDay";

/**
 * Safely parse a "YYYY-MM-DD" date string without timezone shifts.
 * Noon (12:00:00) avoids daylight savings boundary shifts.
 */
export function parseLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const parts = dateStr.trim().split("-");
  if (parts.length !== 3) return null;

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  return new Date(year, month - 1, day, 12, 0, 0);
}

/**
 * Get the current local date in "YYYY-MM-DD" format.
 */
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface TripDateRangeInfo {
  startDate: Date | null;
  endDate: Date | null;
  startDateStr: string;
  endDateStr: string;
  formattedRange: string;
  formattedDuration: string;
  totalDays: number;
}

/**
 * Compute the date range and duration for a trip.
 */
export function getTripDateRange(
  travelDateStr?: string | null,
  durationDays: number = 1
): TripDateRangeInfo {
  const safeDuration = Math.max(1, durationDays || 1);
  const startDate = parseLocalDate(travelDateStr);

  if (!startDate || !travelDateStr) {
    return {
      startDate: null,
      endDate: null,
      startDateStr: "",
      endDateStr: "",
      formattedRange: "Dates not set",
      formattedDuration: `${safeDuration} ${safeDuration === 1 ? "Day" : "Days"}`,
      totalDays: safeDuration,
    };
  }

  const endDate = addDays(startDate, safeDuration - 1);
  const startDateStr = format(startDate, "yyyy-MM-dd");
  const endDateStr = format(endDate, "yyyy-MM-dd");

  let formattedRange: string;
  if (safeDuration === 1) {
    formattedRange = format(startDate, "d MMMM yyyy");
  } else {
    const startYear = startDate.getFullYear();
    const endYear = endDate.getFullYear();
    const startMonth = startDate.getMonth();
    const endMonth = endDate.getMonth();

    if (startYear === endYear && startMonth === endMonth) {
      // E.g. "10–16 October 2026"
      formattedRange = `${format(startDate, "d")}–${format(endDate, "d MMMM yyyy")}`;
    } else if (startYear === endYear) {
      // E.g. "28 Oct – 3 Nov 2026"
      formattedRange = `${format(startDate, "d MMM")} – ${format(endDate, "d MMM yyyy")}`;
    } else {
      // E.g. "28 Dec 2026 – 3 Jan 2027"
      formattedRange = `${format(startDate, "d MMM yyyy")} – ${format(endDate, "d MMM yyyy")}`;
    }
  }

  return {
    startDate,
    endDate,
    startDateStr,
    endDateStr,
    formattedRange,
    formattedDuration: `${safeDuration} ${safeDuration === 1 ? "Day" : "Days"}`,
    totalDays: safeDuration,
  };
}

export interface TripProgressSummary {
  totalActivities: number;
  completedActivities: number;
  totalDays: number;
  completedDays: number;
  percentComplete: number;
  isFullyComplete: boolean;
}

/**
 * Compute progress across all itinerary days and activities for a trip.
 */
export function calculateTripProgress(
  itineraries: ItineraryItem[] = []
): TripProgressSummary {
  let totalActivities = 0;
  let completedActivities = 0;
  let completedDays = 0;
  const totalDays = itineraries.length;

  for (const it of itineraries) {
    const schedule = it.schedule_data || {};
    const activities = Array.isArray(schedule.activities) ? schedule.activities : [];

    totalActivities += activities.length;
    const completedInDay = activities.filter((a) => Boolean(a.completed)).length;
    completedActivities += completedInDay;

    // Day is completed if explicitly flagged, or if all its activities are complete (and has >= 1 activity)
    const isDayMarked = Boolean(schedule.completed);
    const areAllActivitiesDone = activities.length > 0 && completedInDay === activities.length;

    if (isDayMarked || areAllActivitiesDone) {
      completedDays += 1;
    }
  }

  let percentComplete = 0;
  if (totalActivities > 0) {
    percentComplete = Math.round((completedActivities / totalActivities) * 100);
  } else if (totalDays > 0) {
    percentComplete = Math.round((completedDays / totalDays) * 100);
  }

  const isFullyComplete = totalActivities > 0 && completedActivities === totalActivities;

  return {
    totalActivities,
    completedActivities,
    totalDays,
    completedDays,
    percentComplete,
    isFullyComplete,
  };
}

export type TripStatus = "Upcoming" | "In Progress" | "Completed";

/**
 * Determine dynamic status based on trip's start & end dates and activity progress.
 *
 * Rules:
 * 1. When every activity across a trip's itinerary is completed (and total activities > 0),
 *    the trip is "Completed", even if its scheduled end date has not arrived.
 * 2. When only some activities are completed:
 *    - "Upcoming": trip start date has not arrived.
 *    - "In Progress": trip is currently active (between start and end date inclusive).
 *    - "Completed": current date is past the trip's scheduled end date.
 * 3. Trips with an empty itinerary or no activities are NOT marked "Completed" by default;
 *    they follow normal date-based rules.
 */
export function getTripStatus(
  travelDateStr?: string | null,
  durationDays: number = 1,
  itineraries?: ItineraryItem[] | null
): TripStatus {
  // 1. Activity completion check: when every activity across the itinerary is complete
  if (itineraries && Array.isArray(itineraries) && itineraries.length > 0) {
    const progress = calculateTripProgress(itineraries);
    if (progress.totalActivities > 0 && progress.completedActivities === progress.totalActivities) {
      return "Completed";
    }
  }

  // 2. Date-based status fallback / primary check
  if (!travelDateStr) return "Upcoming";

  const range = getTripDateRange(travelDateStr, durationDays);
  if (!range.startDateStr || !range.endDateStr) return "Upcoming";

  const todayStr = getTodayDateString();

  if (todayStr < range.startDateStr) {
    return "Upcoming";
  } else if (todayStr > range.endDateStr) {
    return "Completed";
  } else {
    return "In Progress";
  }
}

export interface DayScheduleInfo {
  dayNumber: number;
  date: Date | null;
  dateStr: string;
  formattedShort: string; // "10 Oct"
  formattedMedium: string; // "10 October"
  formattedFull: string; // "Saturday, 10 October 2026"
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
}

/**
 * Get date information for a specific day number in the trip schedule.
 */
export function getDaySchedule(
  travelDateStr: string | null | undefined,
  dayNumber: number
): DayScheduleInfo {
  const startDate = parseLocalDate(travelDateStr);
  const todayStr = getTodayDateString();

  if (!startDate) {
    return {
      dayNumber,
      date: null,
      dateStr: "",
      formattedShort: `Day ${dayNumber}`,
      formattedMedium: `Day ${dayNumber}`,
      formattedFull: `Day ${dayNumber}`,
      isToday: false,
      isPast: false,
      isFuture: false,
    };
  }

  const dayDate = addDays(startDate, Math.max(0, dayNumber - 1));
  const dateStr = format(dayDate, "yyyy-MM-dd");

  return {
    dayNumber,
    date: dayDate,
    dateStr,
    formattedShort: format(dayDate, "d MMM"),
    formattedMedium: format(dayDate, "d MMMM"),
    formattedFull: format(dayDate, "EEEE, d MMMM yyyy"),
    isToday: dateStr === todayStr,
    isPast: dateStr < todayStr,
    isFuture: dateStr > todayStr,
  };
}
