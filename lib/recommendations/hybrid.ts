import type {
  Destination,
  RecommendationPreferences,
  ScoredDestination,
  EncodedUserVector,
  HybridRecommendationConfig,
} from "./types";

/**
 * Documented Hybrid Weighting Constants
 *
 * Rule-Based Weight: 60% (0.60)
 * ML Cosine Similarity Weight: 40% (0.40)
 * Sum: 100% (1.00)
 *
 * Rationale:
 * - The rule-based scorer handles domain-specific heuristic filters (budget tiers, duration tolerance, seasonality).
 * - The ML cosine similarity computes global high-dimensional geometric alignment across all 48 feature dimensions.
 * - 60/40 provides an optimal, robust balance preserving heuristic confidence while leveraging ML vector alignment.
 */
export const DEFAULT_RULE_BASED_WEIGHT = 0.6;
export const DEFAULT_ML_WEIGHT = 0.4;

/**
 * Converts raw cosine similarity [0.0, 1.0] to a 0–100 scaled ML score.
 */
export function convertSimilarityToMlScore(similarity: number): number {
  if (
    typeof similarity !== "number" ||
    isNaN(similarity) ||
    !isFinite(similarity) ||
    similarity <= 0
  ) {
    return 0;
  }
  const scaled = Math.min(100, Math.max(0, similarity * 100));
  return Number(scaled.toFixed(2));
}

/**
 * Computes hybrid recommendation score combining rule-based score and ML similarity.
 * Formula: hybridScore = round(ruleBasedScore * ruleWeight + mlScore * mlWeight)
 */
export function computeHybridScore(
  ruleBasedScore: number,
  mlSimilarity: number,
  ruleWeight: number = DEFAULT_RULE_BASED_WEIGHT,
  mlWeight: number = DEFAULT_ML_WEIGHT
): {
  hybridScore: number;
  mlScore: number;
  mlSimilarity: number;
  ruleBasedScore: number;
} {
  const safeRuleScore =
    typeof ruleBasedScore === "number" && isFinite(ruleBasedScore)
      ? Math.min(100, Math.max(0, ruleBasedScore))
      : 0;
  const safeMlSimilarity =
    typeof mlSimilarity === "number" && isFinite(mlSimilarity)
      ? Math.min(1, Math.max(0, mlSimilarity))
      : 0;

  // Normalize weights if custom weights provided
  const totalWeight = ruleWeight + mlWeight;
  const normRuleWeight =
    totalWeight > 0 ? ruleWeight / totalWeight : DEFAULT_RULE_BASED_WEIGHT;
  const normMlWeight =
    totalWeight > 0 ? mlWeight / totalWeight : DEFAULT_ML_WEIGHT;

  const mlScore = convertSimilarityToMlScore(safeMlSimilarity);
  const rawHybrid = safeRuleScore * normRuleWeight + mlScore * normMlWeight;
  const hybridScore = Math.min(100, Math.max(0, Math.round(rawHybrid)));

  return {
    hybridScore,
    mlScore,
    mlSimilarity: safeMlSimilarity,
    ruleBasedScore: safeRuleScore,
  };
}

/**
 * Computes cosine similarity between two numerical vectors.
 */
export function calculateCosineSimilarity(
  vectorA: readonly number[] | number[],
  vectorB: readonly number[] | number[]
): number {
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length === 0 ||
    vectorB.length === 0 ||
    vectorA.length !== vectorB.length
  ) {
    return 0;
  }

  let dotProduct = 0;
  let normASq = 0;
  let normBSq = 0;

  for (let i = 0; i < vectorA.length; i++) {
    const a = vectorA[i];
    const b = vectorB[i];

    if (
      typeof a !== "number" ||
      typeof b !== "number" ||
      isNaN(a) ||
      isNaN(b) ||
      !isFinite(a) ||
      !isFinite(b)
    ) {
      continue;
    }

    dotProduct += a * b;
    normASq += a * a;
    normBSq += b * b;
  }

  if (normASq <= 0 || normBSq <= 0) {
    return 0;
  }

  const normA = Math.sqrt(normASq);
  const normB = Math.sqrt(normBSq);
  const denominator = normA * normB;

  if (denominator <= 0 || isNaN(denominator) || !isFinite(denominator)) {
    return 0;
  }

  const rawSim = dotProduct / denominator;
  if (isNaN(rawSim) || !isFinite(rawSim)) {
    return 0;
  }

  const clamped = Math.max(-1, Math.min(1, rawSim));
  return Number(clamped.toFixed(6));
}

/**
 * Generates an ML explanation string based on the calculated cosine similarity.
 */
export function getMlReason(similarity: number): string | undefined {
  if (similarity >= 0.75) {
    return `Strong multi-attribute profile match (${(similarity * 100).toFixed(0)}% ML similarity)`;
  }
  if (similarity >= 0.45) {
    return `Moderate multi-attribute profile match (${(similarity * 100).toFixed(0)}% ML similarity)`;
  }
  if (similarity > 0.1) {
    return `Partial multi-attribute profile match (${(similarity * 100).toFixed(0)}% ML similarity)`;
  }
  return undefined;
}

// -------------------------------------------------------------
// Internal Fallback Heuristic Scorer for Self-Contained Execution
// -------------------------------------------------------------
function normalizeText(text: string | null | undefined): string {
  if (!text) return "";
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function getBudgetTier(amount: number): "budget" | "moderate" | "premium" {
  if (amount < 30000) return "budget";
  if (amount <= 70000) return "moderate";
  return "premium";
}

const STYLE_KEYWORDS: Record<string, string[]> = {
  culture: ["historic", "temple", "temples", "traditional", "heritage", "culture", "ancient", "museum", "history", "monument", "spiritual"],
  history: ["historic", "history", "heritage", "ancient", "traditional", "temple", "temples", "monument", "castle", "palace", "fort"],
  art: ["art", "lights", "museum", "gallery", "culture", "architecture", "monument", "exhibition", "opera"],
  nature: ["garden", "gardens", "nature", "mountain", "mountains", "scenic", "park", "forest", "lake", "river", "beach", "wildlife"],
  adventure: ["mountain", "hiking", "trekking", "outdoors", "trail", "explore", "wild", "safari", "nature", "water sports", "rafting"],
  relaxation: ["garden", "gardens", "peaceful", "scenic", "beach", "spa", "resort", "relax", "quiet", "retreat", "coastal"],
  beach: ["beach", "coastal", "island", "sea", "ocean", "sand", "water sports", "swimming", "sun"],
  city: ["city", "lights", "metropolis", "urban", "downtown", "shopping", "nightlife", "art", "streets"],
  solo: ["historic", "city", "lights", "garden", "gardens", "temple", "art", "culture", "walkable", "safe", "backpacking"],
  luxury: ["resort", "palace", "lights", "art", "exclusive", "gourmet", "fine", "city", "heritage", "fine dining"],
  backpacking: ["hostel", "trail", "historic", "nature", "walkable", "temple", "temples", "market", "explore", "mountain", "budget"],
};

const STYLE_TO_DEST_TYPES: Record<string, string[]> = {
  culture: ["heritage", "spiritual", "city"],
  history: ["heritage", "spiritual", "city"],
  art: ["city", "heritage"],
  nature: ["nature", "mountain", "wildlife", "beach"],
  adventure: ["mountain", "nature", "wildlife", "beach"],
  relaxation: ["beach", "island", "countryside", "nature"],
  beach: ["beach", "island"],
  city: ["city", "heritage"],
  luxury: ["city", "heritage", "beach"],
  backpacking: ["mountain", "heritage", "nature", "beach"],
};

function defaultScoreDestination(
  destination: Destination,
  preferences: RecommendationPreferences
): ScoredDestination {
  const reasons: string[] = [];
  let styleScore = 0;
  let budgetScore = 0;
  let typeScore = 0;
  let activityScore = 0;
  let durationScore = 0;
  let seasonScore = 0;

  const destText = `${normalizeText(destination.name)} ${normalizeText(destination.state_country)} ${normalizeText(destination.description)}`;
  const requestedStyle = preferences.travel_style ? normalizeText(preferences.travel_style).trim() : null;

  // 1. Travel Style Evaluation
  if (requestedStyle) {
    const destStyles = (destination.travel_styles || []).map((s) => normalizeText(s).trim());

    if (destStyles.includes(requestedStyle)) {
      styleScore = 30;
      reasons.push(`Direct match for your preferred '${preferences.travel_style}' travel style`);
    } else {
      const directKeywords = STYLE_KEYWORDS[requestedStyle] || [requestedStyle];
      const matchedKeywordsSet = new Set<string>();

      for (const kw of directKeywords) {
        const isPluralDuplicate = kw.endsWith("s") && matchedKeywordsSet.has(kw.slice(0, -1));
        if (!isPluralDuplicate) {
          if (destStyles.some((s) => s.includes(kw)) || destText.includes(kw)) {
            matchedKeywordsSet.add(kw);
          }
        }
      }

      const matchedKeywords = Array.from(matchedKeywordsSet);
      if (matchedKeywords.length >= 2) {
        styleScore = 24;
        reasons.push(
          `Strong alignment with '${preferences.travel_style}' style (highlights: ${matchedKeywords.slice(0, 2).join(", ")})`
        );
      } else if (matchedKeywords.length === 1) {
        styleScore = 18;
        reasons.push(`Relevant match for '${preferences.travel_style}' style (highlight: ${matchedKeywords[0]})`);
      } else {
        styleScore = 8;
        reasons.push(`Exploratory destination based on global popularity`);
      }
    }
  } else {
    styleScore = 12;
    reasons.push("General style baseline (no specific travel style selected)");
  }

  // 2. Budget Compatibility Evaluation
  const budget = preferences.budget;
  const destBudgetLevel = destination.budget_level ? normalizeText(destination.budget_level).trim() : null;

  if (typeof budget === "number" && budget > 0) {
    const userTier = getBudgetTier(budget);

    if (destBudgetLevel) {
      if (destBudgetLevel === userTier) {
        budgetScore = 25;
        reasons.push(`Budget tier '${destination.budget_level}' perfectly aligns with your planned budget of ${budget}`);
      } else if (
        (userTier === "moderate" && (destBudgetLevel === "budget" || destBudgetLevel === "premium")) ||
        (userTier === "premium" && destBudgetLevel === "moderate") ||
        (userTier === "budget" && destBudgetLevel === "moderate")
      ) {
        budgetScore = 18;
        reasons.push(`Budget tier '${destination.budget_level}' is accessible within your ${budget} budget range`);
      } else {
        budgetScore = 10;
        reasons.push(`Budget tier '${destination.budget_level}' differs from your planned allocation`);
      }
    } else {
      if (budget >= 70000) {
        budgetScore = 22;
        reasons.push(`Budget of ${budget} fits premium accommodations and activities`);
      } else if (budget >= 30000) {
        budgetScore = 18;
        reasons.push(`Budget of ${budget} is well-suited for moderate travel`);
      } else {
        budgetScore = 14;
        reasons.push(`Budget of ${budget} is accessible with budget planning`);
      }
    }
  } else {
    budgetScore = 12;
    reasons.push("Standard budget allocation (no specific budget constraint provided)");
  }

  // 3. Destination Type Alignment
  const destType = destination.destination_type ? normalizeText(destination.destination_type).trim() : null;
  if (destType && requestedStyle) {
    const compatibleTypes = STYLE_TO_DEST_TYPES[requestedStyle] || [];
    if (compatibleTypes.includes(destType)) {
      typeScore = 15;
      reasons.push(`Destination type '${destination.destination_type}' ideally complements your ${preferences.travel_style} interest`);
    } else {
      typeScore = 8;
    }
  } else if (destType) {
    typeScore = 10;
  } else {
    typeScore = 6;
  }

  // 4. Activities Match
  const destActivities = destination.activities || [];
  if (destActivities.length > 0 && requestedStyle) {
    const keywords = STYLE_KEYWORDS[requestedStyle] || [requestedStyle];
    const matchedActs = destActivities.filter((act) => {
      const normAct = normalizeText(act);
      return keywords.some((kw) => normAct.includes(kw));
    });

    if (matchedActs.length >= 2) {
      activityScore = 15;
      reasons.push(`Featured activities match your style: ${matchedActs.slice(0, 2).join(", ")}`);
    } else if (matchedActs.length === 1) {
      activityScore = 11;
      reasons.push(`Includes relevant activity: ${matchedActs[0]}`);
    } else {
      activityScore = 6;
    }
  } else if (destActivities.length > 0) {
    activityScore = 8;
  } else {
    activityScore = 5;
  }

  // 5. Ideal Duration Compatibility
  const requestedDuration = preferences.duration;
  const idealDuration = destination.ideal_duration;
  if (typeof requestedDuration === "number" && requestedDuration > 0 && typeof idealDuration === "number" && idealDuration > 0) {
    const diff = Math.abs(requestedDuration - idealDuration);
    if (diff === 0) {
      durationScore = 10;
      reasons.push(`Ideal duration of ${idealDuration} days perfectly matches your ${requestedDuration}-day itinerary`);
    } else if (diff <= 1) {
      durationScore = 8;
      reasons.push(`Ideal duration of ${idealDuration} days fits your ${requestedDuration}-day trip plan well`);
    } else if (diff <= 2) {
      durationScore = 5;
      reasons.push(`Recommended duration is ${idealDuration} days for a ${requestedDuration}-day visit`);
    } else {
      durationScore = 2;
    }
  }

  // 6. Best Season Match
  const requestedSeason = preferences.season ? normalizeText(preferences.season).trim() : null;
  const destSeasons = (destination.best_season || []).map((s) => normalizeText(s).trim());
  if (requestedSeason && destSeasons.length > 0) {
    if (destSeasons.includes(requestedSeason) || destSeasons.includes("all year") || destSeasons.includes("all_year")) {
      seasonScore = 5;
      reasons.push(`Optimal travel season: ${preferences.season} is among the best times to visit`);
    } else {
      seasonScore = 1;
      reasons.push(`Off-peak travel period during ${preferences.season}`);
    }
  }

  const totalScore = Math.min(
    100,
    Math.max(0, Math.round(styleScore + budgetScore + typeScore + activityScore + durationScore + seasonScore))
  );

  return {
    destination: {
      id: destination.id,
      name: destination.name,
      state_country: destination.state_country,
      description: destination.description,
      latitude: Number(destination.latitude),
      longitude: Number(destination.longitude),
      travel_styles: destination.travel_styles || [],
      budget_level: destination.budget_level || null,
      destination_type: destination.destination_type || null,
      ideal_duration: destination.ideal_duration || null,
      activities: destination.activities || [],
      best_season: destination.best_season || [],
    },
    score: totalScore,
    reasons,
    match_details: {
      style_score: styleScore,
      budget_score: budgetScore,
      type_score: typeScore,
      activity_score: activityScore,
      duration_score: durationScore,
      season_score: seasonScore,
    },
  };
}

// -------------------------------------------------------------
// Internal Feature Encoders for 48-Dimensional ML Vectors
// -------------------------------------------------------------
const VOCABULARY_TRAVEL_STYLES = [
  "adventure", "art", "backpacking", "beach", "budget", "city",
  "culture", "heritage", "history", "luxury", "nature", "relaxation",
  "solo", "spiritual", "wildlife",
] as const;

const VOCABULARY_BUDGET_LEVELS = ["budget", "moderate", "premium"] as const;

const VOCABULARY_DESTINATION_TYPES = [
  "beach", "city", "countryside", "desert", "heritage",
  "island", "mountain", "nature", "spiritual", "wildlife",
] as const;

const VOCABULARY_ACTIVITIES = [
  "beach_relaxation", "boat_cruise", "city_tour", "cultural_events",
  "dining_food", "fort_palace_visit", "hiking_trekking", "museum_art",
  "nature_walk", "nightlife_shopping", "photography_viewpoints",
  "safari_wildlife", "spa_wellness", "spiritual_temple", "water_sports",
] as const;

const VOCABULARY_BEST_SEASONS = ["spring", "summer", "autumn", "winter"] as const;

const TRAVEL_STYLE_SYNONYMS: Record<string, string> = {
  cultural: "culture", culture: "culture", historic: "history", historical: "history",
  history: "history", heritage: "heritage", arts: "art", art: "art",
  adventurous: "adventure", adventure: "adventure", relax: "relaxation",
  relaxing: "relaxation", relaxation: "relaxation", nature: "nature",
  natural: "nature", beach: "beach", coastal: "beach", city: "city",
  urban: "city", solo: "solo", luxury: "luxury", luxurious: "luxury",
  backpack: "backpacking", backpacking: "backpacking", budget: "budget",
  economy: "budget", spiritual: "spiritual", pilgrimage: "spiritual",
  wildlife: "wildlife", safari: "wildlife",
};

const DEST_TYPE_SYNONYMS: Record<string, string> = {
  city: "city", urban: "city", metropolis: "city", beach: "beach",
  coastal: "beach", coast: "beach", mountain: "mountain", mountains: "mountain",
  hills: "mountain", hill_station: "mountain", "hill station": "mountain",
  heritage: "heritage", historical: "heritage", historic: "heritage",
  nature: "nature", valleys: "nature", wildlife: "wildlife", jungle: "wildlife",
  sanctuary: "wildlife", spiritual: "spiritual", pilgrimage: "spiritual",
  holy_city: "spiritual", "holy city": "spiritual", island: "island",
  islands: "island", archipelago: "island", desert: "desert", dunes: "desert",
  countryside: "countryside", rural: "countryside", village: "countryside",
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

function normalizeCategorical(val?: string | null): string {
  if (!val || typeof val !== "string") return "";
  return val.trim().toLowerCase().replace(/[^a-z0-9_\s-]/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeDuration(days?: number | null): number {
  if (typeof days !== "number" || isNaN(days) || !isFinite(days) || days <= 0) {
    return 0;
  }
  const clamped = Math.max(1, Math.min(30, days));
  return Number(((clamped - 1) / 29).toFixed(4));
}

function resolveBudgetLevel(budget?: number | string | null): "budget" | "moderate" | "premium" | null {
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

const STYLE_KEYWORDS_DEST: Record<(typeof VOCABULARY_TRAVEL_STYLES)[number], string[]> = {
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

function defaultEncodeUserVector(preferences: RecommendationPreferences): number[] {
  const vector = new Array<number>(48).fill(0);

  if (preferences.travel_style) {
    const rawStyles = preferences.travel_style.split(/[,;/]/).map(normalizeCategorical).filter(Boolean);
    for (const raw of rawStyles) {
      const canonical = TRAVEL_STYLE_SYNONYMS[raw] || raw;
      const idx = VOCABULARY_TRAVEL_STYLES.indexOf(canonical as (typeof VOCABULARY_TRAVEL_STYLES)[number]);
      if (idx !== -1) vector[idx] = 1;
    }
  }

  const budgetTier = resolveBudgetLevel(preferences.budget);
  if (budgetTier) {
    const bIdx = VOCABULARY_BUDGET_LEVELS.indexOf(budgetTier);
    if (bIdx !== -1) vector[15 + bIdx] = 1;
  }

  if (preferences.season) {
    const rawSeason = normalizeCategorical(preferences.season);
    if (rawSeason.includes("all year") || rawSeason.includes("all_year") || rawSeason.includes("any")) {
      for (let sIdx = 0; sIdx < 4; sIdx++) vector[43 + sIdx] = 1;
    } else {
      let sCanonical = rawSeason;
      if (rawSeason === "fall") sCanonical = "autumn";
      const sIdx = VOCABULARY_BEST_SEASONS.indexOf(sCanonical as (typeof VOCABULARY_BEST_SEASONS)[number]);
      if (sIdx !== -1) vector[43 + sIdx] = 1;
    }
  }

  vector[47] = normalizeDuration(preferences.duration);
  return vector;
}

function defaultEncodeDestinationVector(destination: Destination): number[] {
  const vector = new Array<number>(48).fill(0);
  const destText = normalizeCategorical(`${destination.name || ""} ${destination.state_country || ""} ${destination.description || ""}`);

  // 1. Travel Styles (Multi-hot, indexes 0..14)
  let hasStyles = false;
  if (Array.isArray(destination.travel_styles) && destination.travel_styles.length > 0) {
    const rawStyles = destination.travel_styles.map(normalizeCategorical).filter(Boolean);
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
      const kws = STYLE_KEYWORDS_DEST[style] || [style];
      if (kws.some((kw) => destText.includes(kw))) {
        vector[i] = 1;
      }
    }
  }

  // 2. Budget Level (One-hot, indexes 15..17)
  const budgetTier = resolveBudgetLevel(destination.budget_level);
  if (budgetTier) {
    const bIdx = VOCABULARY_BUDGET_LEVELS.indexOf(budgetTier);
    if (bIdx !== -1) vector[15 + bIdx] = 1;
  } else if (destText) {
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
    const actText = destination.activities.map(normalizeCategorical).join(" ");
    for (let i = 0; i < VOCABULARY_ACTIVITIES.length; i++) {
      const actKey = VOCABULARY_ACTIVITIES[i];
      const keywords = ACTIVITY_KEYWORDS[actKey] || [actKey];
      if (keywords.some((kw) => actText.includes(kw))) {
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
    const rawSeasons = destination.best_season.map(normalizeCategorical);
    const isAllYear = rawSeasons.some((s) => s.includes("all year") || s.includes("all_year") || s.includes("year round"));

    if (isAllYear) {
      for (let sIdx = 0; sIdx < 4; sIdx++) vector[43 + sIdx] = 1;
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
    for (let sIdx = 0; sIdx < 4; sIdx++) vector[43 + sIdx] = 1;
  }

  // 6. Ideal Duration (Normalized continuous, index 47)
  const durationDays = typeof destination.ideal_duration === "number" && destination.ideal_duration > 0
    ? destination.ideal_duration
    : destText ? 4 : 0;
  vector[47] = normalizeDuration(durationDays);

  return vector;
}

/**
 * Scores a single destination using the hybrid rule-based + ML pipeline.
 * Safely falls back to pure deterministic score if ML vector computation fails.
 */
export function scoreDestinationHybrid(
  destination: Destination,
  preferences: RecommendationPreferences,
  userVector?: EncodedUserVector | number[],
  config?: HybridRecommendationConfig,
  customScorer?: (dest: Destination, prefs: RecommendationPreferences) => ScoredDestination,
  customVectorSimilarity?: (uVec: number[], dVec: number[]) => number
): ScoredDestination {
  const scorerFn = customScorer || defaultScoreDestination;
  const baseline = scorerFn(destination, preferences);

  const ruleWeight = config?.ruleBasedWeight ?? DEFAULT_RULE_BASED_WEIGHT;
  const mlWeight = config?.mlWeight ?? DEFAULT_ML_WEIGHT;

  let mlSimilarity: number | null = null;
  try {
    const uVec =
      Array.isArray(userVector)
        ? userVector
        : userVector?.vector
        ? userVector.vector
        : defaultEncodeUserVector(preferences);
    const dVec = defaultEncodeDestinationVector(destination);
    const simFn = customVectorSimilarity || calculateCosineSimilarity;
    mlSimilarity = simFn(uVec, dVec);
  } catch (err) {
    console.warn("ML feature encoding fallback for destination:", destination.id, err);
    mlSimilarity = null;
  }

  // If ML calculation fails completely, fall back directly to baseline rule-based score
  if (mlSimilarity === null) {
    return {
      destination: baseline.destination,
      score: baseline.score,
      rule_based_score: baseline.score,
      ml_similarity: 0,
      ml_score: 0,
      hybrid_score: baseline.score,
      reasons: baseline.reasons,
      match_details: {
        ...baseline.match_details,
        style_score: baseline.match_details?.style_score ?? 0,
        budget_score: baseline.match_details?.budget_score ?? 0,
        type_score: baseline.match_details?.type_score ?? 0,
        activity_score: baseline.match_details?.activity_score ?? 0,
        duration_score: baseline.match_details?.duration_score ?? 0,
        season_score: baseline.match_details?.season_score ?? 0,
        rule_based_score: baseline.score,
        ml_score: 0,
        ml_similarity: 0,
      },
    };
  }

  const { hybridScore, mlScore } = computeHybridScore(
    baseline.score,
    mlSimilarity,
    ruleWeight,
    mlWeight
  );

  const mlReason = getMlReason(mlSimilarity);

  return {
    destination: baseline.destination,
    score: hybridScore,
    rule_based_score: baseline.score,
    ml_similarity: mlSimilarity,
    ml_score: mlScore,
    hybrid_score: hybridScore,
    reasons: baseline.reasons,
    ml_reason: mlReason,
    match_details: {
      ...baseline.match_details,
      style_score: baseline.match_details?.style_score ?? 0,
      budget_score: baseline.match_details?.budget_score ?? 0,
      type_score: baseline.match_details?.type_score ?? 0,
      activity_score: baseline.match_details?.activity_score ?? 0,
      duration_score: baseline.match_details?.duration_score ?? 0,
      season_score: baseline.match_details?.season_score ?? 0,
      rule_based_score: baseline.score,
      ml_score: mlScore,
      ml_similarity: mlSimilarity,
    },
  };
}

/**
 * Generates hybrid recommendations combining deterministic scoring and ML vector matching.
 * Destinations are sorted descending by hybrid score, with deterministic tie-breaking.
 */
export function generateHybridRecommendations(
  destinations: Destination[],
  preferences: RecommendationPreferences,
  config?: HybridRecommendationConfig,
  customScorer?: (dest: Destination, prefs: RecommendationPreferences) => ScoredDestination,
  customVectorSimilarity?: (uVec: number[], dVec: number[]) => number
): ScoredDestination[] {
  if (!destinations || destinations.length === 0) {
    return [];
  }

  let userVector: number[] | undefined;
  try {
    userVector = defaultEncodeUserVector(preferences);
  } catch (err) {
    console.warn("User preference vector encoding fallback:", err);
    userVector = undefined;
  }

  const scored = destinations.map((dest) =>
    scoreDestinationHybrid(
      dest,
      preferences,
      userVector,
      config,
      customScorer,
      customVectorSimilarity
    )
  );

  return scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.destination.name.localeCompare(b.destination.name);
  });
}
