# TravelSensei — AI Itinerary Intelligence, Feasibility & Budget Accuracy Report

**Date:** 2026-12-01  
**Project:** `D:\TravelSensei`

---

## 1. Confirmed Root Causes

1. **Unconstrained LLM Journey & Transit Logic:** The previous prompt did not enforce multi-block transit duration for journeys `> 6` hours, did not distinguish departure date, destination arrival date, destination stay duration, and return arrival date, and did not prevent Day 1 Morning sightseeing before arrival.
2. **No Deterministic Schedule Feasibility or Rental Consistency Validation:** The backend trusted raw LLM output without checking time-range overlaps, pre-arrival sightseeing, or vehicle rental pickup/return sequence (e.g., returning a scooter and subsequently parking/riding it).
3. **LLM-Only Budget Arithmetic & Missing Transport Costs:** There was no structured `expense_items` schema or deterministic server-side reconciliation for shared accommodation rooms vs. per-person transport/meals, causing missing outbound/return train fares and unreconciled group totals.
4. **Weak Preference Filtering & Delimiter-Only Injection Defense:** Additional preferences relied solely on XML delimiters without neutralizing injection patterns or extracting structured preference signals (e.g., vegetarian dining, peaceful beaches such as Ashwem/Mandrem/Morjim instead of crowded Baga/Calangute).
5. **Raw Ligature Text in Copyable Activity Controls (`ItineraryDay.tsx`):** The Mark Complete button rendered `<span className="material-symbols-outlined">check_box_outline_blank</span>`, which exposed raw `check_box_outline_blank` text when copying itinerary content.

---

## 2. Modified & Newly Created Files

- `lib/ai/feasibility.ts` *(new)* — Deterministic journey calculator (`computeJourneyContext`), schedule feasibility validator (`validateItineraryFeasibility`), deterministic budget reconciliation engine (`reconcileBudgetBreakdown`), prompt-injection sanitizer (`neutralizePromptInjection`), structured preference extractor (`extractPreferenceSignals`), and daily date reconciler (`reconcileDailyScheduleDates`).
- `lib/ai/types.ts` — Added `ExpenseLineItem`, `ReconciledBudgetSummary`, `JourneySummary`, `estimated_duration_minutes`, `travel_time_minutes`, `date`, and `trip_scope`.
- `lib/ai/groq.ts` — Updated `buildGroqPrompts` and `validateStructuredTravelPlan` with journey/transit constraints, rental pickup/return rules, structured `expense_items`, preference signals, and bounded-timeout support (`timeoutMs`).
- `app/api/ai/travel-plan/route.ts` — Integrated `computeJourneyContext`, feasibility validation with a bounded single correction attempt, deterministic `reconcileBudgetBreakdown`, and persistence of `journey_summary`, `reconciled_budget`, and `feasibility_warnings` inside `itineraries[0].schedule_data.trip_meta`.
- `components/travel-planner/TravelPlanResult.tsx` — Added Journey & Transit Timeline, Travel Feasibility & Schedule Notes, and Reconciled Group Budget Breakdown UI.
- `components/trips/TripDetails.tsx` — Displays saved `trip_meta` (journey timeline, traveler count, reconciled budget, and feasibility notes) on saved trip detail pages.
- `components/trips/ItineraryDay.tsx` — Replaced Material Symbols `check_box` / `check_box_outline_blank` with Lucide React `SquareCheck` / `Square` (`w-4 h-4`, `strokeWidth={2}`).
- `scratch/test_ai_itinerary_feasibility.mjs` *(new)* — Deterministic regression suite for journey transit/overnight dates, feasibility validation, shared vs. per-person budget arithmetic, missing prices, overspend detection, prompt-injection neutralization, and Mark Complete Lucide icons.

---

## 3. Travel Feasibility, Budget & Preference Logic

- **Journey & Transit (`computeJourneyContext`):** Estimates road/rail distance via Haversine (`× 1.25`) for known hubs/coordinates, distinguishes complete-journey vs. destination-stay-only scope, flags `> 6h` journeys, computes `return_extends_beyond_trip` (`+1` day for overnight Day `N` returns), and forbids Day 1 Morning sightseeing before arrival.
- **Deterministic Budget Reconciliation (`reconcileBudgetBreakdown`):** Computes `quantity = effectiveMultiplier * nights_or_days` and `estimated_total_inr = unit_cost_inr * quantity` strictly in TypeScript, keeps `accommodation` shared by room (`Math.ceil(totalTravelers / 2)`), never discounts children arbitrarily, flags missing outbound/return transport prices instead of displaying `₹0` or claiming `within budget`, and calculates exact remaining/overspend in INR.
- **Preference & Injection Hardening:** Neutralizes common prompt-injection phrases and XML tags before embedding in the prompt, and surfaces structured guidance for vegetarian dining, peaceful beaches (e.g., Ashwem, Mandrem, Morjim without guaranteeing crowd levels), accessibility, and family pacing.

---

## 4. Database & Security Impact

- **Database changes:** None required. All new metadata is persisted inside `itineraries[0].schedule_data.trip_meta` (`JSONB`), preserving 100% compatibility with existing saved trips and RLS policies.
- **Security:** Unauthenticated `POST /api/ai/travel-plan` continues returning `401`; rate limits, CSP, and AuthProvider remain untouched.

---

## 5. Automated Test Results

All checks ran after the final edit:

- `npm run lint`: **Passed** (`0` errors)
- `npx tsc --noEmit`: **Passed** (`0` errors)
- `npm run build`: **Passed** (`48/48` routes compiled)
- `npm audit --omit=dev`: **Passed** (`found 0 vulnerabilities`)
- `node scratch/test_stage7_auth_ui.mjs`: **Passed (`127/127`)**
- `node scratch/test_users_rls_security.mjs`: **Passed (`10/10`)**
- `node scratch/test_ai_planner_upgrade.mjs`: **Passed (`19/19`)**
- `node scratch/test_ai_itinerary_feasibility.mjs`: **Passed (`9/9`)**
- `node scratch/test_attractions_ui.mjs`: **Passed (`13/13`)**
- `node scratch/test_trip_status_regression.mjs`: **Passed (`34/34`)**
- `node scratch/test_custom_destination_security.mjs`: **Passed (`8/8`)**
- `node scratch/test_cosine_similarity.mjs` & `node scratch/test_recommendation_evaluation.mjs`: **Passed**

---

## 6. Browser & Live Groq E2E Limitations

- **Chrome DevTools Visual Verification:** Unavailable in this environment (`DevToolsActivePort` inactive).
- **Live Authenticated Groq E2E (`Scenarios A–F`):** Deterministic feasibility, journey, and budget reconciliation logic passed across all automated cases; live authenticated browser E2E against Groq and Supabase persistence requires an active signed-in browser session.

---

## 7. Deployment Requirements

No database migrations are required. Verify Scenarios A–F in the browser after signing in, then commit, push, and deploy to Vercel upon approval.
