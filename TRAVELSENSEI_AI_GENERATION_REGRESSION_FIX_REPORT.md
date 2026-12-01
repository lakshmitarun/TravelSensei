# TravelSensei — AI Generation Regression Fix Report

**Date:** 2026-12-01  
**Project:** `D:\TravelSensei`

---

## 1. Confirmed Root Causes

Live reproduction against `GROQ_MODEL=openai/gpt-oss-120b` (configured in `.env.local`) confirmed four interacting causes behind the `"AI travel planning service is temporarily unavailable. Please try again."` regression:

1. **`max_tokens: 3500` Token Exhaustion / Schema Rejection (`GROQ_INVALID_SCHEMA`):**
   - `openai/gpt-oss-120b` is a reasoning model whose `max_tokens` budget is shared between reasoning tokens and JSON output. With the expanded `expense_items` + timing schema, `3500` tokens was tight enough to cause occasional incomplete/omitted `summary` or truncated `days` (`GROQ_INVALID_SCHEMA`, HTTP `502`).
2. **False-Positive Feasibility Rejection & Tight Second-Call Timeout:**
   - `validateItineraryFeasibility` flagged `"Arrival & Hotel Check-in"` on Day 1 Morning for `> 6h` journeys because `isTransitActivity` did not recognize arrival/check-in/hotel/transfer terms. That triggered a second `10s` bounded correction Groq call even on valid itineraries, risking timeouts (`GROQ_PROVIDER_ERROR`, HTTP `503`) alongside a lowered `16s` primary timeout.
3. **Numeric-String `unit_cost_inr` Parsing & Accommodation Sharing:**
   - `reconcileBudgetBreakdown` only accepted `typeof === "number"` for `unit_cost_inr`, causing string-formatted numbers from the LLM to drop to `null` (`₹0` total estimated).
4. **Opaque Client Error Handling (`TravelPlanner.tsx`):**
   - `TravelPlanner.tsx` overwrote `502` and `503` responses with `"AI travel planning service is temporarily unavailable. Please try again."` instead of surfacing specific `504` timeout, `429` rate-limit, or `502` schema messages.

---

## 2. Code Changes

- `lib/ai/feasibility.ts`:
  - Expanded Day 1 Morning arrival/check-in recognition (`arrival`, `arrive`, `check-in`, `hotel`, `transfer`, `en route`, `rest`, `travel`) so valid arrival slots do not trigger false-positive correction calls.
  - Added `parsePositiveCost()` in `reconcileBudgetBreakdown` to parse numeric strings (e.g. `"1500"`, `"₹1,500"`) while still flagging genuinely missing/unknown prices as `null`, and enforced `sharing_mode: "shared"` on `accommodation`.
- `lib/ai/groq.ts`:
  - Increased `max_tokens` to `4500` for reasoning-model headroom.
  - Made `validateStructuredTravelPlan` safely normalize `destination` (string or object), numeric/string `day`, and `summary` fallback while still rejecting missing destinations or empty `days`/`activities`.
  - Distinguished `GROQ_TIMEOUT` (`504`) and `GROQ_RATE_LIMIT` (`429`) from `GROQ_PROVIDER_ERROR` (`503`).
- `app/api/ai/travel-plan/route.ts`:
  - Restored `22000ms` primary timeout and gated the bounded correction attempt (`11000ms`) on genuine feasibility errors when primary latency `< 12000ms`.
  - Added explicit `504` (`GROQ_TIMEOUT`) and `429` (`GROQ_RATE_LIMIT`) responses.
- `components/travel-planner/TravelPlanner.tsx`:
  - Displays server-provided `data.message` for `404`, `429`, `504`, `502`, and `503` responses with specific per-status fallbacks.

---

## 3. Before & After Behavior

- **Before:** Valid `Hyderabad -> Goa` (`7.7s`) triggered a false-positive Day 1 Morning error and a tight `10s` second call; Case 2 (`Visakhapatnam`, no departure city) failed with `GROQ_INVALID_SCHEMA`; any `502`/`503` showed the generic `"AI travel planning service is temporarily unavailable. Please try again."` banner.
- **After:**
  - **Live Case 1 (`Hyderabad -> Goa`, 10 Dec 2026, 3 days, 2 adults, ₹30,000, Budget + Relaxation, Beaches + Local Food + Sightseeing, Winter, Vegetarian food and peaceful beaches):** `7676 ms`, `3` days, `valid: true`, `0` feasibility errors, `8` reconciled expense items, `totalEst: ₹26,500`, `withinBudget: true`.
  - **Live Case 2 (`Visakhapatnam`, no departure city, 3 days, 2 adults, ₹20,000):** `14169 ms`, `3` days, `valid: true`, `0` feasibility errors, `6` reconciled expense items, `totalEst: ₹14,300`, `withinBudget: true`.

---

## 4. Automated & Build Verification Results

- `npm run lint`: **Passed** (`0` errors)
- `npx tsc --noEmit`: **Passed** (`0` errors)
- `npm run build`: **Passed** (`48/48` routes compiled)
- `npm audit --omit=dev`: **Passed** (`found 0 vulnerabilities`)
- All automated regression suites (`test_stage7_auth_ui.mjs`, `test_users_rls_security.mjs`, `test_ai_planner_upgrade.mjs`, `test_ai_itinerary_feasibility.mjs`, `test_attractions_ui.mjs`, `test_trip_status_regression.mjs`, `test_custom_destination_security.mjs`, `test_cosine_similarity.mjs`, `test_recommendation_evaluation.mjs`): **Passed**.

---

## 5. Remaining Limitations & Manual Testing

- **Live Browser End-to-End Persistence:** Live `generateAITravelPlan` + `feasibility` + `reconcileBudgetBreakdown` was verified directly against Groq's API, while full authenticated browser click-through + Supabase trip persistence could not run automatically because Chrome remote debugging (`DevToolsActivePort`) is not active.
- **Manual Check:** Sign in on `/planning`, submit the Hyderabad → Goa scenario and a no-departure-city scenario, and verify the trip saves and opens cleanly in `/my-trips`.
