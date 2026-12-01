import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateRecommendations, Destination } from "@/lib/recommendations";
import { generateAITravelPlan } from "@/lib/ai";
import {
  resolveOrCreateCustomDestination,
  CustomDestinationError,
} from "@/lib/destinations/custom";
import { checkRateLimit, rateLimitResponse } from "@/lib/security/rateLimit";
import {
  MAX_ADULTS,
  MAX_BUDGET_INR,
  MAX_CHILDREN,
  MAX_DURATION_DAYS,
  MAX_TOTAL_TRAVELERS,
  MIN_ADULTS,
  MIN_BUDGET_INR,
  MIN_CHILDREN,
  MIN_DURATION_DAYS,
  calculateBudgetBreakdown,
  calculateInclusiveTripDates,
  detectSuggestedSeason,
  isPastDateStr,
  sanitizeAdditionalPreferences,
} from "@/lib/travel-planner/utils";
import {
  computeJourneyContext,
  extractPreferenceSignals,
  neutralizePromptInjection,
  reconcileBudgetBreakdown,
  reconcileDailyScheduleDates,
  sanitizeUnverifiedClaims,
  validateItineraryFeasibility,
} from "@/lib/ai/feasibility";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const dateObj = new Date(Date.UTC(year, month - 1, day));
  return (
    dateObj.getUTCFullYear() === year &&
    dateObj.getUTCMonth() === month - 1 &&
    dateObj.getUTCDate() === day
  );
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user strictly from Supabase session
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    const aiRateLimit = checkRateLimit(`ai:travel-plan:${user.id}`, 10, 10 * 60 * 1000);
    if (!aiRateLimit.allowed) {
      return rateLimitResponse(
        aiRateLimit.retryAfterSeconds,
        "AI itinerary generation limit reached. Please wait a few minutes before generating another plan."
      );
    }

    // 2. Parse request body JSON
    let body: Record<string, unknown> = {};
    const text = await request.text();
    if (text && text.trim().length > 0) {
      try {
        body = JSON.parse(text);
      } catch {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid JSON format in request body.",
          },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        {
          success: false,
          message: "Missing request body.",
        },
        { status: 400 }
      );
    }

    // 3. Validate destination_id or destination
    let destinationName = "";
    let destinationStateCountry = "";
    let destinationLat: number | undefined;
    let destinationLng: number | undefined;

    if (typeof body.destination === "string" && body.destination.trim()) {
      destinationName = body.destination.trim();
    } else if (body.destination && typeof body.destination === "object") {
      const dObj = body.destination as Record<string, unknown>;
      if (typeof dObj.name === "string") destinationName = dObj.name.trim();
      if (typeof dObj.state_country === "string") destinationStateCountry = dObj.state_country.trim();
      if (typeof dObj.latitude === "number") destinationLat = dObj.latitude;
      if (typeof dObj.longitude === "number") destinationLng = dObj.longitude;
    } else if (typeof body.destination_name === "string" && body.destination_name.trim()) {
      destinationName = body.destination_name.trim();
    }

    if (typeof body.destination_state_country === "string" && body.destination_state_country.trim()) {
      destinationStateCountry = body.destination_state_country.trim();
    }
    if (typeof body.latitude === "number" && isFinite(body.latitude)) {
      destinationLat = body.latitude;
    }
    if (typeof body.longitude === "number" && isFinite(body.longitude)) {
      destinationLng = body.longitude;
    }

    const rawDestinationId = body.destination_id;
    let cleanDestinationId: string | null = null;

    if (typeof rawDestinationId === "string" && rawDestinationId.trim()) {
      if (UUID_REGEX.test(rawDestinationId.trim())) {
        cleanDestinationId = rawDestinationId.trim();
      } else if (!destinationName) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid destination_id format. Must be a valid UUID.",
          },
          { status: 400 }
        );
      }
    }

    if (!cleanDestinationId && !destinationName) {
      return NextResponse.json(
        {
          success: false,
          message: "Missing required field: destination_id",
        },
        { status: 400 }
      );
    }

    // 4. Validate travel_date
    const travelDate = body.travel_date;
    if (!travelDate || typeof travelDate !== "string" || !travelDate.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Missing required field: travel_date. Format must be YYYY-MM-DD.",
        },
        { status: 400 }
      );
    }

    const cleanTravelDate = travelDate.trim();
    if (!isValidCalendarDate(cleanTravelDate)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid travel_date: must be a valid calendar date in YYYY-MM-DD format.",
        },
        { status: 400 }
      );
    }

    if (isPastDateStr(cleanTravelDate)) {
      return NextResponse.json(
        {
          success: false,
          message: "Start date cannot be in the past. Please choose today or a future date.",
        },
        { status: 400 }
      );
    }

    // Optional duration validation (1-14 days)
    let reqDuration: number | undefined;
    if (body.duration !== undefined && body.duration !== null) {
      if (
        typeof body.duration !== "number" ||
        !Number.isInteger(body.duration) ||
        body.duration < MIN_DURATION_DAYS ||
        body.duration > MAX_DURATION_DAYS
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid duration: must be a positive integer between ${MIN_DURATION_DAYS} and ${MAX_DURATION_DAYS} days.`,
          },
          { status: 400 }
        );
      }
      reqDuration = body.duration;
    }

    // Optional travelers validation (adults >= 1, children >= 0, total <= 25)
    let reqAdults = 1;
    if (body.adults !== undefined && body.adults !== null) {
      if (
        typeof body.adults !== "number" ||
        !Number.isInteger(body.adults) ||
        body.adults < MIN_ADULTS ||
        body.adults > MAX_ADULTS
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid adults count: must be an integer between ${MIN_ADULTS} and ${MAX_ADULTS}.`,
          },
          { status: 400 }
        );
      }
      reqAdults = body.adults;
    }

    let reqChildren = 0;
    if (body.children !== undefined && body.children !== null) {
      if (
        typeof body.children !== "number" ||
        !Number.isInteger(body.children) ||
        body.children < MIN_CHILDREN ||
        body.children > MAX_CHILDREN
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid children count: must be an integer between ${MIN_CHILDREN} and ${MAX_CHILDREN}.`,
          },
          { status: 400 }
        );
      }
      reqChildren = body.children;
    }

    if (reqAdults + reqChildren > MAX_TOTAL_TRAVELERS) {
      return NextResponse.json(
        {
          success: false,
          message: `Total travelers cannot exceed ${MAX_TOTAL_TRAVELERS}.`,
        },
        { status: 400 }
      );
    }

    // Optional departure_city validation
    let reqDepartureCity: string | undefined;
    if (body.departure_city !== undefined && body.departure_city !== null && String(body.departure_city).trim() !== "") {
      if (typeof body.departure_city !== "string" || body.departure_city.trim().length > 80) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid departure_city: must be text up to 80 characters.",
          },
          { status: 400 }
        );
      }
      reqDepartureCity = body.departure_city.trim();
    }

    // Optional budget validation (INR 2,000 - 50,00,000)
    let reqBudget: number | undefined;
    if (body.budget !== undefined && body.budget !== null) {
      if (
        typeof body.budget !== "number" ||
        isNaN(body.budget) ||
        !isFinite(body.budget) ||
        body.budget < MIN_BUDGET_INR ||
        body.budget > MAX_BUDGET_INR
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid budget: must be between ₹${MIN_BUDGET_INR.toLocaleString("en-IN")} and ₹${MAX_BUDGET_INR.toLocaleString("en-IN")}.`,
          },
          { status: 400 }
        );
      }
      reqBudget = Math.round(body.budget);
    }

    // Optional travel_styles (array) and travel_style (string) validation
    let reqTravelStyles: string[] | undefined;
    if (body.travel_styles !== undefined && body.travel_styles !== null) {
      if (!Array.isArray(body.travel_styles)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid travel_styles: must be an array of style names.",
          },
          { status: 400 }
        );
      }
      const cleaned = body.travel_styles
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 11);
      if (cleaned.length > 0) {
        reqTravelStyles = Array.from(new Set(cleaned));
      }
    }

    let reqTravelStyle: string | undefined;
    if (body.travel_style !== undefined && body.travel_style !== null) {
      if (typeof body.travel_style !== "string" || !body.travel_style.trim() || body.travel_style.trim().length > 160) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid travel_style: must be a non-empty string up to 160 characters.",
          },
          { status: 400 }
        );
      }
      reqTravelStyle = body.travel_style.trim();
    }
    if (!reqTravelStyle && reqTravelStyles && reqTravelStyles.length > 0) {
      reqTravelStyle = reqTravelStyles.join(", ").slice(0, 160);
    }
    if (!reqTravelStyles && reqTravelStyle) {
      reqTravelStyles = reqTravelStyle.split(",").map((s) => s.trim()).filter(Boolean);
    }

    // Optional interests validation
    let reqInterests: string[] = [];
    if (body.interests !== undefined && body.interests !== null) {
      if (!Array.isArray(body.interests)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid interests: must be an array of strings.",
          },
          { status: 400 }
        );
      }
      reqInterests = Array.from(
        new Set(
          body.interests
            .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
            .map((s) => s.trim())
            .slice(0, 20)
        )
      );
    }

    // Optional season & season_mode validation
    const reqSeasonMode: "auto" | "manual" =
      body.season_mode === "manual" ? "manual" : "auto";

    let reqSeason: string | undefined;
    if (body.season !== undefined && body.season !== null) {
      if (typeof body.season !== "string" || !body.season.trim() || body.season.trim().length > 50) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid season: must be a non-empty string up to 50 characters.",
          },
          { status: 400 }
        );
      }
      reqSeason = body.season.trim();
    }

    // Optional additional_preferences validation (max 500 chars)
    const prefsSanitized = sanitizeAdditionalPreferences(body.additional_preferences);
    if (prefsSanitized.error) {
      return NextResponse.json(
        {
          success: false,
          message: prefsSanitized.error,
        },
        { status: 400 }
      );
    }
    const reqAdditionalPrefs = prefsSanitized.value;

    // 5. Retrieve destination from database (by ID or name)
    let destination: Destination | null = null;

    if (cleanDestinationId) {
      const { data: destinationData, error: destError } = await supabase
        .from("destinations")
        .select("id, name, state_country, description, latitude, longitude, created_at")
        .eq("id", cleanDestinationId)
        .maybeSingle();

      if (!destError && destinationData) {
        destination = destinationData as Destination;
      }
    }

    if (!destination && destinationName) {
      try {
        destination = await resolveOrCreateCustomDestination(supabase, user.id, {
          name: destinationName,
          stateCountry: destinationStateCountry,
          latitude: destinationLat,
          longitude: destinationLng,
        });
      } catch (err: unknown) {
        if (err instanceof CustomDestinationError) {
          return NextResponse.json(
            {
              success: false,
              message: err.message,
              error: { code: err.code, message: err.message },
            },
            { status: err.status }
          );
        }
        throw err;
      }
    }

    if (!destination) {
      return NextResponse.json(
        {
          success: false,
          message: "Destination not found.",
        },
        { status: 404 }
      );
    }

    // 6. Retrieve user's saved preferences for fallback criteria
    const { data: userPref } = await supabase
      .from("user_preferences")
      .select("travel_style, budget")
      .eq("user_id", user.id)
      .maybeSingle();

    const effectiveTravelStyle = reqTravelStyle ?? userPref?.travel_style ?? undefined;
    const effectiveTravelStyles =
      reqTravelStyles && reqTravelStyles.length > 0
        ? reqTravelStyles
        : effectiveTravelStyle
        ? effectiveTravelStyle.split(",").map((s: string) => s.trim()).filter(Boolean)
        : ["Cultural"];
    const effectiveBudget = reqBudget ?? userPref?.budget ?? undefined;
    const effectiveDuration = reqDuration ?? 3;
    const detectedSeasonInfo = detectSuggestedSeason({
      startDateStr: cleanTravelDate,
      destinationName: destination.name,
      stateCountry: destination.state_country,
      latitude: destination.latitude,
      longitude: destination.longitude,
    });
    const effectiveSeasonMode: "auto" | "manual" =
      reqSeasonMode === "manual" && reqSeason && reqSeason.toLowerCase() !== "auto"
        ? "manual"
        : "auto";
    const effectiveSeason =
      effectiveSeasonMode === "manual" && reqSeason
        ? reqSeason
        : detectedSeasonInfo.season;

    const inclusiveDates = calculateInclusiveTripDates(cleanTravelDate, effectiveDuration);
    const budgetSummary = calculateBudgetBreakdown(
      effectiveBudget ?? 30000,
      reqAdults,
      reqChildren,
      effectiveDuration
    );
    const tripScope: "complete_journey" | "destination_stay_only" =
      body.trip_scope === "destination_stay_only" ? "destination_stay_only" : "complete_journey";
    const journeySummary = computeJourneyContext({
      departureCity: reqDepartureCity,
      destinationName: destination.name,
      destinationLat: destination.latitude,
      destinationLng: destination.longitude,
      startDateStr: cleanTravelDate,
      durationDays: effectiveDuration,
      budgetInr: effectiveBudget,
      tripScope,
    });
    const cleanPrefsText = neutralizePromptInjection(reqAdditionalPrefs);
    const preferenceSignals = extractPreferenceSignals(cleanPrefsText);

    // 7. Compute deterministic recommendation score and explainability reasons
    const recommendations = generateRecommendations([destination], {
      travel_style: effectiveTravelStyle,
      travel_styles: effectiveTravelStyles,
      interests: reqInterests,
      budget: effectiveBudget,
      duration: effectiveDuration,
      season: effectiveSeason,
      adults: reqAdults,
      children: reqChildren,
    });

    const recommendation = recommendations[0] || {
      destination,
      score: 50,
      reasons: ["Selected destination"],
    };

    // 8. Generate personalized AI travel plan using Groq + bounded feasibility correction
    const basePlanOptions = {
      destination,
      preferences: {
        travel_style: effectiveTravelStyle,
        travel_styles: effectiveTravelStyles,
        interests: reqInterests,
        budget: effectiveBudget,
        duration: effectiveDuration,
        season: effectiveSeason,
        adults: reqAdults,
        children: reqChildren,
      },
      recommendation,
      planningContext: {
        departureCity: reqDepartureCity,
        startDate: inclusiveDates.formattedStart || cleanTravelDate,
        endDate: inclusiveDates.formattedEnd || inclusiveDates.endDateStr,
        adults: reqAdults,
        children: reqChildren,
        totalTravelers: reqAdults + reqChildren,
        perTravelerBudget: budgetSummary.perTraveler,
        groupBudgetPerDay: budgetSummary.groupPerDay,
        perTravelerPerDay: budgetSummary.perTravelerPerDay,
        travelStyles: effectiveTravelStyles,
        interests: reqInterests,
        seasonMode: effectiveSeasonMode,
        additionalPreferences: cleanPrefsText,
        preferenceSignals,
        budgetWarning: budgetSummary.budgetWarning,
        journeySummary,
      },
    };

    let travelPlan;
    try {
      const TOTAL_DEADLINE_MS = 27000;
      const genStartMs = Date.now();
      travelPlan = await generateAITravelPlan(basePlanOptions, 20000);

      const feasibilityCheck = validateItineraryFeasibility(travelPlan, journeySummary);
      const initialBudgetCheck = reconcileBudgetBreakdown(travelPlan.expense_items, {
        userTotalBudget: effectiveBudget ?? 30000,
        adults: reqAdults,
        children: reqChildren,
        duration: effectiveDuration,
        hasDepartureCity: Boolean(reqDepartureCity),
      });

      const correctionFeedback: string[] = [...feasibilityCheck.errors];
      if (
        !initialBudgetCheck.has_missing_prices &&
        !initialBudgetCheck.is_within_budget &&
        effectiveBudget
      ) {
        correctionFeedback.push(
          `Estimated total expenses (₹${initialBudgetCheck.total_estimated_inr.toLocaleString(
            "en-IN"
          )}) exceed the ₹${effectiveBudget.toLocaleString(
            "en-IN"
          )} group budget. Optimize by choosing economical rail/bus transport, budget guesthouse/hostel rooms, and free/low-cost attractions while keeping preferences.`
        );
      }

      const remainingMs = TOTAL_DEADLINE_MS - (Date.now() - genStartMs);
      // Bounded single correction attempt only if genuine feasibility or budget issues exist and shared 23s deadline allows
      if (correctionFeedback.length > 0 && remainingMs >= 7000) {
        try {
          travelPlan = await generateAITravelPlan(
            {
              ...basePlanOptions,
              planningContext: {
                ...basePlanOptions.planningContext,
                correctionFeedback,
              },
            },
            Math.min(11000, remainingMs)
          );
        } catch {
          // Keep original plan and attach feasibility/budget guidance below
        }
      }

      const { plan: sanitizedPlan } = sanitizeUnverifiedClaims(travelPlan);
      travelPlan = sanitizedPlan;

      const finalFeasibility = validateItineraryFeasibility(travelPlan, journeySummary);
      const reconciledBudget = reconcileBudgetBreakdown(travelPlan.expense_items, {
        userTotalBudget: effectiveBudget ?? 30000,
        adults: reqAdults,
        children: reqChildren,
        duration: effectiveDuration,
        hasDepartureCity: Boolean(reqDepartureCity),
      });

      travelPlan = {
        ...travelPlan,
        days: reconcileDailyScheduleDates(travelPlan.days, cleanTravelDate),
        journey_summary: journeySummary,
        reconciled_budget: reconciledBudget,
        feasibility_warnings: Array.from(
          new Set([...finalFeasibility.errors, ...finalFeasibility.warnings])
        ),
        budget_warning:
          reconciledBudget.has_missing_prices
            ? `Some estimated prices (${reconciledBudget.missing_price_categories.join(", ")}) were unavailable, so total estimated cost may be higher.`
            : !reconciledBudget.is_within_budget
            ? `Estimated total expenses (₹${reconciledBudget.total_estimated_inr.toLocaleString("en-IN")}) exceed your group budget (₹${reconciledBudget.user_total_budget_inr.toLocaleString("en-IN")}) by ₹${Math.abs(reconciledBudget.remaining_or_overspend_inr).toLocaleString("en-IN")}. Consider adjusting travel dates, transport mode, or accommodation tier.`
            : travelPlan.budget_warning ?? budgetSummary.budgetWarning,
      };
    } catch (aiErr: unknown) {
      const err = aiErr as { code?: string; message?: string };
      console.error("Groq AI plan generation error:", err.code || "UNKNOWN");

      if (err.code === "GROQ_NOT_CONFIGURED") {
        return NextResponse.json(
          {
            success: false,
            message: "AI travel planning service is temporarily unavailable. Please try again.",
          },
          { status: 503 }
        );
      }

      if (err.code === "GROQ_TIMEOUT") {
        return NextResponse.json(
          {
            success: false,
            message: "AI itinerary generation took too long to respond. Please try again or choose a shorter duration.",
          },
          { status: 504 }
        );
      }

      if (err.code === "GROQ_RATE_LIMIT") {
        return NextResponse.json(
          {
            success: false,
            message: "AI service is currently busy. Please wait a moment and try again.",
          },
          { status: 429 }
        );
      }

      if (err.code === "GROQ_EMPTY_RESPONSE" || err.code === "GROQ_INVALID_JSON" || err.code === "GROQ_INVALID_SCHEMA") {
        return NextResponse.json(
          {
            success: false,
            message: "AI travel planning service generated an invalid response. Please try again.",
          },
          { status: 502 }
        );
      }

      if (err.code === "GROQ_PROVIDER_ERROR") {
        return NextResponse.json(
          {
            success: false,
            message: "AI travel planning service is temporarily unavailable. Please try again.",
          },
          { status: 503 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: "An unexpected error occurred during AI plan generation.",
        },
        { status: 500 }
      );
    }

    // 9. Validate AI plan days before database persistence
    if (!travelPlan || !Array.isArray(travelPlan.days) || travelPlan.days.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "AI travel plan did not contain valid itinerary days.",
        },
        { status: 502 }
      );
    }

    const dayNumbers = new Set<number>();
    for (const d of travelPlan.days) {
      if (typeof d.day !== "number" || d.day <= 0 || dayNumbers.has(d.day)) {
        return NextResponse.json(
          {
            success: false,
            message: "AI travel plan contains invalid or duplicate day numbers.",
          },
          { status: 502 }
        );
      }
      dayNumbers.add(d.day);
    }

    // 10. Persist Trip row to public.trips using authenticated session user.id
    const { data: tripData, error: tripError } = await supabase
      .from("trips")
      .insert({
        user_id: user.id,
        destination_id: destination.id,
        travel_date: cleanTravelDate,
        budget: effectiveBudget !== undefined ? Math.round(effectiveBudget) : 0,
        travel_style: effectiveTravelStyle || "general",
        status: "planned",
      })
      .select("id, user_id, destination_id, travel_date, budget, travel_style, status, created_at")
      .single();

    if (tripError || !tripData) {
      console.error("Failed to insert trip row:", tripError?.message);
      return NextResponse.json(
        {
          success: false,
          message: "Failed to persist trip to database.",
        },
        { status: 500 }
      );
    }

    // 11. Persist Itinerary rows to public.itineraries (storing trip_meta on Day 1 for backward-compatible rich UI)
    const tripMeta = {
      departure_city: reqDepartureCity || null,
      trip_scope: tripScope,
      start_date: cleanTravelDate,
      end_date: inclusiveDates.endDateStr,
      duration: effectiveDuration,
      adults: reqAdults,
      children: reqChildren,
      total_travelers: reqAdults + reqChildren,
      total_budget: effectiveBudget !== undefined ? Math.round(effectiveBudget) : 0,
      per_traveler_budget: budgetSummary.perTraveler,
      group_budget_per_day: budgetSummary.groupPerDay,
      per_traveler_per_day: budgetSummary.perTravelerPerDay,
      travel_styles: effectiveTravelStyles,
      interests: reqInterests,
      season: effectiveSeason,
      season_mode: effectiveSeasonMode,
      additional_preferences: cleanPrefsText || null,
      budget_breakdown: travelPlan.budget_breakdown,
      reconciled_budget: travelPlan.reconciled_budget,
      journey_summary: travelPlan.journey_summary,
      feasibility_warnings: travelPlan.feasibility_warnings,
      seasonal_advice: travelPlan.seasonal_advice,
      safety_accessibility_notes: travelPlan.safety_accessibility_notes,
      budget_warning: travelPlan.budget_warning ?? budgetSummary.budgetWarning,
    };

    const itineraryRows = travelPlan.days.map((day, idx) => ({
      trip_id: tripData.id,
      day_number: day.day,
      schedule_data: {
        title: day.title,
        activities: day.activities,
        ...(day.estimated_day_cost_inr ? { estimated_day_cost_inr: day.estimated_day_cost_inr } : {}),
        ...(idx === 0 ? { trip_meta: tripMeta } : {}),
      },
    }));

    const { data: insertedItineraries, error: itinError } = await supabase
      .from("itineraries")
      .insert(itineraryRows)
      .select("id, trip_id, day_number, schedule_data, created_at");

    if (itinError || !insertedItineraries || insertedItineraries.length !== itineraryRows.length) {
      console.error("Failed to insert itinerary rows. Rolling back trip:", itinError?.message);
      // Rollback / Compensate: Delete the newly created trip (which cascades to any inserted itineraries)
      await supabase.from("trips").delete().eq("id", tripData.id);

      return NextResponse.json(
        {
          success: false,
          message: "Failed to persist travel plan itineraries. Trip creation rolled back.",
        },
        { status: 500 }
      );
    }

    // 12. Return comprehensive saved trip, recommendation, and travel plan payload
    return NextResponse.json(
      {
        success: true,
        trip: {
          id: tripData.id,
          destination_id: tripData.destination_id,
          travel_date: tripData.travel_date,
          end_date: inclusiveDates.endDateStr,
          duration: effectiveDuration,
          adults: reqAdults,
          children: reqChildren,
          total_travelers: reqAdults + reqChildren,
          departure_city: reqDepartureCity || null,
          budget: tripData.budget,
          travel_style: tripData.travel_style,
          travel_styles: effectiveTravelStyles,
          interests: reqInterests,
          season: effectiveSeason,
          season_mode: effectiveSeasonMode,
          status: tripData.status,
          created_at: tripData.created_at,
        },
        recommendation: {
          score: recommendation.score,
          reasons: recommendation.reasons,
        },
        travel_plan: travelPlan,
        itinerary_ids: insertedItineraries.map((it) => it.id),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Unexpected error in /api/ai/travel-plan:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error.",
      },
      { status: 500 }
    );
  }
}
