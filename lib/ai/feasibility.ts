import type {
  ExpenseLineItem,
  JourneySummary,
  ReconciledBudgetSummary,
  StructuredTravelPlan,
  TravelPlanDay,
} from "./types";

const KNOWN_HUB_COORDS: Record<string, { lat: number; lng: number }> = {
  hyderabad: { lat: 17.385, lng: 78.4867 },
  goa: { lat: 15.2993, lng: 74.124 },
  panaji: { lat: 15.4909, lng: 73.8278 },
  visakhapatnam: { lat: 17.6868, lng: 83.2185 },
  vizag: { lat: 17.6868, lng: 83.2185 },
  manali: { lat: 32.2432, lng: 77.1892 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  "new delhi": { lat: 28.6139, lng: 77.209 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  pune: { lat: 18.5204, lng: 73.8567 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  kerala: { lat: 10.8505, lng: 76.2711 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  udaipur: { lat: 24.5854, lng: 73.7125 },
  rishikesh: { lat: 30.0869, lng: 78.2676 },
  shimla: { lat: 31.1048, lng: 77.1734 },
};

function addDaysToYYYYMMDD(dateStr: string, offsetDays: number): string {
  const parts = dateStr.split("-").map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + offsetDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function lookupCoords(cityName?: string | null): { lat: number; lng: number } | null {
  if (!cityName) return null;
  const clean = cityName.trim().toLowerCase();
  if (KNOWN_HUB_COORDS[clean]) return KNOWN_HUB_COORDS[clean];
  for (const [key, coords] of Object.entries(KNOWN_HUB_COORDS)) {
    if (clean.includes(key)) return coords;
  }
  return null;
}

export interface JourneyContextInput {
  departureCity?: string | null;
  destinationName: string;
  destinationLat?: number | null;
  destinationLng?: number | null;
  startDateStr: string;
  durationDays: number;
  budgetInr?: number;
  tripScope?: "complete_journey" | "destination_stay_only";
}

export function computeJourneyContext(input: JourneyContextInput): JourneySummary {
  const safeDuration = Math.max(1, Math.min(14, Math.trunc(input.durationDays || 1)));
  const endDateStr = addDaysToYYYYMMDD(input.startDateStr, safeDuration - 1);
  const depCity = input.departureCity?.trim() || null;
  const tripScope = input.tripScope || "complete_journey";

  if (!depCity) {
    return {
      has_departure_city: false,
      departure_city: null,
      trip_scope: "destination_stay_only",
      departure_date: input.startDateStr,
      destination_arrival_date: input.startDateStr,
      destination_departure_date: endDateStr,
      expected_return_arrival_date: endDateStr,
      destination_stay_days: safeDuration,
      estimated_outbound_hours: 0,
      estimated_return_hours: 0,
      is_long_distance_transit: false,
      return_extends_beyond_trip: false,
      recommended_transport_mode: "Local sightseeing & city transit",
      warnings: [],
    };
  }

  const depCoords = lookupCoords(depCity);
  const destCoords =
    typeof input.destinationLat === "number" &&
      typeof input.destinationLng === "number" &&
      Number.isFinite(input.destinationLat) &&
      Number.isFinite(input.destinationLng)
      ? { lat: input.destinationLat, lng: input.destinationLng }
      : lookupCoords(input.destinationName);

  let estimatedRoadKm: number | null = null;
  if (depCoords && destCoords) {
    estimatedRoadKm = Math.round(
      haversineKm(depCoords.lat, depCoords.lng, destCoords.lat, destCoords.lng) * 1.25
    );
  }

  // Estimate transit hours & mode
  let estimatedOneWayHours = 6; // conservative default when coordinates unknown
  let recommendedMode = "Estimated train/bus or flight (unverified schedule)";

  if (estimatedRoadKm !== null) {
    if (estimatedRoadKm < 120) {
      estimatedOneWayHours = Math.max(1, Math.round(estimatedRoadKm / 45));
      recommendedMode = `Estimated road/rail (~${estimatedRoadKm} km, ~${estimatedOneWayHours}h est.)`;
    } else if (estimatedRoadKm <= 400) {
      estimatedOneWayHours = Math.round(estimatedRoadKm / 55);
      recommendedMode = `Estimated train/intercity bus (~${estimatedRoadKm} km, ~${estimatedOneWayHours}h est.)`;
    } else if (estimatedRoadKm <= 900) {
      estimatedOneWayHours = Math.max(8, Math.round(estimatedRoadKm / 55));
      recommendedMode = `Estimated overnight/long-distance train (~${estimatedOneWayHours}h est.) or ~1.5h flight + airport transit`;
    } else {
      estimatedOneWayHours = Math.round(estimatedRoadKm / 60);
      recommendedMode = `Estimated flight (~2–3h + airport buffer) or long-distance train (~${estimatedOneWayHours}h+ est.)`;
    }
  }

  const isLongDistance = estimatedOneWayHours > 6;
  const warnings: string[] = [];

  let arrivalDate = input.startDateStr;
  const destinationDepartureDate = endDateStr;
  let expectedReturnArrivalDate = endDateStr;
  let returnExtendsBeyondTrip = false;

  if (tripScope === "complete_journey" && isLongDistance) {
    if (safeDuration <= 2) {
      warnings.push(
        `A ${safeDuration}-day complete journey from ${depCity} to ${input.destinationName} (~${estimatedOneWayHours}h est. each way by rail/road) leaves very little destination time. Consider extending to 4–5+ days or taking a direct flight.`
      );
    } else if (safeDuration === 3) {
      warnings.push(
        `Day 1 outbound travel (~${estimatedOneWayHours}h est. by rail/road) occupies most of the day. If returning via overnight train/bus on Day ${safeDuration} (${endDateStr}), arrival back in ${depCity} will occur on ${addDaysToYYYYMMDD(endDateStr, 1)} (1 day after your selected end date).`
      );
      returnExtendsBeyondTrip = true;
      expectedReturnArrivalDate = addDaysToYYYYMMDD(endDateStr, 1);
    }
  }

  const destinationStayDays =
    tripScope === "complete_journey" && isLongDistance
      ? Math.max(1, safeDuration - 1)
      : safeDuration;

  if (estimatedOneWayHours >= 14 && tripScope === "complete_journey") {
    // Overnight Day 1 transit reaches destination Day 2 morning if daytime/late departure
    arrivalDate = safeDuration > 1 ? addDaysToYYYYMMDD(input.startDateStr, 1) : input.startDateStr;
  }

  return {
    has_departure_city: true,
    departure_city: depCity,
    trip_scope: tripScope,
    departure_date: input.startDateStr,
    destination_arrival_date: arrivalDate,
    destination_departure_date: destinationDepartureDate,
    expected_return_arrival_date: expectedReturnArrivalDate,
    destination_stay_days: destinationStayDays,
    estimated_outbound_hours: estimatedOneWayHours,
    estimated_return_hours: estimatedOneWayHours,
    is_long_distance_transit: isLongDistance,
    return_extends_beyond_trip: returnExtendsBeyondTrip,
    recommended_transport_mode: recommendedMode,
    warnings,
  };
}

function parsePositiveCost(val: unknown): number | null {
  if (typeof val === "number") {
    return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
  }
  if (typeof val === "string") {
    const cleaned = val.replace(/[₹,\s]/g, "");
    if (/^\d+(\.\d+)?$/.test(cleaned)) {
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
    }
  }
  return null;
}

function parseCostAllowingZero(val: unknown): number | null {
  if (typeof val === "number") {
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
  }
  if (typeof val === "string") {
    const trimmed = val.trim().toLowerCase();
    if (trimmed === "free" || trimmed === "complimentary" || trimmed === "nil") {
      return 0;
    }
    const cleaned = trimmed.replace(/[₹,\s]/g, "");
    if (/^\d+(\.\d+)?$/.test(cleaned)) {
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
    }
  }
  return null;
}

const SINGLE_OCCURRENCE_CATEGORIES = new Set<ExpenseLineItem["category"]>([
  "outbound_transport",
  "return_transport",
  "accommodation",
]);

const FREE_ALLOWED_CATEGORIES = new Set<ExpenseLineItem["category"]>([
  "entry_fees",
  "activities",
  "miscellaneous",
]);

const DAILY_CAPPED_CATEGORIES = new Set<ExpenseLineItem["category"]>([
  "accommodation",
  "food",
  "local_transport",
  "vehicle_rental_fuel",
]);

/**
 * Deterministically reconciles AI-generated expense items so totals,
 * per-person vs shared calculations, missing prices, and overspend checks
 * are always mathematically exact in TypeScript.
 */
export function reconcileBudgetBreakdown(
  rawItems: Partial<ExpenseLineItem>[] | undefined,
  options: {
    userTotalBudget: number;
    adults: number;
    children: number;
    duration: number;
    hasDepartureCity: boolean;
  }
): ReconciledBudgetSummary {
  const totalTravelers = Math.max(1, options.adults + options.children);
  const safeDuration = Math.max(1, options.duration);
  const items: ExpenseLineItem[] = [];
  const missingCategories: string[] = [];

  const requiredLabels: Record<ExpenseLineItem["category"], string> = {
    outbound_transport: "Outbound Transportation",
    return_transport: "Return Transportation",
    accommodation: "Accommodation",
    food: "Meals (Breakfast, Lunch & Dinner)",
    local_transport: "Local Transportation",
    vehicle_rental_fuel: "Vehicle Rental & Fuel",
    entry_fees: "Attraction Entry Fees",
    activities: "Activities",
    miscellaneous: "Miscellaneous",
    contingency: "Emergency / Contingency Allowance",
  };

  const seenSingleCategories = new Map<ExpenseLineItem["category"], number>();

  if (Array.isArray(rawItems)) {
    for (const raw of rawItems) {
      if (!raw || !raw.category || !(raw.category in requiredLabels)) continue;
      const sharingMode: "shared" | "per_person" =
        raw.sharing_mode === "shared" ? "shared" : "per_person";

      const rawUnitCost = FREE_ALLOWED_CATEGORIES.has(raw.category)
        ? parseCostAllowingZero(raw.unit_cost_inr)
        : parsePositiveCost(raw.unit_cost_inr);

      const unitCost = rawUnitCost;

      const parsedNights = parsePositiveCost(raw.nights_or_days) ?? 1;
      const nightsOrDays = DAILY_CAPPED_CATEGORIES.has(raw.category)
        ? Math.min(parsedNights, safeDuration)
        : parsedNights;

      const travelersOrRooms =
        typeof raw.travelers_or_rooms === "number" &&
          Number.isFinite(raw.travelers_or_rooms) &&
          raw.travelers_or_rooms > 0
          ? Math.round(raw.travelers_or_rooms)
          : sharingMode === "per_person"
            ? totalTravelers
            : raw.category === "accommodation"
              ? Math.ceil(totalTravelers / 2)
              : 1;

      // Enforce non-zero totalTravelers for per-person items (do not discount children arbitrarily)
      const effectiveMultiplier =
        sharingMode === "per_person" ? totalTravelers : travelersOrRooms;

      const quantity = effectiveMultiplier * nightsOrDays;
      const computedTotal = unitCost !== null ? Math.round(unitCost * quantity) : null;

      // Deduplicate accidental duplicate transport/accommodation items while preserving legitimate
      // connecting transport segments or multi-hotel stays within trip duration.
      if (SINGLE_OCCURRENCE_CATEGORIES.has(raw.category)) {
        const existingIdx = seenSingleCategories.get(raw.category);
        if (existingIdx !== undefined) {
          const existing = items[existingIdx];
          const itemLabelLower = (raw.label || "").toLowerCase();
          const isExplicitConnectingSegment =
            (raw.category === "outbound_transport" || raw.category === "return_transport") &&
            /\b(connecting|leg\s*2|segment\s*2|transfer)\b/i.test(itemLabelLower);
          const totalAccNightsIfAdded =
            raw.category === "accommodation"
              ? items
                  .filter((i) => i.category === "accommodation")
                  .reduce((sum, i) => sum + i.nights_or_days, 0) + nightsOrDays
              : 0;
          const isLegitMultiHotelSplit =
            raw.category === "accommodation" &&
            existing.label.toLowerCase() !== itemLabelLower &&
            totalAccNightsIfAdded <= safeDuration;

          if (!isExplicitConnectingSegment && !isLegitMultiHotelSplit) {
            // Only replace an existing missing/0 entry with a valid positive one; otherwise skip duplicate
            if (
              (existing.estimated_total_inr === null || existing.estimated_total_inr === 0) &&
              computedTotal !== null &&
              computedTotal > 0
            ) {
              items[existingIdx] = {
                category: raw.category,
                label: raw.label?.trim() || requiredLabels[raw.category],
                quantity,
                unit_cost_inr: unitCost,
                sharing_mode: sharingMode,
                travelers_or_rooms: effectiveMultiplier,
                nights_or_days: nightsOrDays,
                estimated_total_inr: computedTotal,
                is_estimated: true,
                ...(raw.notes ? { notes: String(raw.notes).trim() } : {}),
              };
            }
            continue;
          }
        } else {
          seenSingleCategories.set(raw.category, items.length);
        }
      }

      if (computedTotal === null) {
        missingCategories.push(raw.label?.trim() || requiredLabels[raw.category]);
      }

      items.push({
        category: raw.category,
        label: raw.label?.trim() || requiredLabels[raw.category],
        quantity,
        unit_cost_inr: unitCost,
        sharing_mode: sharingMode,
        travelers_or_rooms: effectiveMultiplier,
        nights_or_days: nightsOrDays,
        estimated_total_inr: computedTotal,
        is_estimated: true,
        ...(raw.notes ? { notes: String(raw.notes).trim() } : {}),
      });
    }
  }

  // Ensure outbound and return transportation are never silently omitted or ₹0 when departure city exists
  if (options.hasDepartureCity) {
    const hasOutbound = items.some(
      (i) => i.category === "outbound_transport" && i.estimated_total_inr !== null && i.estimated_total_inr > 0
    );
    const hasReturn = items.some(
      (i) => i.category === "return_transport" && i.estimated_total_inr !== null && i.estimated_total_inr > 0
    );
    if (!hasOutbound && !items.some((i) => i.category === "outbound_transport")) {
      missingCategories.push("Outbound Transportation");
      items.unshift({
        category: "outbound_transport",
        label: "Outbound Transportation (Price unavailable / estimate needed)",
        quantity: totalTravelers,
        unit_cost_inr: null,
        sharing_mode: "per_person",
        travelers_or_rooms: totalTravelers,
        nights_or_days: 1,
        estimated_total_inr: null,
        is_estimated: true,
      });
    }
    if (!hasReturn && !items.some((i) => i.category === "return_transport")) {
      missingCategories.push("Return Transportation");
      items.splice(1, 0, {
        category: "return_transport",
        label: "Return Transportation (Price unavailable / estimate needed)",
        quantity: totalTravelers,
        unit_cost_inr: null,
        sharing_mode: "per_person",
        travelers_or_rooms: totalTravelers,
        nights_or_days: 1,
        estimated_total_inr: null,
        is_estimated: true,
      });
    }
  }

  const totalEstimatedInr = items.reduce(
    (sum, item) => sum + (item.estimated_total_inr ?? 0),
    0
  );
  const hasMissingPrices = missingCategories.length > 0;
  const remainingOrOverspendInr = options.userTotalBudget - totalEstimatedInr;
  const isWithinBudget = !hasMissingPrices && remainingOrOverspendInr >= 0;

  return {
    items,
    user_total_budget_inr: options.userTotalBudget,
    total_estimated_inr: totalEstimatedInr,
    remaining_or_overspend_inr: remainingOrOverspendInr,
    is_within_budget: isWithinBudget,
    has_missing_prices: hasMissingPrices,
    missing_price_categories: Array.from(new Set(missingCategories)),
    estimated_per_traveler_inr: Math.round(totalEstimatedInr / totalTravelers),
    estimated_group_per_day_inr: Math.round(totalEstimatedInr / safeDuration),
    estimated_per_traveler_per_day_inr: Math.round(
      totalEstimatedInr / (totalTravelers * safeDuration)
    ),
    disclaimer:
      "All costs are AI-generated estimates in INR, not confirmed booking prices. Verify live fares and tariffs before booking.",
  };
}

export interface FeasibilityValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

function parseClockRangeMinutes(text: string): [number, number] | null {
  const m = text.match(/(\d{1,2}):(\d{2})\s*[-–to]+\s*(\d{1,2}):(\d{2})/i);
  if (!m) return null;
  const start = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  const end = parseInt(m[3], 10) * 60 + parseInt(m[4], 10);
  if (end <= start) return null;
  return [start, end];
}

/**
 * Deterministic server-side feasibility validation for generated itineraries.
 */
export function validateItineraryFeasibility(
  plan: StructuredTravelPlan,
  journey: JourneySummary
): FeasibilityValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [...journey.warnings];

  let activeRentalVehicle: string | null = null;

  for (const day of plan.days) {
    const dayRanges: Array<{ start: number; end: number; name: string }> = [];
    let totalDayMinutes = 0;
    let nonTransitDayMinutes = 0;
    let hasOvernightTransit = false;

    for (let idx = 0; idx < day.activities.length; idx++) {
      const act = day.activities[idx];
      const combined = `${act.time} ${act.activity} ${act.description}`.toLowerCase();
      const isTransitActivity =
        combined.includes("train") ||
        combined.includes("flight") ||
        combined.includes("bus") ||
        combined.includes("depart") ||
        /\btransit\b/.test(combined) ||
        combined.includes("journey") ||
        combined.includes("transfer") ||
        combined.includes("en route") ||
        combined.includes("overnight");
      if (combined.includes("overnight")) {
        hasOvernightTransit = true;
      }

      // 1. Check Day 1 long-distance arrival constraint
      if (
        day.day === 1 &&
        journey.has_departure_city &&
        journey.trip_scope === "complete_journey" &&
        journey.estimated_outbound_hours > 6
      ) {
        const isMorningSlot = act.time.toLowerCase().includes("morning");
        const isTransitOrArrivalActivity =
          combined.includes("train") ||
          combined.includes("flight") ||
          combined.includes("bus") ||
          combined.includes("depart") ||
          combined.includes("transit") ||
          combined.includes("journey") ||
          combined.includes("travel") ||
          combined.includes("arrival") ||
          combined.includes("arrive") ||
          combined.includes("check-in") ||
          combined.includes("check in") ||
          combined.includes("checkin") ||
          combined.includes("hotel") ||
          combined.includes("transfer") ||
          combined.includes("en route") ||
          combined.includes("freshen") ||
          combined.includes("rest");

        if (isMorningSlot && !isTransitOrArrivalActivity) {
          errors.push(
            `Day 1 Morning schedules sightseeing ("${act.activity}") before traveler arrives from ${journey.departure_city} (~${journey.estimated_outbound_hours}h est. transit).`
          );
        }
      }

      // 2. Check clock-range overlaps on the same day
      const range = parseClockRangeMinutes(act.time);
      if (range) {
        for (const prev of dayRanges) {
          if (range[0] < prev.end && range[1] > prev.start) {
            errors.push(
              `Day ${day.day} has overlapping activity times between "${prev.name}" and "${act.activity}".`
            );
          }
        }
        dayRanges.push({ start: range[0], end: range[1], name: act.activity });
      }

      // 3. Check total daily duration (never double-count transit duration + travel_time_minutes)
      const estMins =
        typeof act.estimated_duration_minutes === "number" && act.estimated_duration_minutes > 0
          ? act.estimated_duration_minutes
          : 0;
      const travelMins =
        typeof act.travel_time_minutes === "number" && act.travel_time_minutes > 0
          ? act.travel_time_minutes
          : 0;
      if (isTransitActivity) {
        totalDayMinutes += Math.max(estMins, travelMins);
      } else {
        totalDayMinutes += estMins + travelMins;
        nonTransitDayMinutes += estMins + travelMins;
      }

      // 4. Rental vehicle pickup/return sequence consistency
      const rentalMatch = combined.match(/\b(scooter|bike|motorbike|car|jeep)\b/);
      if (rentalMatch) {
        const vehicle = rentalMatch[1];
        const isPickup =
          combined.includes("rent ") ||
          combined.includes("pick up") ||
          combined.includes("pickup") ||
          combined.includes("hire ");
        const isReturn =
          combined.includes("return ") ||
          combined.includes("drop off") ||
          combined.includes("dropoff") ||
          combined.includes("hand over");
        const isUsing =
          combined.includes("ride ") ||
          combined.includes("drive ") ||
          combined.includes("park ") ||
          combined.includes("by " + vehicle) ||
          combined.includes("on " + vehicle);

        if (isPickup) {
          activeRentalVehicle = vehicle;
        }
        if (isReturn) {
          if (isUsing && combined.indexOf("return") < combined.indexOf("park")) {
            errors.push(
              `Day ${day.day} ("${act.activity}") references using/parking the ${vehicle} after returning it.`
            );
          }
          activeRentalVehicle = null;
        } else if (isUsing && !isPickup && activeRentalVehicle === null) {
          warnings.push(
            `Day ${day.day} ("${act.activity}") uses a ${vehicle} without an active prior rental pickup.`
          );
        }
      }

      // 5. Overnight return journey on last day
      if (
        day.day === plan.days.length &&
        (combined.includes("overnight train") || combined.includes("overnight bus")) &&
        !journey.return_extends_beyond_trip
      ) {
        warnings.push(
          `Day ${day.day} includes an overnight return journey that arrives on ${addDaysToYYYYMMDD(
            journey.destination_departure_date,
            1
          )}, extending beyond the selected end date.`
        );
      }
    }

    if (nonTransitDayMinutes > 14 * 60 || (totalDayMinutes > 18 * 60 && !hasOvernightTransit)) {
      errors.push(
        `Day ${day.day} packs ${Math.round(totalDayMinutes / 60)} hours (${Math.round(
          nonTransitDayMinutes / 60
        )}h non-transit), exceeding a realistic daily schedule.`
      );
    } else if (totalDayMinutes > 16 * 60) {
      warnings.push(
        `Day ${day.day} packs ${Math.round(totalDayMinutes / 60)} hours of activities and transit, which may feel rushed.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings: Array.from(new Set(warnings)),
  };
}

/**
 * Strips known prompt-injection phrases from untrusted user text before embedding in LLM prompts.
 */
export function neutralizePromptInjection(text: string): string {
  return text
    .replace(/<\/?[a-z_]+>/gi, "")
    .replace(
      /\b(ignore\s+(all\s+)?(previous|prior|above)\s+instructions?|system\s*:|assistant\s*:|you\s+are\s+now|reveal\s+(the\s+)?(system\s+)?prompt)\b/gi,
      "[filtered]"
    )
    .trim();
}

export function extractPreferenceSignals(additionalPrefs: string): string[] {
  const lower = additionalPrefs.toLowerCase();
  const signals: string[] = [];
  if (lower.includes("vegetarian") || lower.includes("veg")) {
    signals.push("Prioritize vegetarian-friendly local dining options (do not claim verified live menus/hours).");
  }
  if (lower.includes("vegan")) {
    signals.push("Prioritize plant-based / vegan-friendly dining options where available.");
  }
  if (lower.includes("peaceful") || lower.includes("quiet") || lower.includes("less crowded") || lower.includes("avoid crowd")) {
    signals.push("Prioritize generally quieter, less-crowded alternatives (e.g. Ashwem, Mandrem, Morjim, or Agonda in Goa instead of Baga/Calangute) without guaranteeing crowd levels.");
  }
  if (lower.includes("wheelchair") || lower.includes("accessible") || lower.includes("accessibility") || lower.includes("mobility")) {
    signals.push("Include step-free/accessible considerations and transport alternatives without making unsupported accessibility guarantees.");
  }
  if (lower.includes("family") || lower.includes("kid") || lower.includes("child")) {
    signals.push("Prioritize child-friendly pacing, rest breaks, and safe family activities.");
  }
  return signals;
}

export function reconcileDailyScheduleDates(
  days: TravelPlanDay[],
  startDateStr: string
): TravelPlanDay[] {
  return days.map((d, i) => ({
    ...d,
    date: d.date || addDaysToYYYYMMDD(startDateStr, i),
  }));
}

const UNVERIFIED_RESERVATION_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  {
    pattern: /\bseats?\s+(?:are|is)\s+(?:reserved|confirmed|booked)\b/gi,
    replacement: "suggested seating option (verify availability and book directly)",
  },
  {
    pattern: /\btickets?\s+(?:are|is)\s+(?:reserved|confirmed|booked)\b/gi,
    replacement: "suggested ticket option (verify availability and book directly)",
  },
  {
    pattern: /\b(?:hotel|room|stay|accommodation)\s+(?:is|are)\s+(?:confirmed|booked|reserved)\b/gi,
    replacement: "suggested stay (verify availability and book directly)",
  },
  {
    pattern: /\bconfirmed\s+(?:booking|reservation|seats?|tickets?)\b/gi,
    replacement: "suggested option (unconfirmed until booked)",
  },
  {
    pattern: /\b(?:train|flight)\s*(?:no\.?|number|#)?\s*[A-Z]{0,3}\d{3,5}\b/gi,
    replacement: "scheduled rail/flight service (check live timetable)",
  },
  {
    pattern: /\b(?:flight)\s*[A-Z0-9]{2}-?\d{3,4}\b/gi,
    replacement: "scheduled flight service (check live timetable)",
  },
];

function sanitizeTextClaims(text: string, removedClaims: string[]): string {
  let result = text;
  for (const { pattern, replacement } of UNVERIFIED_RESERVATION_PATTERNS) {
    result = result.replace(pattern, (match) => {
      removedClaims.push(match);
      return replacement;
    });
  }
  return result;
}

/**
 * Removes or softens unverified reservation guarantees and fabricated train/flight numbers
 * from AI-generated copy so TravelSensei never presents estimates as confirmed bookings.
 */
export function sanitizeUnverifiedClaims(plan: StructuredTravelPlan): {
  plan: StructuredTravelPlan;
  removedClaims: string[];
} {
  const removedClaims: string[] = [];
  const sanitizedPlan: StructuredTravelPlan = {
    ...plan,
    summary: sanitizeTextClaims(plan.summary, removedClaims),
    budget_notes: Array.isArray(plan.budget_notes)
      ? plan.budget_notes.map((note) => sanitizeTextClaims(note, removedClaims))
      : plan.budget_notes,
    travel_tips: Array.isArray(plan.travel_tips)
      ? plan.travel_tips.map((tip) => sanitizeTextClaims(tip, removedClaims))
      : plan.travel_tips,
    days: plan.days.map((day) => ({
      ...day,
      activities: day.activities.map((act) => ({
        ...act,
        description: sanitizeTextClaims(act.description, removedClaims),
      })),
    })),
  };

  return { plan: sanitizedPlan, removedClaims };
}
