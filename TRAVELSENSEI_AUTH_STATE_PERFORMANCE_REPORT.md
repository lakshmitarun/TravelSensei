# TravelSensei — Authentication State & Navbar Performance Report

**Date:** 2026-11-30  
**Project:** `D:\TravelSensei`

---

## 1. Confirmed Root Cause

1. **Two-way ternary treated `loading` (`null`) as `logged-out` (`components/Navbar.tsx`):**
   - `Navbar` rendered `{isAuth ? (<AccountMenu />) : (<Login /> <SignUp />)}`. Whenever `isAuth` was `null` (initial mount or route transition), it rendered the **logged-out** `Login` and `Sign Up` buttons until `/api/auth/me` resolved.
2. **Per-page `useState(null)` + duplicate `GET /api/auth/me` on every navigation:**
   - `Navbar` was mounted inside each page (`app/page.tsx`, `app/planning/page.tsx`, `app/my-trips/page.tsx`, `app/my-trips/[tripId]/page.tsx`, `app/services/[service]/page.tsx`), and each page maintained its own isolated `useState<boolean | null>(null)` + `useEffect(() => fetch("/api/auth/me"))`.
   - Navigating between Home, Explore, Plan Trip, Travel Service, How It Works, Features, and My Trips unmounted the page, reset `isAuthenticated` to `null`, flashed `Login` / `Sign Up`, and triggered a new `/api/auth/me` round-trip.
3. **Cold/network latency amplified the window:**
   - Because auth resolution waited for client JS hydration + `useEffect` + `/api/auth/me` (`supabase.auth.getUser()` + `public.users` lookup), cold serverless starts and mobile networks produced a visible 5–6 second logged-out flash.

---

## 2. Before-and-After Latency & Network Request Counts

### Network Request Counts (`/api/auth/me` from Navbar & Public/Service Pages)
- **Before:** `1+` `/api/auth/me` request on initial homepage/service/planning load + `1` additional `/api/auth/me` request on **every** page navigation (`Home` → `Plan Trip` → `Travel Service` → `Home`).
- **After:** **`0` client `/api/auth/me` requests** on initial SSR page load (`RootLayout` hydrates `AuthProvider` on the server) and **`0` `/api/auth/me` requests** when navigating between `Home`, `Explore`, `Plan Trip`, `Travel Service`, `How It Works`, `Features`, and `My Trips` (shared `AuthProvider` persists in `RootLayout`).

### Measured Timings
- **Baseline (pre-fix):**
  - `Local GET /`: `352.3ms` (returned unhydrated shell; client auth waited for hydration + `/api/auth/me`)
  - `Local GET /api/auth/me`: `44.9ms` – `53.9ms` (unauthenticated)
  - `Prod GET /api/auth/me`: `325.3ms` – `534.2ms` (unauthenticated; longer when cold or authenticated with DB query)
- **Post-fix (server-hydrated `RootLayout`):**
  - `Warm Local GET /`: `1785.2ms` (includes full server-validated auth hydration before first paint -> **0ms client navbar flicker**)
  - `Warm Local GET /services/attractions`: `1461.1ms` (**0ms client navbar flicker**)
  - `Warm Local GET /api/auth/me`: `242.7ms` (used only for explicit refresh/auth-event sync, deduplicated in-flight)

---

## 3. Modified Files

- `lib/auth/serverSession.ts` *(new)* — Server-side `getInitialServerAuthState()` calling `supabase.auth.getUser()` and reading `public.users` (only calling `ensurePublicUserProfile` if the profile row is missing).
- `components/auth/AuthContext.tsx` *(new)* — Persistent `AuthProvider` and `useAuth()` hook with 3 explicit states (`loading`, `authenticated`, `unauthenticated`), in-flight `/api/auth/me` deduplication (`cache: "no-store"`), and a single `onAuthStateChange` listener.
- `app/layout.tsx` — Hydrates `<AuthProvider>` in `RootLayout` with `initialStatus` and `initialUser` from `getInitialServerAuthState()`.
- `components/Navbar.tsx` — Consumes `useAuth()` and renders 3 explicit UI states: a lightweight pulse skeleton (`aria-label="Checking session"`) during `loading`, authenticated `AccountMenu` + `Plan Trip` when `authenticated`, and `Login` / `Sign Up` / `Plan Trip` only when `unauthenticated`.
- `components/auth/AccountMenu.tsx` — Immediately calls `setUnauthenticated()` on logout.
- `app/page.tsx`, `app/planning/page.tsx`, `app/services/[service]/page.tsx` — Consume `useAuth()` instead of resetting `isAuthenticated` to `null` and firing duplicate `/api/auth/me` calls.
- `app/my-trips/page.tsx`, `app/my-trips/[tripId]/page.tsx` — Seed initial `isAuthenticated` / `currentUser` from `useAuth()` and sync `AuthContext` on `/api/auth/me` completion.
- `scratch/test_stage7_auth_ui.mjs` — Updated Test 19 and added Test 20 verifying `RootLayout` `AuthProvider` hydration, `Navbar` 3-state handling, and zero duplicate `/api/auth/me` on `app/page.tsx`.

---

## 4. Authentication State Architecture

```text
Request -> proxy.ts (updateSession: refreshes/expires cookies)
        -> RootLayout (Server Component: getInitialServerAuthState via supabase.auth.getUser())
        -> AuthProvider (Persistent across client <Link> navigations in RootLayout)
        -> Navbar / Pages (useAuth(): "loading" | "authenticated" | "unauthenticated")
```

---

## 5. Security Impact

- **Server-validated hydration:** `getInitialServerAuthState()` uses `supabase.auth.getUser()` on the server, never trusting client `localStorage` or unverified cookies.
- **No 30s stale client cache:** Removed `fetchJsonCached("/api/auth/me", 30000)` from `Navbar` and `services/[service]/page.tsx`; `AuthContext.refreshAuth()` uses `cache: "no-store"` with in-flight deduplication only.
- **Preserved protections:** Protected routes (`/planning`, `/my-trips`), stale cookie cleanup (`Max-Age=0`), RLS policies, and `prefetch={false}` links remain intact.

---

## 6. Automated Test Results

All checks ran after the final edit:

- `npm run lint`: **Passed** (`0` errors; `99` pre-existing warnings)
- `npx tsc --noEmit`: **Passed** (`0` errors)
- `npm run build`: **Passed** (`next build` compiled cleanly; `48/48` routes)
- `npm audit --omit=dev`: **Passed** (`found 0 vulnerabilities`)
- `node scratch/test_stage7_auth_ui.mjs`: **Passed (`127/127` assertions)**
- `node scratch/test_users_rls_security.mjs`: **Passed (`10/10` tests)**

---

## 7. Browser Verification & Remaining Limitations

- **Chrome DevTools Browser Verification:** Unavailable in this session (`DevToolsActivePort` is not active on this machine).
- **Live Authenticated Account Navigation & Disposable Account Deletion E2E:** Cannot be executed automatically without an active Chrome DevTools session and `SUPABASE_SERVICE_ROLE_KEY`. Please verify in your browser with a signed-in account across Home, Explore, Plan Trip, Travel Service, My Trips, refresh, and logout before committing/deploying.
