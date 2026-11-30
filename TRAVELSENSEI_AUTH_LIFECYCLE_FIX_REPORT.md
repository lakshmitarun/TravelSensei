# TravelSensei — Authentication Lifecycle Investigation & Fix Report

**Date:** 2026-11-30  
**Project:** `D:\TravelSensei`  
**Production URL:** https://travel-sensei.vercel.app

---

## 1. Confirmed Root Causes & Supporting Evidence

### Root Cause 1: Next.js 16 Prefetch Header Mismatch + 16 Unprotected `/planning` Links
- **Evidence:** Live HTTP probing against both `http://localhost:3000` and `https://travel-sensei.vercel.app` showed:
  - `GET /planning` with `purpose: prefetch` → `204 No Content` (`Cache-Control: no-store`)
  - `GET /planning` with `x-middleware-prefetch: 1` → `204 No Content` (`Cache-Control: no-store`)
  - `GET /planning` with `RSC: 1` and `Next-Router-Prefetch: 1` → **`307 Location: /login?redirect=%2Fplanning`** (`Cache-Control: no-store`)
- Meanwhile, **16 `<Link href="/planning">` elements** across `app/page.tsx` (9), `components/trips/SmartSchedulesSection.tsx` (3), and `components/trips/TripDetails.tsx` (4) did **not** set `prefetch={false}`.
- When an unauthenticated user (or a user holding stale session cookies from a deleted account) visited `/`, Next.js prefetched `/planning` and received `307 -> /login?redirect=%2Fplanning`, caching that redirect in the Next.js Client Router Cache.

### Root Cause 2: Stale / Deleted-Account Cookies Dropped on Protected-Route Redirects (`lib/supabase/middleware.ts`)
- **Evidence:** Live probing against `http://localhost:3000` with a stale `sb-frppvqgrhxpaiaoqbcns-auth-token` cookie showed:
  - `GET /login` → `200`, `Set-Cookie: sb-frppvqgrhxpaiaoqbcns-auth-token=; Path=/; Max-Age=0; SameSite=lax` (returned `supabaseResponse`)
  - `GET /planning` → `307 Location: /login?redirect=%2Fplanning`, **`set-cookie: []`**
- Because `updateSession` created a fresh `NextResponse.redirect(loginUrl)` (and `new NextResponse(null, { status: 204 })` for prefetches) without copying `supabaseResponse.cookies` or expiring `sb-*-auth-token*` cookies when `!user`, stale/deleted-user cookies (including chunked `.0`, `.1` cookies) remained in the browser across protected-route redirects.

### Root Cause 3: Soft Client Redirects on `/login` & `/signup` + 30s Client Cache in `Navbar.tsx`
- `app/login/page.tsx` (`router.replace(...)`) and `app/signup/page.tsx` (`router.replace("/")`) performed soft Next.js router transitions when a user was already authenticated (such as right after `/auth/confirm`), preserving any pre-login Client Router Cache entries.
- `components/Navbar.tsx` used `fetchJsonCached("/api/auth/me", 30000)` (a 30-second client-side in-memory cache), which could briefly show an authenticated navbar state even after server-side session invalidation or account deletion.
- Auth API routes (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) and `/auth/confirm` did not explicitly enforce `Cache-Control: no-store, no-cache, must-revalidate`.

---

## 2. Why the Previous Fix Did Not Prevent This Issue

- The previous fix added `prefetch={false}` to `app/my-trips/page.tsx`, `components/Navbar.tsx`, and the footer links, and switched `LoginForm.tsx` to `window.location.assign(...)`, **but**:
  1. Left 16 `/planning` `<Link>` elements in `app/page.tsx`, `SmartSchedulesSection.tsx`, and `TripDetails.tsx` without `prefetch={false}`.
  2. Left `app/login/page.tsx` and `app/signup/page.tsx` using soft `router.replace(...)` redirects after `/auth/confirm` auto-login.
  3. Dropped `supabaseResponse.cookies` on `/planning` and `/my-trips` redirects in `lib/supabase/middleware.ts`, failing to clear stale cookies from deleted accounts.

---

## 3. Modified Files

- `lib/supabase/middleware.ts` — Copies `supabaseResponse.cookies` onto `redirectResponse` and `204` prefetch responses, and explicitly expires (`Max-Age=0`) any `sb-*-auth-token*` cookies (including chunks) whenever `getUser()` returns `!user` or `authError`.
- `app/api/auth/logout/route.ts` — Explicitly expires `sb-*-auth-token*` cookies (`Max-Age=0`) in addition to `supabase.auth.signOut()`, and sets `Cache-Control: no-store, no-cache, must-revalidate`.
- `app/api/auth/login/route.ts` — Adds `Cache-Control: no-store, no-cache, must-revalidate` to login responses.
- `app/api/auth/me/route.ts` — Adds `Cache-Control: no-store, no-cache, must-revalidate` to both `200` and `401` responses.
- `app/auth/confirm/route.ts` — Adds `Cache-Control: no-store, no-cache, must-revalidate` to `redirectResponse`.
- `app/login/page.tsx` & `app/signup/page.tsx` — Uses `window.location.replace(...)` for full-document navigation when already authenticated, clearing any stale Client Router Cache.
- `components/Navbar.tsx` — Fetches `/api/auth/me` with `{ cache: "no-store" }` instead of the 30s `fetchJsonCached`.
- `app/planning/page.tsx` & `components/auth/LoginForm.tsx` — Uses `{ cache: "no-store" }` when calling `/api/auth/me`.
- `app/page.tsx`, `components/trips/SmartSchedulesSection.tsx`, `components/trips/TripDetails.tsx` — Added `prefetch={false}` to all remaining `<Link href="/planning">` and `<Link href="/my-trips">` elements.
- `scratch/test_stage7_auth_ui.mjs` — Added Test 19 covering `prefetch={false}` coverage, full-document redirects, `Navbar` `no-store` auth check, and live stale-cookie clearing on `/planning` redirects.

---

## 4. Security Impact

- **No weakened controls:** Authentication, RLS policies, `getUser()` server validation, open-redirect sanitization (`getSafeRedirectPath`), and rate limiting remain intact.
- **Improved session hygiene:** Deleted/invalid session cookies are now actively expired on every response path (including protected-route `307` redirects and `204` prefetch responses), and auth endpoints explicitly forbid caching.

---

## 5. Automated Test Results

All checks below ran after the final edit:

- `npm run lint`: **Passed** (`0` errors; `101` pre-existing warnings).
- `npx tsc --noEmit`: **Passed** (`0` errors).
- `npm run build`: **Passed** (`next build` compiled cleanly; `48/48` static pages generated).
- `npm audit --omit=dev`: **Passed** (`found 0 vulnerabilities`).
- `node scratch/test_stage7_auth_ui.mjs` (against `next start -p 3000`): **Passed (`124/124` assertions)**, including Test 19 live verification that `/planning` with a stale/deleted-user cookie returns `307 -> /login?redirect=%2Fplanning` with `Max-Age=0` cookie clearing.
- `node scratch/test_users_rls_security.mjs`: **Passed (`10/10` tests)**.

---

## 6. Browser & Blocked / Unverified Tests

- **Chrome DevTools Browser Verification (`browser` subagent):** **Blocked** — Chrome remote debugging was not active (`DevToolsActivePort` not found at `C:\Users\Win\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`).
- **Live Supabase Auth User Deletion + Re-registration E2E with Disposable Account:** **Unverified** — `.env.local` contains only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (no `SUPABASE_SERVICE_ROLE_KEY`), so programmatic deletion of an `auth.users` account and email-inbox confirmation could not be executed automatically without manual confirmation or Admin API credentials.

---

## 7. Required Deployment or Database Changes

- **Database changes:** None required (no Supabase schema, trigger, or RLS changes made).
- **Deployment:** Deploy the updated Next.js application to Vercel (`travel-sensei.vercel.app`) once approved, then perform a manual end-to-end check in Chrome/mobile covering Steps 1–9 of the bug reproduction.
