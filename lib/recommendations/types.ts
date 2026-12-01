export type BudgetLevel = "budget" | "moderate" | "premium";
export type DestinationType =
  | "city"
  | "beach"
  | "mountain"
  | "heritage"
  | "nature"
  | "wildlife"
  | "spiritual"
  | "island"
  | "desert"
  | "countryside"
  | string;

export interface Destination {
  id: string;
  name: string;
  state_country: string | null;
  description: string | null;
  latitude: number;
  longitude: number;
  travel_styles?: string[] | null;
  budget_level?: BudgetLevel | string | null;
  destination_type?: DestinationType | null;
  ideal_duration?: number | null;
  activities?: string[] | null;
  best_season?: string[] | null;
  created_at?: string;
}

export interface RecommendationPreferences {
  travel_style?: string | null;
  travel_styles?: string[] | null;
  interests?: string[] | null;
  budget?: number | null;
  duration?: number | null;
  season?: string | null;
  adults?: number | null;
  children?: number | null;
}

export interface ScoredDestination {
  destination: {
    id: string;
    name: string;
    state_country: string | null;
    description: string | null;
    latitude: number;
    longitude: number;
    travel_styles?: string[] | null;
    budget_level?: string | null;
    destination_type?: string | null;
    ideal_duration?: number | null;
    activities?: string[] | null;
    best_season?: string[] | null;
  };
  score: number;
  rule_based_score?: number;
  ml_similarity?: number;
  ml_score?: number;
  hybrid_score?: number;
  reasons: string[];
  ml_reason?: string;
  match_details?: {
    style_score: number;
    budget_score: number;
    type_score: number;
    activity_score: number;
    duration_score: number;
    season_score: number;
    rule_based_score?: number;
    ml_score?: number;
    ml_similarity?: number;
  };
}

export interface HybridRecommendationConfig {
  ruleBasedWeight?: number;
  mlWeight?: number;
}

export interface RecommendationResult {
  success: boolean;
  recommendations: ScoredDestination[];
  meta?: {
    total: number;
    applied_preferences: {
      travel_style: string | null;
      budget: number | null;
      duration?: number | null;
      season?: string | null;
    };
    source: "saved_preferences" | "request_input" | "hybrid";
  };
}

export interface FeatureVocabulary {
  travel_styles: readonly string[];
  budget_levels: readonly string[];
  destination_types: readonly string[];
  activities: readonly string[];
  best_seasons: readonly string[];
  duration_range: { min: number; max: number };
}

export interface FeatureVector {
  vector: number[];
  dimensions: number;
  feature_names: readonly string[];
}

export interface EncodedDestinationVector extends FeatureVector {
  destination_id: string;
  destination_name: string;
}

export interface EncodedUserVector extends FeatureVector {
  applied_preferences: RecommendationPreferences;
}

export interface DestinationSimilarityResult {
  destination_id: string;
  destination_name: string;
  similarity: number;
  destination?: Destination;
}

export interface SimilarityMatchResult {
  user_vector: EncodedUserVector;
  results: DestinationSimilarityResult[];
  total: number;
}
