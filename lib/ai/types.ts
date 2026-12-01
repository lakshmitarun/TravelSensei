import type { Destination, RecommendationPreferences, ScoredDestination } from "@/lib/recommendations";

export interface TravelPlanActivity {
  time: string; // e.g., "Morning (09:00–11:30)"
  activity: string;
  description: string;
  estimated_cost_inr?: string;
  estimated_duration_minutes?: number;
  travel_time_minutes?: number;
}

export interface TravelPlanDay {
  day: number;
  date?: string;
  title: string;
  activities: TravelPlanActivity[];
  estimated_day_cost_inr?: string;
}

export interface ExpenseLineItem {
  category:
    | "outbound_transport"
    | "return_transport"
    | "accommodation"
    | "food"
    | "local_transport"
    | "vehicle_rental_fuel"
    | "entry_fees"
    | "activities"
    | "miscellaneous"
    | "contingency";
  label: string;
  quantity: number;
  unit_cost_inr: number | null;
  sharing_mode: "shared" | "per_person";
  travelers_or_rooms: number;
  nights_or_days: number;
  estimated_total_inr: number | null;
  is_estimated: true;
  notes?: string;
}

export interface ReconciledBudgetSummary {
  items: ExpenseLineItem[];
  user_total_budget_inr: number;
  total_estimated_inr: number;
  remaining_or_overspend_inr: number;
  is_within_budget: boolean;
  has_missing_prices: boolean;
  missing_price_categories: string[];
  estimated_per_traveler_inr: number;
  estimated_group_per_day_inr: number;
  estimated_per_traveler_per_day_inr: number;
  disclaimer: string;
}

export interface JourneySummary {
  has_departure_city: boolean;
  departure_city: string | null;
  trip_scope: "complete_journey" | "destination_stay_only";
  departure_date: string;
  destination_arrival_date: string;
  destination_departure_date: string;
  expected_return_arrival_date: string;
  destination_stay_days: number;
  estimated_outbound_hours: number;
  estimated_return_hours: number;
  is_long_distance_transit: boolean;
  return_extends_beyond_trip: boolean;
  recommended_transport_mode: string;
  warnings: string[];
}

export interface TravelPlanDestinationInfo {
  name: string;
  state_country: string;
}

export interface TravelPlanBudgetBreakdown {
  accommodation?: string;
  food?: string;
  transportation?: string;
  activities?: string;
  miscellaneous?: string;
  total_estimated?: string;
}

export interface StructuredTravelPlan {
  destination: TravelPlanDestinationInfo;
  summary: string;
  days: TravelPlanDay[];
  budget_breakdown?: TravelPlanBudgetBreakdown;
  expense_items?: Partial<ExpenseLineItem>[];
  reconciled_budget?: ReconciledBudgetSummary;
  journey_summary?: JourneySummary;
  feasibility_warnings?: string[];
  budget_notes: string[];
  travel_tips: string[];
  seasonal_advice?: string[];
  safety_accessibility_notes?: string[];
  budget_warning?: string | null;
}

export interface TripPlanningMetadata {
  departure_city?: string | null;
  trip_scope?: "complete_journey" | "destination_stay_only";
  start_date: string;
  end_date: string;
  duration: number;
  adults: number;
  children: number;
  total_travelers: number;
  total_budget: number;
  per_traveler_budget: number;
  group_budget_per_day: number;
  per_traveler_per_day: number;
  travel_styles: string[];
  interests: string[];
  season: string;
  season_mode: "auto" | "manual";
  additional_preferences?: string | null;
  budget_breakdown?: TravelPlanBudgetBreakdown;
  reconciled_budget?: ReconciledBudgetSummary;
  journey_summary?: JourneySummary;
  feasibility_warnings?: string[];
  seasonal_advice?: string[];
  safety_accessibility_notes?: string[];
  budget_warning?: string | null;
}

export interface TravelPlanRequest {
  destination_id?: string;
  departure_city?: string;
  trip_scope?: "complete_journey" | "destination_stay_only";
  travel_date: string;
  end_date?: string;
  duration?: number;
  adults?: number;
  children?: number;
  budget?: number;
  travel_style?: string;
  travel_styles?: string[];
  interests?: string[];
  season?: string;
  season_mode?: "auto" | "manual";
  additional_preferences?: string;
}

export interface PersistedTripInfo {
  id: string;
  destination_id: string;
  travel_date: string;
  end_date?: string;
  duration?: number;
  adults?: number;
  children?: number;
  total_travelers?: number;
  departure_city?: string | null;
  budget: number;
  travel_style: string;
  travel_styles?: string[];
  interests?: string[];
  season?: string;
  season_mode?: "auto" | "manual";
  status: string;
  created_at?: string;
}

export interface TravelPlanResponse {
  success: boolean;
  trip?: PersistedTripInfo;
  recommendation: {
    score: number;
    reasons: string[];
  };
  travel_plan: StructuredTravelPlan;
  itinerary_ids?: string[];
}
