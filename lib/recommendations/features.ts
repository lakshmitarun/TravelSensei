import type {
  Destination,
  RecommendationPreferences,
  FeatureVocabulary,
  EncodedDestinationVector,
  EncodedUserVector,
} from "./types";

/**
 * Canonical Feature Vocabulary Definitions
 * Derived strictly from actual values used in TravelSensei.
 */
export const VOCABULARY_TRAVEL_STYLES = [
  "adventure",
  "art",
  "backpacking",
  "beach",
  "budget",
  "city",
  "culture",
  "heritage",
  "history",
  "luxury",
  "nature",
  "relaxation",
  "solo",
  "spiritual",
  "wildlife",
] as const;

export const VOCABULARY_BUDGET_LEVELS = [
  "budget",
  "moderate",
  "premium",
] as const;

export const VOCABULARY_DESTINATION_TYPES = [
  "beach",
  "city",
  "countryside",
  "desert",
  "heritage",
  "island",
  "mountain",
  "nature",
  "spiritual",
  "wildlife",
] as const;

export const VOCABULARY_ACTIVITIES = [
  "beach_relaxation",
  "boat_cruise",
  "city_tour",
  "cultural_events",
  "dining_food",
  "fort_palace_visit",
  "hiking_trekking",
  "museum_art",
  "nature_walk",
  "nightlife_shopping",
  "photography_viewpoints",
  "safari_wildlife",
  "spa_wellness",
  "spiritual_temple",
  "water_sports",
] as const;

export const VOCABULARY_BEST_SEASONS = [
  "spring",
  "summer",
  "autumn",
  "winter",
] as const;

export const DURATION_BOUNDS = {
  min: 1,
  max: 30,
} as const;

/**
 * Deterministic Feature Names list corresponding directly to vector indexes.
 */
export const FEATURE_NAMES = [
  // Travel Styles (15 features: indexes 0..14)
  ...VOCABULARY_TRAVEL_STYLES.map((s) => `style_${s}`),
  // Budget Levels (3 features: indexes 15..17)
  ...VOCABULARY_BUDGET_LEVELS.map((b) => `budget_${b}`),
  // Destination Types (10 features: indexes 18..27)
  ...VOCABULARY_DESTINATION_TYPES.map((t) => `type_${t}`),
  // Activities (15 features: indexes 28..42)
  ...VOCABULARY_ACTIVITIES.map((a) => `activity_${a}`),
  // Best Seasons (4 features: indexes 43..46)
  ...VOCABULARY_BEST_SEASONS.map((s) => `season_${s}`),
  // Ideal Duration (1 feature: index 47)
  "duration_normalized",
] as const;

export const FEATURE_DIMENSIONS = FEATURE_NAMES.length; // 48 dimensions

/**
 * Feature vocabulary metadata object
 */
export const FEATURE_VOCABULARY: FeatureVocabulary = {
  travel_styles: VOCABULARY_TRAVEL_STYLES,
  budget_levels: VOCABULARY_BUDGET_LEVELS,
  destination_types: VOCABULARY_DESTINATION_TYPES,
  activities: VOCABULARY_ACTIVITIES,
  best_seasons: VOCABULARY_BEST_SEASONS,
  duration_range: { min: DURATION_BOUNDS.min, max: DURATION_BOUNDS.max },
};

export function getFeatureVocabulary(): FeatureVocabulary {
  return FEATURE_VOCABULARY;
}

/**
 * Normalizes categorical text by lowercasing, trimming, and cleaning.
 */
export function normalizeCategorical(val?: string | null): string {
  if (!val || typeof val !== "string") return "";
  return val.trim().toLowerCase().replace(/[^a-z0-9_\s-]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Synonym and keyword mappings for robust categorical normalization
 */
const TRAVEL_STYLE_SYNONYMS: Record<string, string> = {
  cultural: "culture",
  culture: "culture",
  historic: "history",
  historical: "history",
  history: "history",
  heritage: "heritage",
  arts: "art",
  art: "art",
  adventurous: "adventure",
  adventure: "adventure",
  relax: "relaxation",
  relaxing: "relaxation",
  relaxation: "relaxation",
  nature: "nature",
  natural: "nature",
  beach: "beach",
  coastal: "beach",
  city: "city",
  urban: "city",
  solo: "solo",
  luxury: "luxury",
  luxurious: "luxury",
  backpack: "backpacking",
  backpacking: "backpacking",
  budget: "budget",
  economy: "budget",
  spiritual: "spiritual",
  pilgrimage: "spiritual",
  wildlife: "wildlife",
  safari: "wildlife",
};

const DEST_TYPE_SYNONYMS: Record<string, string> = {
  city: "city",
  urban: "city",
  metropolis: "city",
  beach: "beach",
  coastal: "beach",
  coast: "beach",
  mountain: "mountain",
  mountains: "mountain",
  hills: "mountain",
  hill_station: "mountain",
  "hill station": "mountain",
  heritage: "heritage",
  historical: "heritage",
  historic: "heritage",
  nature: "nature",
  valleys: "nature",
  wildlife: "wildlife",
  jungle: "wildlife",
  sanctuary: "wildlife",
  spiritual: "spiritual",
  pilgrimage: "spiritual",
  holy_city: "spiritual",
  "holy city": "spiritual",
  island: "island",
  islands: "island",
  archipelago: "island",
  desert: "desert",
  dunes: "desert",
  countryside: "countryside",
  rural: "countryside",
  village: "countryside",
};

const ACTIVITY_KEYWORDS: Record<(typeof VOCABULARY_ACTIVITIES)[number], string[]> = {
  beach_relaxation: ["beach", "sunbathing", "swimming", "seaside", "coastal", "sun", "sand"],
  boat_cruise: ["cruise", "houseboat", "sailing", "backwaters", "boat", "waterway", "canal", "canoe", "ferry"],
  city_tour: ["city tour", "sightseeing", "urban walk", "skytree", "crossing", "city exploration", "street walk", "skyline"],
  cultural_events: ["cultural", "festival", "dance", "ceremony", "tea ceremony", "performance", "theater", "show", "opera"],
  dining_food: ["food", "dining", "cuisine", "gourmet", "tasting", "restaurant", "culinary", "dishes"],
  fort_palace_visit: ["fort", "palace", "castle", "charminar", "hawa mahal", "golconda", "monument", "ruins", "tower", "colosseum", "citadel"],
  hiking_trekking: ["hiking", "trekking", "trek", "trail", "climbing", "mountain", "peak"],
  museum_art: ["museum", "gallery", "art", "exhibition", "sculpture", "painting", "louvre"],
  nature_walk: ["nature walk", "garden", "gardens", "park", "botanical", "scenic walk", "greenery", "plantation", "forest", "lake", "waterfall"],
  nightlife_shopping: ["nightlife", "shopping", "market", "bazaar", "mall", "club", "bar", "pub", "streets"],
  photography_viewpoints: ["viewpoint", "view", "panoramic", "photography", "scenery", "scenic", "breathtaking", "overlook", "aerial"],
  safari_wildlife: ["safari", "wildlife", "bird watching", "animals", "zoo", "sanctuary", "fauna"],
  spa_wellness: ["spa", "wellness", "massage", "ayurveda", "hot spring", "retreat", "peaceful", "quiet"],
  spiritual_temple: ["temple", "temples", "shrine", "ghat", "mosque", "church", "cathedral", "spiritual", "worship", "prayer", "pagoda"],
  water_sports: ["water sports", "rafting", "kayaking", "scuba", "diving", "surfing", "snorkeling"],
};

const STYLE_KEYWORDS: Record<(typeof VOCABULARY_TRAVEL_STYLES)[number], string[]> = {
  adventure: ["mountain", "hiking", "trekking", "outdoors", "trail", "explore", "wild", "safari", "nature", "water sports", "rafting"],
  art: ["art", "lights", "museum", "gallery", "culture", "architecture", "monument", "exhibition", "opera", "paris"],
  backpacking: ["hostel", "trail", "historic", "nature", "walkable", "temple", "temples", "market", "explore", "mountain", "budget"],
  beach: ["beach", "coastal", "island", "sea", "ocean", "sand", "water sports", "swimming", "sun", "visakhapatnam", "kerala", "goa"],
  budget: ["budget", "hostel", "inexpensive", "affordable", "backpacking"],
  city: ["city", "lights", "metropolis", "urban", "downtown", "shopping", "nightlife", "art", "streets", "paris", "hyderabad", "bengaluru"],
  culture: ["historic", "temple", "temples", "traditional", "heritage", "culture", "ancient", "museum", "history", "monument", "spiritual", "bengaluru", "kyoto", "paris", "hyderabad"],
  heritage: ["historic", "history", "heritage", "ancient", "traditional", "temple", "temples", "monument", "castle", "palace", "fort", "kyoto", "hyderabad", "paris"],
  history: ["historic", "history", "heritage", "ancient", "traditional", "temple", "temples", "monument", "castle", "palace", "fort", "kyoto", "hyderabad", "paris"],
  luxury: ["resort", "palace", "lights", "art", "exclusive", "gourmet", "fine", "city", "heritage", "fine dining", "paris"],
  nature: ["garden", "gardens", "nature", "mountain", "mountains", "scenic", "park", "forest", "lake", "river", "beach", "wildlife", "kerala", "visakhapatnam", "bengaluru"],
  relaxation: ["garden", "gardens", "peaceful", "scenic", "beach", "spa", "resort", "relax", "quiet", "retreat", "coastal", "kerala"],
  solo: ["historic", "city", "lights", "garden", "gardens", "temple", "art", "culture", "walkable", "safe", "backpacking"],
  spiritual: ["temple", "temples", "spiritual", "pilgrimage", "shrine", "ghat", "kyoto"],
  wildlife: ["safari", "wildlife", "sanctuary", "animals", "jungle"],
};

const DEST_TYPE_KEYWORDS: Record<(typeof VOCABULARY_DESTINATION_TYPES)[number], string[]> = {
  beach: ["beach", "coast", "coastal", "sand", "visakhapatnam", "goa"],
  city: ["city", "urban", "metropolis", "lights", "paris", "hyderabad", "bengaluru"],
  countryside: ["countryside", "rural", "village"],
  desert: ["desert", "dunes", "thar"],
  heritage: ["temple", "palace", "fort", "monument", "historic", "kyoto", "hyderabad"],
  island: ["island", "atoll", "archipelago"],
  mountain: ["mountain", "mountains", "hills", "trek", "peak"],
  nature: ["garden", "gardens", "backwaters", "forest", "park", "kerala"],
  spiritual: ["temple", "temples", "shrine", "spiritual", "kyoto"],
  wildlife: ["safari", "wildlife", "sanctuary"],
};

/**
 * Normalizes duration to [0, 1] range using min-max scaling.
 */
export function normalizeDuration(days?: number | null): number {
  if (typeof days !== "number" || isNaN(days) || !isFinite(days) || days <= 0) {
    return 0;
  }
  const clamped = Math.max(DURATION_BOUNDS.min, Math.min(DURATION_BOUNDS.max, days));
  return Number(((clamped - DURATION_BOUNDS.min) / (DURATION_BOUNDS.max - DURATION_BOUNDS.min)).toFixed(4));
}

/**
 * Converts a budget amount or string tier into a canonical budget level.
 */
export function resolveBudgetLevel(budget?: number | string | null): "budget" | "moderate" | "premium" | null {
  if (budget === null || budget === undefined) return null;
  if (typeof budget === "number") {
    if (isNaN(budget) || budget <= 0) return null;
    if (budget < 30000) return "budget";
    if (budget <= 70000) return "moderate";
    return "premium";
  }
  const norm = normalizeCategorical(budget);
  if (norm === "budget" || norm === "economy") return "budget";
  if (norm === "moderate" || norm === "mid" || norm === "standard") return "moderate";
  if (norm === "premium" || norm === "luxury" || norm === "high") return "premium";
  return null;
}

/**
 * Encodes a Destination object into a deterministic 48-dimensional feature vector.
 */
export function encodeDestinationVector(destination: Destination): EncodedDestinationVector {
  const vector = new Array<number>(FEATURE_DIMENSIONS).fill(0);
  const destText = normalizeCategorical(`${destination.name || ""} ${destination.state_country || ""} ${destination.description || ""}`);

  // 1. Travel Styles (Multi-hot, indexes 0..14)
  let hasStyles = false;
  if (Array.isArray(destination.travel_styles) && destination.travel_styles.length > 0) {
    const rawStyles = destination.travel_styles
      .map((s) => normalizeCategorical(s))
      .filter(Boolean);

    for (const raw of rawStyles) {
      const canonical = TRAVEL_STYLE_SYNONYMS[raw] || raw;
      const idx = VOCABULARY_TRAVEL_STYLES.indexOf(canonical as (typeof VOCABULARY_TRAVEL_STYLES)[number]);
      if (idx !== -1) {
        vector[idx] = 1;
        hasStyles = true;
      }
    }
  }
  if (!hasStyles && destText) {
    for (let i = 0; i < VOCABULARY_TRAVEL_STYLES.length; i++) {
      const style = VOCABULARY_TRAVEL_STYLES[i];
      const kws = STYLE_KEYWORDS[style] || [style];
      if (kws.some((kw) => destText.includes(kw))) {
        vector[i] = 1;
      }
    }
  }

  // 2. Budget Level (One-hot, indexes 15..17)
  const budgetTier = resolveBudgetLevel(destination.budget_level);
  if (budgetTier) {
    const bIdx = VOCABULARY_BUDGET_LEVELS.indexOf(budgetTier);
    if (bIdx !== -1) {
      vector[15 + bIdx] = 1;
    }
  } else if (destText) {
    // Default standard curated destination budget: moderate
    vector[15 + VOCABULARY_BUDGET_LEVELS.indexOf("moderate")] = 1;
  }

  // 3. Destination Type (One-hot, indexes 18..27)
  let hasType = false;
  if (destination.destination_type) {
    const rawType = normalizeCategorical(destination.destination_type);
    const canonicalType = DEST_TYPE_SYNONYMS[rawType] || rawType;
    const tIdx = VOCABULARY_DESTINATION_TYPES.indexOf(canonicalType as (typeof VOCABULARY_DESTINATION_TYPES)[number]);
    if (tIdx !== -1) {
      vector[18 + tIdx] = 1;
      hasType = true;
    }
  }
  if (!hasType && destText) {
    for (let i = 0; i < VOCABULARY_DESTINATION_TYPES.length; i++) {
      const type = VOCABULARY_DESTINATION_TYPES[i];
      const kws = DEST_TYPE_KEYWORDS[type] || [type];
      if (kws.some((kw) => destText.includes(kw))) {
        vector[18 + i] = 1;
      }
    }
  }

  // 4. Activities (Multi-hot, indexes 28..42)
  let hasActs = false;
  if (Array.isArray(destination.activities) && destination.activities.length > 0) {
    const actText = destination.activities.map((a) => normalizeCategorical(a)).join(" ");
    
    for (let i = 0; i < VOCABULARY_ACTIVITIES.length; i++) {
      const actKey = VOCABULARY_ACTIVITIES[i];
      const keywords = ACTIVITY_KEYWORDS[actKey] || [actKey];
      
      const isMatched = keywords.some((kw) => actText.includes(kw));
      if (isMatched) {
        vector[28 + i] = 1;
        hasActs = true;
      }
    }
  }
  if (!hasActs && destText) {
    for (let i = 0; i < VOCABULARY_ACTIVITIES.length; i++) {
      const actKey = VOCABULARY_ACTIVITIES[i];
      const keywords = ACTIVITY_KEYWORDS[actKey] || [actKey];
      if (keywords.some((kw) => destText.includes(kw))) {
        vector[28 + i] = 1;
      }
    }
  }

  // 5. Best Season (One-hot / Multi-hot, indexes 43..46)
  let hasSeason = false;
  if (Array.isArray(destination.best_season) && destination.best_season.length > 0) {
    const rawSeasons = destination.best_season.map((s) => normalizeCategorical(s));
    const isAllYear = rawSeasons.some((s) => s.includes("all year") || s.includes("all_year") || s.includes("year round"));

    if (isAllYear) {
      for (let sIdx = 0; sIdx < VOCABULARY_BEST_SEASONS.length; sIdx++) {
        vector[43 + sIdx] = 1;
      }
      hasSeason = true;
    } else {
      for (const season of rawSeasons) {
        let sCanonical = season;
        if (season === "fall") sCanonical = "autumn";
        const sIdx = VOCABULARY_BEST_SEASONS.indexOf(sCanonical as (typeof VOCABULARY_BEST_SEASONS)[number]);
        if (sIdx !== -1) {
          vector[43 + sIdx] = 1;
          hasSeason = true;
        }
      }
    }
  }
  if (!hasSeason && destText) {
    // Year-round default for destinations without explicit season constraints
    for (let sIdx = 0; sIdx < VOCABULARY_BEST_SEASONS.length; sIdx++) {
      vector[43 + sIdx] = 1;
    }
  }

  // 6. Ideal Duration (Normalized continuous, index 47)
  const durationDays = typeof destination.ideal_duration === "number" && destination.ideal_duration > 0
    ? destination.ideal_duration
    : destText ? 4 : 0;
  vector[47] = normalizeDuration(durationDays);

  return {
    destination_id: destination.id || "",
    destination_name: destination.name || "",
    vector,
    dimensions: FEATURE_DIMENSIONS,
    feature_names: FEATURE_NAMES,
  };
}

/**
 * Encodes User Preferences into a deterministic 48-dimensional feature vector.
 */
export function encodeUserPreferencesVector(preferences: RecommendationPreferences): EncodedUserVector {
  const vector = new Array<number>(FEATURE_DIMENSIONS).fill(0);

  // 1. Travel Style (Multi-hot from preferences, indexes 0..14)
  const combinedStyleInputs: string[] = [];
  if (preferences.travel_style) {
    combinedStyleInputs.push(...preferences.travel_style.split(/[,;/]/));
  }
  if (Array.isArray(preferences.travel_styles)) {
    combinedStyleInputs.push(...preferences.travel_styles);
  }
  const extraStyleAliases: Record<string, string[]> = {
    family: ["relaxation", "culture"],
    romantic: ["relaxation"],
    wellness: ["relaxation", "nature"],
  };
  for (const rawInput of combinedStyleInputs) {
    const raw = normalizeCategorical(rawInput);
    if (!raw) continue;
    const mapped = extraStyleAliases[raw] || [TRAVEL_STYLE_SYNONYMS[raw] || raw];
    for (const canonical of mapped) {
      const idx = VOCABULARY_TRAVEL_STYLES.indexOf(canonical as (typeof VOCABULARY_TRAVEL_STYLES)[number]);
      if (idx !== -1) {
        vector[idx] = 1;
      }
    }
  }

  // 2. Budget Level (One-hot from numeric budget or tier, indexes 15..17)
  const travelerCount =
    typeof preferences.adults === "number" || typeof preferences.children === "number"
      ? Math.max(1, (preferences.adults || 1) + (preferences.children || 0))
      : 1;
  const perTravelerBudget =
    typeof preferences.budget === "number" && preferences.budget > 0
      ? Math.round(preferences.budget / travelerCount)
      : preferences.budget;
  const budgetTier = resolveBudgetLevel(perTravelerBudget);
  if (budgetTier) {
    const bIdx = VOCABULARY_BUDGET_LEVELS.indexOf(budgetTier);
    if (bIdx !== -1) {
      vector[15 + bIdx] = 1;
    }
  }

  // 3 & 4. Destination Types (18..27) and Activities (28..42) from personalized interests
  if (Array.isArray(preferences.interests) && preferences.interests.length > 0) {
    const interestToActivity: Record<string, string[]> = {
      beaches: ["beach_relaxation"],
      mountains: ["hiking_trekking", "photography_viewpoints"],
      "local food": ["dining_food"],
      sightseeing: ["city_tour", "fort_palace_visit"],
      "historical places": ["fort_palace_visit", "museum_art"],
      temples: ["spiritual_temple"],
      wildlife: ["safari_wildlife"],
      photography: ["photography_viewpoints"],
      shopping: ["nightlife_shopping"],
      nightlife: ["nightlife_shopping"],
      museums: ["museum_art"],
      "water sports": ["water_sports", "beach_relaxation"],
      trekking: ["hiking_trekking"],
      festivals: ["cultural_events"],
      nature: ["nature_walk"],
      "local culture": ["cultural_events", "city_tour"],
    };
    const interestToType: Record<string, string> = {
      beaches: "beach",
      mountains: "mountain",
      "historical places": "heritage",
      temples: "spiritual",
      wildlife: "wildlife",
      nature: "nature",
    };

    for (const rawInterest of preferences.interests) {
      const key = rawInterest.trim().toLowerCase();
      const actKeys = interestToActivity[key] || [];
      for (const actKey of actKeys) {
        const aIdx = VOCABULARY_ACTIVITIES.indexOf(actKey as (typeof VOCABULARY_ACTIVITIES)[number]);
        if (aIdx !== -1) {
          vector[28 + aIdx] = 1;
        }
      }
      const dType = interestToType[key];
      if (dType) {
        const tIdx = VOCABULARY_DESTINATION_TYPES.indexOf(dType as (typeof VOCABULARY_DESTINATION_TYPES)[number]);
        if (tIdx !== -1) {
          vector[18 + tIdx] = 1;
        }
      }
    }
  }

  // 5. Best Season (One-hot / Multi-hot from preferences.season, indexes 43..46)
  if (preferences.season && normalizeCategorical(preferences.season) !== "auto") {
    const rawSeason = normalizeCategorical(preferences.season);
    if (rawSeason.includes("all year") || rawSeason.includes("all_year") || rawSeason.includes("any")) {
      for (let sIdx = 0; sIdx < VOCABULARY_BEST_SEASONS.length; sIdx++) {
        vector[43 + sIdx] = 1;
      }
    } else if (rawSeason === "monsoon") {
      // Compatibility mapping into the 4-season vector without altering dimensions
      vector[43 + VOCABULARY_BEST_SEASONS.indexOf("summer")] = 1;
      vector[43 + VOCABULARY_BEST_SEASONS.indexOf("autumn")] = 1;
    } else {
      let sCanonical = rawSeason;
      if (rawSeason === "fall") sCanonical = "autumn";
      const sIdx = VOCABULARY_BEST_SEASONS.indexOf(sCanonical as (typeof VOCABULARY_BEST_SEASONS)[number]);
      if (sIdx !== -1) {
        vector[43 + sIdx] = 1;
      }
    }
  }

  // 6. Ideal Duration (Normalized continuous from preferences.duration, index 47)
  vector[47] = normalizeDuration(preferences.duration);

  return {
    applied_preferences: preferences,
    vector,
    dimensions: FEATURE_DIMENSIONS,
    feature_names: FEATURE_NAMES,
  };
}
