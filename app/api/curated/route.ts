import { NextResponse } from "next/server";
import { getNearbyAttractions } from "@/lib/attractions";
import { getNearbyRestaurants } from "@/lib/restaurants";
import { getEvents, resolveCountryCode } from "@/lib/events";
import {
  CuratedItem,
  normalizeAttractionToCuratedItem,
  normalizeRestaurantToCuratedItem,
  normalizeEventToCuratedItem,
  calculateCategoryCounts,
  CuratedApiResponse,
  CuratedDestinationContext,
} from "@/lib/recommendations/curated";
import { generateHybridRecommendations, Destination } from "@/lib/recommendations";
import { createClient } from "@/lib/supabase/server";

function parseCoordinate(
  value: string | null,
  name: string,
  defaultValue: number,
  min: number,
  max: number
): { val: number; error?: string } {
  if (value === null || value.trim() === "") {
    return { val: defaultValue };
  }

  const num = Number(value.trim());
  if (isNaN(num) || !isFinite(num)) {
    return { val: defaultValue, error: `Invalid ${name}: must be a finite number` };
  }

  if (num < min || num > max) {
    return { val: defaultValue, error: `Invalid ${name}: must be between ${min} and ${max}` };
  }

  return { val: num };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    // 1. Parse coordinates with sensible defaults for Hyderabad if none provided
    const defaultLat = 17.3850;
    const defaultLng = 78.4867;

    const latRes = parseCoordinate(searchParams.get("latitude"), "latitude", defaultLat, -90, 90);
    const lngRes = parseCoordinate(searchParams.get("longitude"), "longitude", defaultLng, -180, 180);

    const latitude = latRes.val;
    const longitude = lngRes.val;

    const destinationName = (searchParams.get("destination") || searchParams.get("destinationName") || "Hyderabad").trim();
    const stateCountry = (searchParams.get("state_country") || searchParams.get("stateCountry") || "India").trim();
    const durationParam = parseInt(searchParams.get("duration") || "5", 10);
    const duration = isNaN(durationParam) || durationParam < 1 ? 5 : Math.min(durationParam, 30);
    const travelStyle = searchParams.get("travel_style") || searchParams.get("travelStyle") || "Cultural";
    const budgetParam = parseFloat(searchParams.get("budget") || "30000");
    const budget = isNaN(budgetParam) || budgetParam <= 0 ? 30000 : budgetParam;
    const season = searchParams.get("season") || "Spring";

    const providersUsed = {
      attractions: false,
      restaurants: false,
      events: false,
      recommendationScore: false,
    };

    // 2. Fetch attractions, restaurants, and events concurrently
    const [attractionsResult, restaurantsResult, eventsResult, hybridScoreResult] = await Promise.allSettled([
      // A. Real Nearby Attractions (Geoapify)
      getNearbyAttractions({
        latitude,
        longitude,
        destinationName,
        stateCountry,
        radius: 12000,
        limit: 12,
      }),

      // B. Real Nearby Restaurants (OpenStreetMap Overpass)
      getNearbyRestaurants({
        latitude,
        longitude,
        radius: 4000,
        limit: 8,
      }),

      // C. Real Destination Events (StungEvents)
      getEvents({
        city: destinationName,
        country: resolveCountryCode(stateCountry),
        limit: 6,
      }),

      // D. Real Hybrid Match Score for Destination (if in database / dataset)
      (async () => {
        try {
          const supabase = await createClient();
          const { data: dbDests } = await supabase
            .from("destinations")
            .select("*");

          if (Array.isArray(dbDests) && dbDests.length > 0) {
            const catalogDests = (dbDests as Destination[]).filter(
              (d) => !d.description?.startsWith("Custom destination:")
            );
            const recommendations = generateHybridRecommendations(
              catalogDests,
              {
                travel_style: travelStyle,
                budget,
                duration,
                season,
              }
            );

            // Find matching destination score
            const matched = recommendations.find(
              (r) =>
                r.destination.name.toLowerCase() === destinationName.toLowerCase() ||
                (destinationName.toLowerCase().includes(r.destination.name.toLowerCase()))
            );

            if (matched && typeof matched.score === "number") {
              return matched.score;
            }
          }
          return null;
        } catch {
          return null;
        }
      })(),
    ]);

    const curatedItems: CuratedItem[] = [];

    // Process Attractions
    if (attractionsResult.status === "fulfilled" && attractionsResult.value?.attractions) {
      providersUsed.attractions = true;
      for (const attr of attractionsResult.value.attractions) {
        curatedItems.push(normalizeAttractionToCuratedItem(attr));
      }
    }

    // Process Restaurants
    if (restaurantsResult.status === "fulfilled" && restaurantsResult.value?.restaurants) {
      providersUsed.restaurants = true;
      for (const rest of restaurantsResult.value.restaurants) {
        curatedItems.push(normalizeRestaurantToCuratedItem(rest));
      }
    }

    // Process Events
    if (eventsResult.status === "fulfilled" && eventsResult.value?.events) {
      providersUsed.events = true;
      for (const evt of eventsResult.value.events) {
        curatedItems.push(normalizeEventToCuratedItem(evt));
      }
    }

    // Match Score
    let matchScore: number | null = null;
    if (hybridScoreResult.status === "fulfilled" && typeof hybridScoreResult.value === "number") {
      matchScore = hybridScoreResult.value;
      providersUsed.recommendationScore = true;
    }

    // Interleave items gracefully so cards present a balanced mix of categories
    const historyItems = curatedItems.filter((i) => i.assignedCategories.includes("history"));
    const foodItems = curatedItems.filter((i) => i.assignedCategories.includes("food"));
    const cultureItems = curatedItems.filter((i) => i.assignedCategories.includes("culture") && !i.assignedCategories.includes("history"));
    const otherItems = curatedItems.filter(
      (i) => !i.assignedCategories.includes("history") && !i.assignedCategories.includes("food") && !i.assignedCategories.includes("culture")
    );

    const balancedItems: CuratedItem[] = [];
    const maxLen = Math.max(historyItems.length, foodItems.length, cultureItems.length, otherItems.length);
    const seenIds = new Set<string>();

    for (let i = 0; i < maxLen; i++) {
      if (historyItems[i] && !seenIds.has(historyItems[i].id)) {
        balancedItems.push(historyItems[i]);
        seenIds.add(historyItems[i].id);
      }
      if (foodItems[i] && !seenIds.has(foodItems[i].id)) {
        balancedItems.push(foodItems[i]);
        seenIds.add(foodItems[i].id);
      }
      if (cultureItems[i] && !seenIds.has(cultureItems[i].id)) {
        balancedItems.push(cultureItems[i]);
        seenIds.add(cultureItems[i].id);
      }
      if (otherItems[i] && !seenIds.has(otherItems[i].id)) {
        balancedItems.push(otherItems[i]);
        seenIds.add(otherItems[i].id);
      }
    }

    // Remaining items if any
    for (const item of curatedItems) {
      if (!seenIds.has(item.id)) {
        balancedItems.push(item);
        seenIds.add(item.id);
      }
    }

    const counts = calculateCategoryCounts(balancedItems);

    const destinationContext: CuratedDestinationContext = {
      name: destinationName,
      state_country: stateCountry,
      latitude,
      longitude,
      duration,
      matchScore,
      travel_style: travelStyle,
    };

    const responseBody: CuratedApiResponse = {
      success: true,
      destination: destinationContext,
      items: balancedItems,
      counts,
      matchScore,
      providersUsed,
    };

    return NextResponse.json(responseBody, { status: 200 });
  } catch (error: unknown) {
    console.error("Error in /api/curated:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to load curated recommendations.",
        destination: {
          name: "Selected Destination",
          state_country: null,
          latitude: 0,
          longitude: 0,
          duration: 5,
        },
        items: [],
        counts: { all: 0, history: 0, food: 0, culture: 0 },
        providersUsed: {
          attractions: false,
          restaurants: false,
          events: false,
          recommendationScore: false,
        },
      },
      { status: 500 }
    );
  }
}
