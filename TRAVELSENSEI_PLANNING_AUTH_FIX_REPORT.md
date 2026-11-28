# TravelSensei — Planning Authentication Redirect Fix Report

**Report Date:** 2026-11-28  
**Project Directory:** `D:\TravelSensei`  
**Production URL:** `https://travel-sensei.vercel.app`

---

## 1. Confirmed Root Cause
Neither `app/planning/page.tsx`, `components/travel-planner/TravelPlanner.tsx`, nor `app/my-trips/page.tsx` redirects authenticated users to `/login`. The redirect was caused by **Next.js App Router background prefetch caching** interacting with `proxy.ts` (`lib/supabase/middleware.ts`):
1. Before login (e.g., on `/` or `/login`), `<Link href="/planning">` automatically triggered a background Next.js RSC prefetch while the user was still logged out.
2. `lib/supabase/middleware.ts` responded to that unauthenticated prefetch with `307 Temporary Redirect` → `/login?redirect=%2Fplanning`.
3. The Next.js Client Router cached that `/planning` → `/login?redirect=%2Fplanning` redirect in memory.
4. After logging in via `LoginForm` (`router.push("/")` + `router.refresh()`), navigating to `/my-trips` and clicking the empty-state **Plan a Trip** `<Link href="/planning">` replayed the stale pre-login redirect from the Next.js Client Router Cache instead of requesting `/planning` with the new session cookies.

---

## 2. Modified Files & Implementation Details
1. **`lib/supabase/middleware.ts`:**
   - Added `Cache-Control: no-store` on protected routes (`/my-trips*`, `/planning*`) and their `307` redirects.
   - When `!user && isProtectedPage` and the request is a background prefetch (`x-middleware-prefetch: 1`, `next-router-prefetch: 1`, or `purpose: prefetch`), returns `204 No Content` (`Cache-Control: no-store`) instead of a cacheable `307 /login` redirect. Real navigation still receives `307` → `/login?redirect=...`.
2. **`components/auth/LoginForm.tsx` & `components/auth/AccountMenu.tsx`:**
   - Switched post-login navigation to `window.location.assign(targetPath)` and post-logout navigation to `window.location.assign("/")` so the Next.js Client Router Cache is completely reset across authentication state changes.
3. **`app/my-trips/page.tsx` & `components/Navbar.tsx`:**
   - Added `prefetch={false}` to the `/my-trips` empty-state **Plan a Trip** `<Link href="/planning">` and all `/planning` and `/my-trips` links in desktop and mobile `Navbar` menus.
4. **`scratch/test_stage7_auth_ui.mjs`:**
   - Added assertions verifying middleware prefetch handling, `prefetch={false}`, `window.location.assign(targetPath)`, live `purpose: prefetch` → `204`, and live direct navigation `/planning` → `307 /login?redirect=%2Fplanning` (`Cache-Control: no-store`).

---

## 3. Verification Results

| Check | Mode | Result | Notes |
|---|---|---|---|
| `npm run lint` | Static | **PASS** | `0` errors |
| `npx tsc --noEmit` | Static | **PASS** | `0` errors |
| `npm run build` | Build | **PASS** | Next.js `16.4.6` (`48/48` routes) |
| `npm audit --omit=dev` | Security Audit | **PASS** | `0` vulnerabilities |
| `node scratch/test_stage7_auth_ui.mjs` | Static + Unit + Live API | **PASS (`115/115`)** | Includes live prefetch `204` & direct `/planning` `307` (`no-store`) |
| `node scratch/test_users_rls_security.mjs` | Static + Mocked + Live API | **PASS (`10/10`)** | RLS, FK migration, `/api/users` `401`, `/api/photos/search` |
| Interactive logged-in browser click-through (0 trips → Plan a Trip, existing trips, refresh) | Browser Automation | **UNVERIFIED** | No interactive browser session / `DevToolsActivePort` locally; verify on live deployment after push |
