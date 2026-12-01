export const TRAVEL_STYLES = [
  "Cultural",
  "Adventure",
  "Relaxation",
  "Nature",
  "Heritage",
  "Luxury",
  "Budget",
  "Family",
  "Romantic",
  "Solo",
  "Wellness",
] as const;

export const TRAVEL_INTERESTS = [
  "Beaches",
  "Mountains",
  "Local Food",
  "Sightseeing",
  "Historical Places",
  "Temples",
  "Wildlife",
  "Photography",
  "Shopping",
  "Nightlife",
  "Museums",
  "Water Sports",
  "Trekking",
  "Festivals",
  "Nature",
  "Local Culture",
] as const;

export const SEASON_OPTIONS = [
  "Auto",
  "Spring",
  "Summer",
  "Monsoon",
  "Autumn",
  "Winter",
] as const;

export type DetectedSeason = "Spring" | "Summer" | "Monsoon" | "Autumn" | "Winter";
export type SeasonSelection = "Auto" | DetectedSeason;

export const MIN_DURATION_DAYS = 1;
export const MAX_DURATION_DAYS = 14;
export const MIN_ADULTS = 1;
export const MAX_ADULTS = 20;
export const MIN_CHILDREN = 0;
export const MAX_CHILDREN = 15;
export const MAX_TOTAL_TRAVELERS = 25;

export const MIN_BUDGET_INR = 2000;
export const MAX_BUDGET_INR = 5000000;
export const SLIDER_MIN_BUDGET_INR = 5000;
export const SLIDER_MAX_BUDGET_INR = 150000;
export const MAX_ADDITIONAL_PREFS_LENGTH = 500;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) return "₹0";
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function getTodayLocalYYYYMMDD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidCalendarDateStr(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isPastDateStr(
  dateStr: string,
  todayStr: string = getTodayLocalYYYYMMDD()
): boolean {
  if (!isValidCalendarDateStr(dateStr)) return true;
  return dateStr < todayStr;
}

export interface InclusiveTripDates {
  startDateStr: string;
  endDateStr: string;
  formattedStart: string;
  formattedEnd: string;
}

export function formatCalendarDateLong(dateStr: string): string {
  if (!isValidCalendarDateStr(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

/**
 * Computes inclusive trip end date using UTC calendar arithmetic so month/year
 * rollovers and leap years never suffer from local timezone/DST shifts.
 * Example: 2026-12-10 + 3 days => 2026-12-12.
 */
export function calculateInclusiveTripDates(
  startDateStr: string,
  durationDays: number
): InclusiveTripDates {
  const safeDuration = Math.max(MIN_DURATION_DAYS, Math.min(MAX_DURATION_DAYS, Math.trunc(durationDays || 1)));
  if (!isValidCalendarDateStr(startDateStr)) {
    return {
      startDateStr: "",
      endDateStr: "",
      formattedStart: "",
      formattedEnd: "",
    };
  }
  const [y, m, d] = startDateStr.split("-").map((n) => parseInt(n, 10));
  const endUtc = new Date(Date.UTC(y, m - 1, d + (safeDuration - 1)));
  const endY = endUtc.getUTCFullYear();
  const endM = String(endUtc.getUTCMonth() + 1).padStart(2, "0");
  const endD = String(endUtc.getUTCDate()).padStart(2, "0");
  const endDateStr = `${endY}-${endM}-${endD}`;

  return {
    startDateStr,
    endDateStr,
    formattedStart: formatCalendarDateLong(startDateStr),
    formattedEnd: formatCalendarDateLong(endDateStr),
  };
}

export interface BudgetBreakdownSummary {
  totalBudget: number;
  adults: number;
  children: number;
  totalTravelers: number;
  duration: number;
  perTraveler: number;
  groupPerDay: number;
  perTravelerPerDay: number;
  budgetWarning: string | null;
}

export function calculateBudgetBreakdown(
  totalBudget: number,
  adults: number,
  children: number,
  durationDays: number
): BudgetBreakdownSummary {
  const safeAdults = Math.max(MIN_ADULTS, Math.trunc(adults || MIN_ADULTS));
  const safeChildren = Math.max(MIN_CHILDREN, Math.trunc(children || 0));
  const totalTravelers = safeAdults + safeChildren;
  const safeDuration = Math.max(MIN_DURATION_DAYS, Math.trunc(durationDays || 1));
  const safeBudget = Math.max(0, Math.round(totalBudget || 0));

  const perTraveler = Math.round(safeBudget / totalTravelers);
  const groupPerDay = Math.round(safeBudget / safeDuration);
  const perTravelerPerDay = Math.round(safeBudget / (totalTravelers * safeDuration));

  let budgetWarning: string | null = null;
  if (safeBudget > 0 && perTravelerPerDay < 1200) {
    budgetWarning = `At ${formatINR(perTravelerPerDay)} per traveler per day, this total budget is very tight for accommodation, meals, and local transport. Consider increasing the budget, shortening the trip, or focusing on free sightseeing and public transit.`;
  }

  return {
    totalBudget: safeBudget,
    adults: safeAdults,
    children: safeChildren,
    totalTravelers,
    duration: safeDuration,
    perTraveler,
    groupPerDay,
    perTravelerPerDay,
    budgetWarning,
  };
}

export function detectStyleConflicts(
  styles: string[],
  totalTravelers: number = 1,
  children: number = 0
): string | null {
  const lower = new Set(styles.map((s) => s.trim().toLowerCase()));
  if (lower.has("budget") && lower.has("luxury")) {
    return "Budget and Luxury have conflicting cost expectations. Consider choosing one primary style or setting a total budget that matches your preferred comfort level.";
  }
  if (lower.has("solo") && (totalTravelers > 1 || children > 0)) {
    return "Solo style is selected with multiple travelers. Consider switching to Family, Cultural, or Adventure for group itineraries.";
  }
  return null;
}

export interface SeasonDetectionInput {
  startDateStr: string;
  destinationName?: string | null;
  stateCountry?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface SeasonDetectionResult {
  season: DetectedSeason;
  reason: string;
}

/**
 * Suggests a realistic seasonal label from travel start date and destination geography.
 * Note: Seasonal guidance only, not a live weather forecast.
 */
export function detectSuggestedSeason(
  input: SeasonDetectionInput
): SeasonDetectionResult {
  const dateStr = isValidCalendarDateStr(input.startDateStr)
    ? input.startDateStr
    : getTodayLocalYYYYMMDD();
  const month = parseInt(dateStr.split("-")[1], 10); // 1..12
  const lat = typeof input.latitude === "number" && Number.isFinite(input.latitude)
    ? input.latitude
    : null;
  const lng = typeof input.longitude === "number" && Number.isFinite(input.longitude)
    ? input.longitude
    : null;
  const locationText = `${input.destinationName || ""} ${input.stateCountry || ""}`.toLowerCase();

  const isIndiaOrSouthAsia =
    locationText.includes("india") ||
    locationText.includes("goa") ||
    locationText.includes("kerala") ||
    locationText.includes("manali") ||
    locationText.includes("visakhapatnam") ||
    locationText.includes("hyderabad") ||
    locationText.includes("jaipur") ||
    locationText.includes("mumbai") ||
    locationText.includes("delhi") ||
    locationText.includes("sri lanka") ||
    (lat !== null && lng !== null && lat >= 5 && lat <= 37 && lng >= 68 && lng <= 98);

  if (isIndiaOrSouthAsia) {
    if (month === 12 || month <= 2) {
      return { season: "Winter", reason: "Peak cool/dry winter months in India & South Asia (Dec–Feb)" };
    }
    if (month >= 3 && month <= 5) {
      return { season: "Summer", reason: "Pre-monsoon summer months in India & South Asia (Mar–May)" };
    }
    if (month >= 6 && month <= 9) {
      return { season: "Monsoon", reason: "Southwest monsoon season in India & South Asia (Jun–Sep)" };
    }
    return { season: "Autumn", reason: "Post-monsoon autumn transition in India & South Asia (Oct–Nov)" };
  }

  // Southern Hemisphere
  if (lat !== null && lat < -5) {
    if (month === 12 || month <= 2) {
      return { season: "Summer", reason: "Southern Hemisphere summer (Dec–Feb)" };
    }
    if (month >= 3 && month <= 5) {
      return { season: "Autumn", reason: "Southern Hemisphere autumn (Mar–May)" };
    }
    if (month >= 6 && month <= 8) {
      return { season: "Winter", reason: "Southern Hemisphere winter (Jun–Aug)" };
    }
    return { season: "Spring", reason: "Southern Hemisphere spring (Sep–Nov)" };
  }

  // Equatorial / Tropical band
  if (lat !== null && lat >= -5 && lat <= 5) {
    if (month >= 4 && month <= 10) {
      return { season: "Summer", reason: "Tropical dry/warm season (Apr–Oct)" };
    }
    return { season: "Monsoon", reason: "Tropical wet/monsoon season (Nov–Mar)" };
  }

  // Northern Hemisphere default
  if (month >= 3 && month <= 5) {
    return { season: "Spring", reason: "Northern Hemisphere spring (Mar–May)" };
  }
  if (month >= 6 && month <= 8) {
    return { season: "Summer", reason: "Northern Hemisphere summer (Jun–Aug)" };
  }
  if (month >= 9 && month <= 11) {
    return { season: "Autumn", reason: "Northern Hemisphere autumn (Sep–Nov)" };
  }
  return { season: "Winter", reason: "Northern Hemisphere winter (Dec–Feb)" };
}

export function sanitizeAdditionalPreferences(raw: unknown): {
  value: string;
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return { value: "" };
  }
  if (typeof raw !== "string") {
    return { value: "", error: "Additional preferences must be text." };
  }
  // Strip control characters except newlines/tabs, normalize whitespace
  const cleaned = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (cleaned.length > MAX_ADDITIONAL_PREFS_LENGTH) {
    return {
      value: cleaned.slice(0, MAX_ADDITIONAL_PREFS_LENGTH),
      error: `Additional preferences must be at most ${MAX_ADDITIONAL_PREFS_LENGTH} characters.`,
    };
  }
  return { value: cleaned };
}
