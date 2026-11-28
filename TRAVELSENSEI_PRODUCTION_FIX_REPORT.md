# TravelSensei — Final Production Bug Fix Report

**Report Date:** 2026-11-28  
**Project Directory:** `D:\TravelSensei`  
**Production URL:** `https://travel-sensei.vercel.app`

---

## 1. Issue 1: Account Deletion Lifecycle (`"Database error saving new user"`)

### Confirmed Root Cause
1. `public.users.id` had no `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE` constraint.
2. When a user was deleted from **Supabase Authentication (`auth.users`)**, their `public.users` row remained behind as an orphan holding the `UNIQUE` `email` constraint.
3. Re-registering with the same email inserted a **new UUID** into `auth.users`, firing `public.handle_auth_user_created()`, which attempted `INSERT INTO public.users (id, email, full_name) ... ON CONFLICT (id) DO UPDATE ...` — colliding on `public.users.email` (`23505 unique_violation`) and causing Supabase Auth to fail with `"Database error saving new user"`.

### Data Retention & Security Evaluation
- **Never** transfer old trips, reviews, or private data to a new account based on email.
- Adding `CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE` ensures deleting a user from `auth.users` cleanly deletes their `public.users` profile so future registrations with that email start fresh without orphan conflicts.

### Proposed Database Migration (Pending Owner Approval)
- **File:** `supabase/migrations/20261128104500_add_users_auth_fk_cascade.sql` *(does not modify any previously applied migrations)*.
- **Preflight Guard:** Locks `auth.users` and `public.users` (`SET LOCAL lock_timeout = '5s'`, `IN SHARE ROW EXCLUSIVE MODE`) and aborts if any orphaned `public.users` rows exist (`v_orphaned_users > 0`).
- **Change:** Adds `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE` on `public.users(id)`.
- **Post-Change Assertion:** Verifies `confdeltype = 'c'` (`CASCADE`).

**Read-Only Pre-Check (Supabase SQL Editor):**
```sql
SELECT COUNT(*) AS orphaned_public_users
FROM public.users pu
WHERE NOT EXISTS (SELECT 1 FROM auth.users au WHERE au.id = pu.id);
```

**Post-Migration Verification:**
```sql
SELECT conname, contype, confdeltype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.users'::regclass AND confrelid = 'auth.users'::regclass;
```
*(Expected: `contype = 'f'`, `confdeltype = 'c'`, `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE`.)*

**Non-Destructive Rollback:**
```sql
BEGIN;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_id_fkey;
COMMIT;
```

---

## 2. Issue 2: Photo API `HTTP 401` (`https://travel-sensei.vercel.app`)

### Confirmed Root Cause
- `lib/photos/pexels.ts` maps missing `PEXELS_API_KEY` and upstream Pexels `401`/`403` errors to **HTTP `502`** (`PHOTO_CONFIG_ERROR` / `PROVIDER_AUTH_ERROR`), never `401`.
- The **only** `HTTP 401` in `/api/photos/search` came from `app/api/photos/search/route.ts` lines 15–23 (`supabase.auth.getUser()`).
- Because `CuratedRecommendations` on the **public homepage (`/`)** renders `<AttractionPhoto>` and `<RestaurantPhoto>`, unauthenticated visitors triggered `GET /api/photos/search?q=...` and received `401`.

### Code Fix Applied
- **Modified:** `app/api/photos/search/route.ts` — removed the session requirement so public homepage/service cards load photos for all visitors, while protecting upstream Pexels quota with per-IP rate limiting (`checkRateLimit("photos:search:" + ip, 60, 60_000)`), strict query validation (`validatePhotoSearchParams`), `10m` server cache, and server-only `PEXELS_API_KEY`.
- **Vercel Env Requirement:** Ensure `PEXELS_API_KEY` is configured in **Vercel → Settings → Environment Variables** (if missing in Vercel, `/api/photos/search` returns `502 PHOTO_CONFIG_ERROR` and UI components fall back to neutral placeholders).

---

## 3. Regression Test Results

| Check / Suite | Mode | Result | Details |
|---|---|---|---|
| `npm run lint` | Static | **PASS** | `0` errors |
| `npx tsc --noEmit` | Static | **PASS** | `0` errors |
| `npm run build` | Build | **PASS** | Next.js `16.4.6` (Turbopack) |
| `npm audit --omit=dev` | Security Audit | **PASS** | `0` vulnerabilities |
| `scratch/test_users_rls_security.mjs` | Static + Mocked + Live API | **PASS (`10/10`)** | Includes FK migration check + live `/api/photos/search` non-`401` & `400` empty-query check |
| `scratch/test_stage7_auth_ui.mjs` | Static + Unit + Mocked + Live API | **PASS (`110/110`)** | Auth UI, redirects, Forgot/Reset, email confirmation, `ensurePublicUserProfile` |
| `scratch/test_destinations_security.mjs` | Live + Mocked | **PASS (`3/3` active, `1` blocked)** | Test 3 `BLOCKED` without `TEST_NON_ADMIN_EMAIL`/`PASSWORD` |
| `scratch/test_custom_destination_security.mjs` | Live `401` + Mocked | **PASS (`8/8`)** | Custom destination RPC & rate limit |
| `scratch/test_delete_trip_security.mjs` | Live Supabase + API | **PASS (`13/13`)** | Trip deletion ownership & cascade |
| `scratch/test_website_reviews_api.mjs` | Live Supabase + API | **PASS (`32/32`)** | Public reviews CRUD & privacy |
| `scratch/test_cosine_similarity.mjs` | Unit | **PASS (`15/15`)** | 48-D cosine math |
| `scratch/test_recommendation_evaluation.mjs` | Unit | **PASS (`5/5`)** | 5 profiles × 12 destinations |
| `scratch/test_trip_status_regression.mjs` | Unit | **PASS (`34/34`)** | Trip status & progress |
| `scratch/test_homepage_reviews.mjs` | Static + UI | **PASS (`12/12`)** | Homepage reviews integration |
| Live PostgreSQL FK migration execution | Live SQL | **UNVERIFIED** | Pending owner approval & manual execution in Supabase SQL Editor |
| Live deleted-account re-registration E2E | Live Auth + Email | **UNVERIFIED** | Test after applying `20261128104500_add_users_auth_fk_cascade.sql` |

---

## 4. Deployment & Execution Instructions (Manual)
1. **Approve & Run Migration:** Execute `supabase/migrations/20261128104500_add_users_auth_fk_cascade.sql` in **Supabase SQL Editor** and run the post-migration verification query above.
2. **Verify Vercel Env Var:** Confirm `PEXELS_API_KEY` is set in **Vercel → Project Settings → Environment Variables**.
3. **Commit, Push & Redeploy:** Commit `app/api/photos/search/route.ts`, `supabase/migrations/20261128104500_add_users_auth_fk_cascade.sql`, `scratch/test_users_rls_security.mjs`, and `TRAVELSENSEI_PRODUCTION_FIX_REPORT.md` to Git and trigger a Vercel deployment.
