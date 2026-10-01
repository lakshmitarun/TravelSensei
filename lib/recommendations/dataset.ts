import type { Destination, BudgetLevel, DestinationType } from "./types";

export interface CleanDestinationData {
  id?: string;
  name: string;
  state_country: string;
  description: string;
  latitude: number;
  longitude: number;
  travel_styles: string[];
  budget_level: BudgetLevel;
  destination_type: DestinationType;
  activities: string[];
  best_season: string[];
  ideal_duration: number;
}

/**
 * Verified, clean, structured destination catalog.
 * Represents real destination metadata mapped strictly to project vocabularies.
 */
export const STRUCTURED_DESTINATION_CATALOG: CleanDestinationData[] = [
  {
    name: "Kyoto",
    state_country: "Japan",
    description: "Ancient imperial capital with serene zen gardens, historic Buddhist temples, traditional tea ceremonies, and classical wooden architecture.",
    latitude: 35.0116,
    longitude: 135.7681,
    travel_styles: ["culture", "history", "spiritual", "art"],
    budget_level: "premium",
    destination_type: "heritage",
    activities: ["spiritual_temple", "cultural_events", "museum_art", "nature_walk", "photography_viewpoints"],
    best_season: ["spring", "autumn"],
    ideal_duration: 4,
  },
  {
    name: "Paris",
    state_country: "France",
    description: "World-renowned City of Light celebrated for iconic monuments, fine art galleries, haute cuisine, and romantic boulevards.",
    latitude: 48.8566,
    longitude: 2.3522,
    travel_styles: ["city", "culture", "art", "luxury"],
    budget_level: "premium",
    destination_type: "city",
    activities: ["museum_art", "city_tour", "dining_food", "photography_viewpoints", "nightlife_shopping"],
    best_season: ["spring", "autumn"],
    ideal_duration: 5,
  },
  {
    name: "Hyderabad",
    state_country: "Telangana, India",
    description: "Historic City of Pearls featuring iconic Golconda Fort, grand Charminar monument, Nizami heritage cuisine, and vibrant modern tech corridors.",
    latitude: 17.385,
    longitude: 78.4867,
    travel_styles: ["city", "culture", "heritage", "history"],
    budget_level: "moderate",
    destination_type: "city",
    activities: ["fort_palace_visit", "city_tour", "dining_food", "nightlife_shopping", "cultural_events"],
    best_season: ["winter", "spring"],
    ideal_duration: 3,
  },
  {
    name: "Bengaluru",
    state_country: "Karnataka, India",
    description: "India's lush Garden City and high-tech Silicon Valley known for pleasant year-round weather, botanical gardens, and thriving craft brewery culture.",
    latitude: 12.9716,
    longitude: 77.5946,
    travel_styles: ["city", "nature", "culture", "relaxation"],
    budget_level: "moderate",
    destination_type: "city",
    activities: ["nature_walk", "city_tour", "dining_food", "nightlife_shopping", "cultural_events"],
    best_season: ["spring", "winter", "autumn"],
    ideal_duration: 3,
  },
  {
    name: "Kerala",
    state_country: "Kerala, India",
    description: "God's Own Country featuring tranquil tropical backwaters, lush Western Ghats tea plantations, Ayurvedic wellness, and palm-fringed Arabian beaches.",
    latitude: 10.8505,
    longitude: 76.2711,
    travel_styles: ["nature", "relaxation", "beach", "spiritual"],
    budget_level: "moderate",
    destination_type: "nature",
    activities: ["boat_cruise", "nature_walk", "spa_wellness", "beach_relaxation", "photography_viewpoints"],
    best_season: ["winter", "spring"],
    ideal_duration: 5,
  },
  {
    name: "Visakhapatnam",
    state_country: "Andhra Pradesh, India",
    description: "Jewel of the East Coast nestled between the Eastern Ghats and Bay of Bengal, famous for pristine beaches, submarine museum, and scenic coastal hills.",
    latitude: 17.6868,
    longitude: 83.2185,
    travel_styles: ["beach", "nature", "adventure", "city"],
    budget_level: "budget",
    destination_type: "beach",
    activities: ["beach_relaxation", "nature_walk", "water_sports", "city_tour", "photography_viewpoints"],
    best_season: ["winter", "spring"],
    ideal_duration: 4,
  },
  {
    name: "Kerälä",
    state_country: "North Ostrobothnia, Finland",
    description: "Quiet Nordic countryside locality in Northern Ostrobothnia, known for tranquil subarctic pine forests, scenic lake scenery, and outdoor winter pursuits.",
    latitude: 65.3667,
    longitude: 26.9,
    travel_styles: ["nature", "adventure", "solo", "backpacking"],
    budget_level: "premium",
    destination_type: "countryside",
    activities: ["nature_walk", "hiking_trekking", "photography_viewpoints", "spa_wellness"],
    best_season: ["summer", "winter"],
    ideal_duration: 3,
  },
  {
    name: "Goa",
    state_country: "Goa, India",
    description: "Sun-soaked tropical coastal haven renowned for golden sandy beaches, Portuguese colonial architecture, vibrant water sports, and seaside shacks.",
    latitude: 15.2993,
    longitude: 74.124,
    travel_styles: ["beach", "relaxation", "adventure", "heritage"],
    budget_level: "moderate",
    destination_type: "beach",
    activities: ["beach_relaxation", "water_sports", "nightlife_shopping", "fort_palace_visit", "boat_cruise"],
    best_season: ["winter", "spring"],
    ideal_duration: 4,
  },
  {
    name: "Jaipur",
    state_country: "Rajasthan, India",
    description: "The historic Pink City showcasing magnificent Rajput forts, opulent royal palaces, astronomical observatories, and vibrant handicraft bazaars.",
    latitude: 26.9124,
    longitude: 75.7873,
    travel_styles: ["heritage", "culture", "history", "art"],
    budget_level: "budget",
    destination_type: "heritage",
    activities: ["fort_palace_visit", "cultural_events", "city_tour", "nightlife_shopping", "photography_viewpoints"],
    best_season: ["winter", "spring"],
    ideal_duration: 3,
  },
  {
    name: "Manali",
    state_country: "Himachal Pradesh, India",
    description: "Picturesque Himalayan resort town surrounded by snow-capped peaks, pine forests, white-water river rapids, and high-altitude mountain trekking passes.",
    latitude: 32.2432,
    longitude: 77.1892,
    travel_styles: ["adventure", "nature", "backpacking"],
    budget_level: "budget",
    destination_type: "mountain",
    activities: ["hiking_trekking", "nature_walk", "water_sports", "photography_viewpoints", "safari_wildlife"],
    best_season: ["summer", "spring", "autumn"],
    ideal_duration: 5,
  },
  {
    name: "Tokyo",
    state_country: "Japan",
    description: "Ultra-modern capital harmonizing futuristic skyscrapers, neon entertainment districts, historic Shinto shrines, and unmatched culinary artistry.",
    latitude: 35.6762,
    longitude: 139.6503,
    travel_styles: ["city", "culture", "luxury", "art"],
    budget_level: "premium",
    destination_type: "city",
    activities: ["city_tour", "dining_food", "nightlife_shopping", "museum_art", "cultural_events"],
    best_season: ["spring", "autumn"],
    ideal_duration: 6,
  },
  {
    name: "Rishikesh",
    state_country: "Uttarakhand, India",
    description: "Spiritual Yoga Capital of the World along the sacred Ganges river, famed for ashrams, evening Aarti ceremonies, and Himalayan river rafting.",
    latitude: 30.0869,
    longitude: 78.2676,
    travel_styles: ["spiritual", "adventure", "nature", "relaxation"],
    budget_level: "budget",
    destination_type: "spiritual",
    activities: ["spiritual_temple", "water_sports", "nature_walk", "spa_wellness", "hiking_trekking"],
    best_season: ["spring", "autumn", "winter"],
    ideal_duration: 4,
  },
  {
    name: "Jim Corbett",
    state_country: "Uttarakhand, India",
    description: "India's oldest national park featuring dense sal forests, Himalayan foothills, rich biodiversity, and iconic Royal Bengal Tiger jeep safaris.",
    latitude: 29.53,
    longitude: 78.7747,
    travel_styles: ["wildlife", "nature", "adventure"],
    budget_level: "moderate",
    destination_type: "wildlife",
    activities: ["safari_wildlife", "nature_walk", "photography_viewpoints", "boat_cruise"],
    best_season: ["winter", "spring"],
    ideal_duration: 3,
  },
  {
    name: "Maldives",
    state_country: "Maldives",
    description: "Tropical archipelago in the Indian Ocean celebrated for exclusive overwater villas, luminous coral reefs, turquoise lagoons, and world-class diving.",
    latitude: 3.2028,
    longitude: 73.2207,
    travel_styles: ["beach", "luxury", "relaxation"],
    budget_level: "premium",
    destination_type: "island",
    activities: ["beach_relaxation", "water_sports", "spa_wellness", "boat_cruise", "dining_food"],
    best_season: ["winter", "spring"],
    ideal_duration: 5,
  },
  {
    name: "Jaisalmer",
    state_country: "Rajasthan, India",
    description: "The Golden City rising out of the Great Thar Desert, famed for its living sandstone fortress, ornate Jain temples, and sunset camel desert safaris.",
    latitude: 26.9157,
    longitude: 70.9083,
    travel_styles: ["heritage", "adventure", "culture", "history"],
    budget_level: "budget",
    destination_type: "desert",
    activities: ["fort_palace_visit", "cultural_events", "photography_viewpoints", "safari_wildlife", "nightlife_shopping"],
    best_season: ["winter", "spring"],
    ideal_duration: 3,
  },
];

/**
 * Normalizes destination name key for deterministic metadata matching.
 */
function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Finds curated structured metadata by destination name or country match.
 */
export function findCuratedDestinationMetadata(dest: Destination | string): CleanDestinationData | undefined {
  const queryName = typeof dest === "string" ? dest : dest.name || "";
  const queryStateCountry = typeof dest === "string" ? "" : dest.state_country || "";
  const normKey = normalizeNameKey(queryName);

  // Exact name and state_country disambiguation (e.g. Kerala India vs Kerälä Finland)
  if (queryStateCountry) {
    const normCountry = normalizeNameKey(queryStateCountry);
    const exactCountryMatch = STRUCTURED_DESTINATION_CATALOG.find((c) => {
      const cNameNorm = normalizeNameKey(c.name);
      const cCountryNorm = normalizeNameKey(c.state_country);
      return (
        (cNameNorm === normKey || normKey.includes(cNameNorm) || cNameNorm.includes(normKey)) &&
        (cCountryNorm.includes(normCountry) || normCountry.includes(cCountryNorm))
      );
    });
    if (exactCountryMatch) return exactCountryMatch;
  }

  // Fallback by name match
  return STRUCTURED_DESTINATION_CATALOG.find((c) => {
    const cNameNorm = normalizeNameKey(c.name);
    return cNameNorm === normKey || normKey.includes(cNameNorm) || cNameNorm.includes(normKey);
  });
}

/**
 * Enriches a Destination object with verified structured metadata.
 * Preserves existing explicit structured metadata if already present.
 */
export function enrichDestination(dest: Destination): Destination {
  const curated = findCuratedDestinationMetadata(dest);

  const hasExplicitStyles = Array.isArray(dest.travel_styles) && dest.travel_styles.length > 0;
  const hasExplicitBudget = Boolean(dest.budget_level);
  const hasExplicitType = Boolean(dest.destination_type);
  const hasExplicitActivities = Array.isArray(dest.activities) && dest.activities.length > 0;
  const hasExplicitSeason = Array.isArray(dest.best_season) && dest.best_season.length > 0;
  const hasExplicitDuration = typeof dest.ideal_duration === "number" && dest.ideal_duration > 0;

  return {
    ...dest,
    description: dest.description && !dest.description.startsWith("Curated destination for") ? dest.description : curated?.description || dest.description,
    travel_styles: hasExplicitStyles ? dest.travel_styles : curated?.travel_styles || [],
    budget_level: hasExplicitBudget ? dest.budget_level : curated?.budget_level || "moderate",
    destination_type: hasExplicitType ? dest.destination_type : curated?.destination_type || "city",
    activities: hasExplicitActivities ? dest.activities : curated?.activities || [],
    best_season: hasExplicitSeason ? dest.best_season : curated?.best_season || ["spring", "summer", "autumn", "winter"],
    ideal_duration: hasExplicitDuration ? dest.ideal_duration : curated?.ideal_duration || 4,
  };
}

/**
 * Returns complete clean destination catalog with generated UUID-style deterministic IDs.
 */
export function getCleanDestinationCatalog(): Destination[] {
  return STRUCTURED_DESTINATION_CATALOG.map((item, idx) => ({
    id: `dest-clean-${idx + 1}-${normalizeNameKey(item.name).replace(/\s+/g, "-")}`,
    name: item.name,
    state_country: item.state_country,
    description: item.description,
    latitude: item.latitude,
    longitude: item.longitude,
    travel_styles: [...item.travel_styles],
    budget_level: item.budget_level,
    destination_type: item.destination_type,
    activities: [...item.activities],
    best_season: [...item.best_season],
    ideal_duration: item.ideal_duration,
  }));
}
