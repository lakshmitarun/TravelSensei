# TravelSensei — Final End-to-End Test Report

**Audit Date:** 2026-11-27  
**Project Directory:** `D:\TravelSensei`

---

## 1. Test Classification Legend
- **PASS** — Executed and verified after final edits.
- **FAIL** — Executed and failed.
- **BLOCKED** — Cannot be executed automatically due to external dependency (e.g., email inbox, Chrome DevTools remote debugging, or missing API key).
- **UNVERIFIED** — Not executed live in this audit.

---

## 2. Automated Test Suites

| Suite | Mode | Result | Count / Details |
|---|---|---|---|
| `scratch/test_stage7_auth_ui.mjs` | Static + Unit + Mocked + Live API | **PASS** | `110/110` (Login/Signup/Forgot/Reset UI, redirects, validation, `ensurePublicUserProfile`, `/auth/confirm` invalid token `307`) |
| `scratch/test_users_rls_security.mjs` | Static + Mocked + Live API | **PASS** | `8/8` (`public.users` RLS, column privileges, RPC checks, `/api/users` `401`, `/api/website-reviews` `200`) |
| `scratch/test_destinations_security.mjs` | Live API + Mocked Admin RBAC | **PASS (1 Blocked)** | `3/3` active (`GET 200`, unauth `401`, mocked admin `403/201`); Test 3 `BLOCKED` without `TEST_NON_ADMIN_EMAIL`/`PASSWORD` |
| `scratch/test_custom_destination_security.mjs` | Live `401` + Mocked RPC/Rate Limit | **PASS** | `8/8` |
| `scratch/test_delete_trip_security.mjs` | Live Supabase + API | **PASS** | `13/13` |
| `scratch/test_multi_trip_itinerary_progress.mjs` | Live Supabase + API | **PASS** | `66/66` |
| `scratch/test_homepage_smart_schedules.mjs` | Live Supabase + SSR HTML | **PASS** | `33/33` |
| `scratch/test_website_reviews_api.mjs` | Live Supabase + API | **PASS** | `32/32` |
| `scratch/test_cosine_similarity.mjs` | Unit | **PASS** | `15/15` |
| `scratch/test_recommendation_evaluation.mjs` | Unit (5 profiles × 12 dests) | **PASS** | `5/5` |
| `scratch/test_restaurants_reliability.mjs` | Mocked | **PASS** | `11/11` |
| `scratch/test_services_suite_reliability.mjs` | Mocked (8 services) | **PASS** | `9/9` |
| `scratch/test_restaurants_ui.mjs` | Static + UI Integration | **PASS** | `25/25` |
| `scratch/test_currency_ui.mjs` | Static + Live API | **FAIL (Section 8)** | `19/19` UI/static checks passed; Section 8 live currency call failed at `Test signup must succeed` because Confirm email is enabled in Supabase |
| `scratch/test_events_ui.mjs` | Static + UI Integration | **PASS** | `12/12` |
| `scratch/test_attractions_ui.mjs` | Static + UI Integration | **PASS** | `13/13` |
| `scratch/test_trip_status_regression.mjs` | Unit | **PASS** | `34/34` |
| `scratch/test_homepage_reviews.mjs` | Static + UI Integration | **PASS** | `12/12` |

---

## 3. Live HTTP Route & Auth Redirect Verification (`localhost:3000`)

| Route | Expected | Observed | Result |
|---|---|---|---|
| `GET /` | `200` | `200` | **PASS (Live)** |
| `GET /login`, `/signup`, `/forgot-password`, `/reset-password` | `200` | `200` | **PASS (Live)** |
| `GET /services` | `307` → `/services/flights` | `307 /services/flights` | **PASS (Live)** |
| `GET /services/restaurants`, `/services/currency`, `/services/events` | `200` | `200` | **PASS (Live)** |
| `GET /my-trips` (unauth) | `307` → `/login?redirect=%2Fmy-trips` | `307 /login?redirect=%2Fmy-trips` | **PASS (Live)** |
| `GET /planning` (unauth) | `307` → `/login?redirect=%2Fplanning` | `307 /login?redirect=%2Fplanning` | **PASS (Live)** |
| `GET /api/health` | `200` | `200` | **PASS (Live)** |
| `GET /api/db-test` | `200` | `200` (after updating from `users` to `destinations`) | **PASS (Live)** |

---

## 4. Browser Automation & Email Inbox Tests

| Check | Status | Reason |
|---|---|---|
| Headless Chrome / Chrome DevTools visual E2E | **BLOCKED** | `DevToolsActivePort` not found (`chrome://inspect/#remote-debugging` not enabled) and `playwright` not installed |
| Live email inbox delivery (Signup confirmation, Forgot/Reset email clicks) | **BLOCKED** | No automated email inbox access; manually reported working by project owner |
| Live Groq AI itinerary generation E2E | **UNVERIFIED (Live)** | Code, 25s timeout, schema validation, and rollback verified; live LLM call not invoked in automated run |
