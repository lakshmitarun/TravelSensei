/**
 * Curated Recommendations Classification and Normalization Utilities
 * Deterministic category classification for attractions, restaurants, and events.
 */

import type { AttractionItem } from "../attractions/types";
import type { RestaurantItem } from "../restaurants/types";
import type { EventItem } from "../events/types";

export type CuratedCategory = "history" | "food" | "culture";

export interface CuratedItem {
  id: string;
  sourceType: "attraction" | "restaurant" | "event";
  title: string;
  subtitle: string;
  categoryBadges: string[];
  assignedCategories: CuratedCategory[];
  latitude?: number | null;
  longitude?: number | null;
  distanceFormatted?: string | null;
  addressSummary?: string | null;
  photoQuery?: string | null;
  directPhotoUrl?: string | null;
  externalUrl?: string | null;
  rating?: number | null;
  rawAttraction?: AttractionItem;
  rawRestaurant?: RestaurantItem;
  rawEvent?: EventItem;
}

export interface CuratedCategoryCounts {
  all: number;
  history: number;
  food: number;
  culture: number;
}

export interface CuratedDestinationContext {
  id?: string;
  name: string;
  state_country?: string | null;
  latitude: number;
  longitude: number;
  duration?: number;
  matchScore?: number | null;
  travel_style?: string | null;
}

export interface CuratedApiResponse {
  success: boolean;
  destination: CuratedDestinationContext;
  items: CuratedItem[];
  counts: CuratedCategoryCounts;
  matchScore?: number | null;
  message?: string;
  providersUsed: {
    attractions: boolean;
    restaurants: boolean;
    events: boolean;
    recommendationScore: boolean;
  };
}

// ----------------------------------------------------------------------
// History Detection Keywords & Categories
// ----------------------------------------------------------------------
const HISTORY_CATEGORY_KEYWORDS = [
  "heritage",
  "building.historic",
  "monument",
  "fort",
  "castle",
  "ruin",
  "ruins",
  "memorial",
  "archaeological",
  "archaeology",
  "historic",
  "historical",
  "tomb",
  "palace",
  "unesco",
  "ancient",
  "history_edu",
  "history",
];

// ----------------------------------------------------------------------
// Culture Detection Keywords & Categories
// ----------------------------------------------------------------------
const CULTURE_CATEGORY_KEYWORDS = [
  "cultural",
  "tourism.sights",
  "museum",
  "art",
  "artwork",
  "gallery",
  "theatre",
  "theater",
  "entertainment.culture",
  "place_of_worship",
  "religion",
  "cathedral",
  "temple",
  "church",
  "mosque",
  "pagoda",
  "shrine",
  "monastery",
  "performing_arts",
  "heritage",
  "folklore",
  "craft",
];

// ----------------------------------------------------------------------
// Food Detection Keywords & Categories
// ----------------------------------------------------------------------
const FOOD_CATEGORY_KEYWORDS = [
  "catering",
  "restaurant",
  "cafe",
  "café",
  "food",
  "dining",
  "bakery",
  "bistro",
  "bar",
  "culinary",
  "gastronomy",
  "eatery",
  "fast_food",
  "food_court",
];

/**
 * Checks if a string or array of strings matches any of the given keywords.
 */
function matchesKeywords(textOrList: string | string[] | undefined | null, keywords: string[]): boolean {
  if (!textOrList) return false;
  const combined = Array.isArray(textOrList)
    ? textOrList.join(" ").toLowerCase()
    : textOrList.toLowerCase();

  return keywords.some((kw) => combined.includes(kw));
}

/**
 * Deterministically classifies an item into CuratedCategories based on real provider metadata.
 */
export function classifyCuratedItem(
  item: {
    sourceType: "attraction" | "restaurant" | "event";
    categories?: string[] | null;
    category?: string | null;
    titleOrName?: string | null;
    cuisine?: string | null;
  }
): CuratedCategory[] {
  const resultCategories = new Set<CuratedCategory>();

  if (item.sourceType === "restaurant") {
    resultCategories.add("food");
    return Array.from(resultCategories);
  }

  if (item.sourceType === "attraction") {
    const cats = item.categories || [];
    const name = item.titleOrName || "";

    // 1. History Classification
    if (
      matchesKeywords(cats, HISTORY_CATEGORY_KEYWORDS) ||
      matchesKeywords(name, ["fort", "palace", "ruins", "monument", "tomb", "heritage", "memorial", "castle", "historic"])
    ) {
      resultCategories.add("history");
    }

    // 2. Culture Classification
    if (
      matchesKeywords(cats, CULTURE_CATEGORY_KEYWORDS) ||
      matchesKeywords(name, ["museum", "temple", "church", "mosque", "art gallery", "theatre", "theater", "cultural center", "cultural centre", "shrine", "monastery"])
    ) {
      resultCategories.add("culture");
    }

    // 3. Food Classification (for culinary sights/catering)
    if (matchesKeywords(cats, FOOD_CATEGORY_KEYWORDS)) {
      resultCategories.add("food");
    }

    return Array.from(resultCategories);
  }

  if (item.sourceType === "event") {
    const cat = (item.category || "").toLowerCase();
    const title = (item.titleOrName || "").toLowerCase();

    // Event food detection
    if (
      matchesKeywords(cat, FOOD_CATEGORY_KEYWORDS) ||
      matchesKeywords(title, ["food", "culinary", "wine", "beer", "feast", "tasting", "dining"])
    ) {
      resultCategories.add("food");
    }

    // Event culture detection
    if (
      matchesKeywords(cat, ["art_galleries", "theatre", "festivals", "concerts", "culture", "art", "music", "dance", "performance"]) ||
      matchesKeywords(title, ["festival", "concert", "theatre", "theater", "orchestra", "art", "exhibition", "cultural", "heritage", "opera", "dance"])
    ) {
      resultCategories.add("culture");
    }

    // Event history detection
    if (
      matchesKeywords(cat, ["history", "heritage"]) ||
      matchesKeywords(title, ["history", "heritage", "historic", "centenary", "anniversary", "historical"])
    ) {
      resultCategories.add("history");
    }

    return Array.from(resultCategories);
  }

  return Array.from(resultCategories);
}

/**
 * Normalizes an AttractionItem into a CuratedItem
 */
export function normalizeAttractionToCuratedItem(attraction: AttractionItem): CuratedItem {
  const categories = attraction.categories || [];
  const assigned = classifyCuratedItem({
    sourceType: "attraction",
    categories,
    titleOrName: attraction.name,
  });

  // Category Badges: clean and humanize
  const badges = categories
    .filter((c) => c !== "tourism")
    .map((c) => {
      const parts = c.split(".");
      const last = parts[parts.length - 1];
      return last.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
    })
    .slice(0, 2);

  if (badges.length === 0) {
    badges.push("Attraction");
  }

  // Format distance
  let distanceFormatted: string | null = null;
  if (typeof attraction.distance === "number" && !isNaN(attraction.distance)) {
    distanceFormatted =
      attraction.distance < 1000
        ? `${Math.round(attraction.distance)} m away`
        : `${(attraction.distance / 1000).toFixed(1)} km away`;
  }

  // Address summary
  const addressSummary =
    attraction.formattedAddress ||
    attraction.formatted ||
    [attraction.city, attraction.state, attraction.country].filter(Boolean).join(", ") ||
    null;

  return {
    id: `attraction-${attraction.id}`,
    sourceType: "attraction",
    title: attraction.name,
    subtitle: badges[0] || "Tourist Attraction",
    categoryBadges: badges,
    assignedCategories: assigned,
    latitude: attraction.latitude,
    longitude: attraction.longitude,
    distanceFormatted,
    addressSummary,
    rating: null, // Geoapify does not provide ratings; strictly null to avoid fake ratings
    rawAttraction: attraction,
  };
}

/**
 * Normalizes a RestaurantItem into a CuratedItem
 */
export function normalizeRestaurantToCuratedItem(restaurant: RestaurantItem): CuratedItem {
  const assigned = classifyCuratedItem({
    sourceType: "restaurant",
    titleOrName: restaurant.name,
    cuisine: restaurant.cuisine,
  });

  // Format cuisine as badges
  const cuisineBadges: string[] = [];
  if (restaurant.cuisine) {
    restaurant.cuisine
      .split(";")
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 2)
      .forEach((c) => {
        cuisineBadges.push(c.charAt(0).toUpperCase() + c.slice(1).toLowerCase());
      });
  }

  if (cuisineBadges.length === 0) {
    cuisineBadges.push("Restaurant");
  }

  let distanceFormatted: string | null = null;
  if (typeof restaurant.distanceMeters === "number" && !isNaN(restaurant.distanceMeters)) {
    distanceFormatted =
      restaurant.distanceMeters < 1000
        ? `${Math.round(restaurant.distanceMeters)} m away`
        : `${(restaurant.distanceMeters / 1000).toFixed(1)} km away`;
  }

  return {
    id: `restaurant-${restaurant.id.replace(/[/:]/g, "-")}`,
    sourceType: "restaurant",
    title: restaurant.name,
    subtitle: cuisineBadges.join(" · "),
    categoryBadges: cuisineBadges,
    assignedCategories: assigned,
    latitude: restaurant.latitude,
    longitude: restaurant.longitude,
    distanceFormatted,
    addressSummary: restaurant.address || null,
    rating: null, // Overpass does not provide verified rating; strictly null to avoid fake ratings
    directPhotoUrl: restaurant.photo?.url || null,
    externalUrl: restaurant.website || null,
    rawRestaurant: restaurant,
  };
}

/**
 * Normalizes an EventItem into a CuratedItem
 */
export function normalizeEventToCuratedItem(event: EventItem): CuratedItem {
  const assigned = classifyCuratedItem({
    sourceType: "event",
    category: event.category,
    titleOrName: event.title,
  });

  const badges: string[] = [];
  if (event.category) {
    badges.push(
      event.category
        .replace(/_/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase())
    );
  }
  if (event.subcategory && badges.length < 2) {
    badges.push(
      event.subcategory
        .replace(/_/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase())
    );
  }
  if (badges.length === 0) {
    badges.push("Event");
  }

  let dateFormatted: string | null = null;
  if (event.startDate) {
    try {
      const d = new Date(event.startDate);
      if (!isNaN(d.getTime())) {
        dateFormatted = d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
      }
    } catch {
      dateFormatted = null;
    }
  }

  return {
    id: `event-${event.id}`,
    sourceType: "event",
    title: event.title,
    subtitle: dateFormatted ? `${badges[0]} • ${dateFormatted}` : badges[0],
    categoryBadges: badges,
    assignedCategories: assigned,
    latitude: event.latitude,
    longitude: event.longitude,
    distanceFormatted: dateFormatted || null,
    addressSummary: event.venueName || event.venueAddress || [event.city, event.country].filter(Boolean).join(", ") || null,
    rating: null,
    directPhotoUrl: event.imageUrl || null,
    externalUrl: event.ticketUrl || event.eventUrl || null,
    rawEvent: event,
  };
}

/**
 * Calculates category counts dynamically from items array.
 */
export function calculateCategoryCounts(items: CuratedItem[]): CuratedCategoryCounts {
  let history = 0;
  let food = 0;
  let culture = 0;

  for (const item of items) {
    if (item.assignedCategories.includes("history")) history++;
    if (item.assignedCategories.includes("food")) food++;
    if (item.assignedCategories.includes("culture")) culture++;
  }

  return {
    all: items.length,
    history,
    food,
    culture,
  };
}

/**
 * Filters curated items by selected category tab.
 */
export function filterCuratedItems(
  items: CuratedItem[],
  category: CuratedCategory | "all"
): CuratedItem[] {
  if (category === "all") {
    return items;
  }
  return items.filter((item) => item.assignedCategories.includes(category));
}

export const CURATED_PAGE_SIZE = 4;

/**
 * Paginates an array of curated items.
 */
export function paginateCuratedItems(
  items: CuratedItem[],
  page: number = 1,
  pageSize: number = CURATED_PAGE_SIZE
): {
  paginatedItems: CuratedItem[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
} {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedItems = items.slice(startIndex, startIndex + pageSize);

  return {
    paginatedItems,
    currentPage,
    totalPages,
    totalItems,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
  };
}
