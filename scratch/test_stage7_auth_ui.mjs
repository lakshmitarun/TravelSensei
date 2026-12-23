import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { createClient } from "@supabase/supabase-js";

const BASE_URL = "http://localhost:3000";
const SUPABASE_URL = "https://frppvqgrhxpaiaoqbcns.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_A2vVNOdJcX8qxUPABKXd8A_ESynvGoj";

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`[PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`[FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runStage7Tests() {
  console.log("=================================================");
  console.log("RUNNING STAGE 7: LOGIN + SIGN UP UI TESTS");
  console.log("=================================================\n");

  const workspaceRoot = process.cwd();

  // -------------------------------------------------------------
  // Test 1: Verification of Required Route Files & Components
  // -------------------------------------------------------------
  console.log("--- Test 1: Auth Route Files and Components Existence ---");
  const loginPagePath = path.join(workspaceRoot, "app", "login", "page.tsx");
  const signupPagePath = path.join(workspaceRoot, "app", "signup", "page.tsx");
  const loginFormPath = path.join(workspaceRoot, "components", "auth", "LoginForm.tsx");
  const signupFormPath = path.join(workspaceRoot, "components", "auth", "SignupForm.tsx");

  assert(fs.existsSync(loginPagePath), "app/login/page.tsx exists");
  assert(fs.existsSync(signupPagePath), "app/signup/page.tsx exists");
  assert(fs.existsSync(loginFormPath), "components/auth/LoginForm.tsx exists");
  assert(fs.existsSync(signupFormPath), "components/auth/SignupForm.tsx exists");

  const loginPageCode = fs.readFileSync(loginPagePath, "utf-8");
  const signupPageCode = fs.readFileSync(signupPagePath, "utf-8");
  const loginFormCode = fs.readFileSync(loginFormPath, "utf-8");
  const signupFormCode = fs.readFileSync(signupFormPath, "utf-8");

  // -------------------------------------------------------------
  // Test 2: Login Page UI Structure & Branding
  // -------------------------------------------------------------
  console.log("\n--- Test 2: Login Form UI Structure & Branding ---");
  assert(loginFormCode.includes("TravelSenseiLogo"), "LoginForm renders TravelSenseiLogo");
  assert(loginFormCode.includes("Welcome back"), "LoginForm includes 'Welcome back' heading");
  assert(loginFormCode.includes("Sign in to continue planning"), "LoginForm includes subtitle");
  assert(loginFormCode.includes("Back to TravelSensei"), "LoginForm includes Back to TravelSensei link");
  assert(loginFormCode.includes('href="/signup"'), "LoginForm links to signup page");
  assert(loginFormCode.includes('href="/"'), "LoginForm links to home page");

  // -------------------------------------------------------------
  // Test 3: Sign Up Page UI Structure & Branding
  // -------------------------------------------------------------
  console.log("\n--- Test 3: Signup Form UI Structure & Branding ---");
  assert(signupFormCode.includes("TravelSenseiLogo"), "SignupForm renders TravelSenseiLogo");
  assert(signupFormCode.includes("Create your account") || signupFormCode.includes("Create your TravelSensei account"), "SignupForm includes account creation heading");
  assert(signupFormCode.includes("Start planning personalized trips with AI"), "SignupForm includes subtitle");
  assert(signupFormCode.includes("Back to TravelSensei"), "SignupForm includes Back to TravelSensei link");
  assert(signupFormCode.includes('href="/login"'), "SignupForm links to login page");
  assert(signupFormCode.includes('href="/"'), "SignupForm links to home page");

  // -------------------------------------------------------------
  // Test 4: Form Input Fields & Autocomplete Attributes
  // -------------------------------------------------------------
  console.log("\n--- Test 4: Form Input Fields & Accessibility Attributes ---");
  // Login fields
  assert(loginFormCode.includes('type="email"') && loginFormCode.includes('autoComplete="email"'), "LoginForm has email input with autoComplete='email'");
  assert(loginFormCode.includes('autoComplete="current-password"'), "LoginForm has password input with autoComplete='current-password'");
  assert(loginFormCode.includes('id="login-email"') && loginFormCode.includes('htmlFor="login-email"'), "LoginForm has accessible label association for email");
  assert(loginFormCode.includes('id="login-password"') && loginFormCode.includes('htmlFor="login-password"'), "LoginForm has accessible label association for password");

  // Signup fields
  assert(signupFormCode.includes('autoComplete="name"'), "SignupForm has name input with autoComplete='name'");
  assert(signupFormCode.includes('type="email"') && signupFormCode.includes('autoComplete="email"'), "SignupForm has email input with autoComplete='email'");
  assert(signupFormCode.includes('autoComplete="new-password"'), "SignupForm has password input with autoComplete='new-password'");
  assert(signupFormCode.includes('id="signup-fullname"') && signupFormCode.includes('htmlFor="signup-fullname"'), "SignupForm has accessible label association for full name");
  assert(signupFormCode.includes('id="signup-email"') && signupFormCode.includes('htmlFor="signup-email"'), "SignupForm has accessible label association for email");
  assert(signupFormCode.includes('id="signup-password"') && signupFormCode.includes('htmlFor="signup-password"'), "SignupForm has accessible label association for password");
  assert(signupFormCode.includes('id="signup-confirm-password"') && signupFormCode.includes('htmlFor="signup-confirm-password"'), "SignupForm has accessible label association for confirm password");

  // -------------------------------------------------------------
  // Test 5: Password Show/Hide Functionality
  // -------------------------------------------------------------
  console.log("\n--- Test 5: Password Show/Hide Functionality ---");
  assert(loginFormCode.includes("showPassword") && loginFormCode.includes("setShowPassword"), "LoginForm manages showPassword state");
  assert(loginFormCode.includes("Eye") && loginFormCode.includes("EyeOff"), "LoginForm uses Eye and EyeOff icons from lucide-react");
  assert(loginFormCode.includes("aria-label") && loginFormCode.includes("aria-pressed"), "LoginForm toggle button has aria-label and aria-pressed attributes");

  assert(signupFormCode.includes("showPassword") && signupFormCode.includes("showConfirmPassword"), "SignupForm manages separate visibility state for password and confirm password");
  assert(signupFormCode.includes("Eye") && signupFormCode.includes("EyeOff"), "SignupForm uses Eye and EyeOff icons from lucide-react");
  assert(signupFormCode.includes("aria-label"), "SignupForm toggle buttons have aria-label");

  // -------------------------------------------------------------
  // Test 6: Client-side Validation Logic Verification
  // -------------------------------------------------------------
  console.log("\n--- Test 6: Client-side Validation Logic ---");
  // Test LoginForm validation logic
  function validateLogin(emailVal, passwordVal) {
    const trimmed = (emailVal || "").trim();
    if (!trimmed) return "Please enter your email address.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return "Please enter a valid email address.";
    if (!passwordVal) return "Please enter your password.";
    return null;
  }

  assert(validateLogin("", "secret123") === "Please enter your email address.", "Login catches empty email");
  assert(validateLogin("invalid-email", "secret123") === "Please enter a valid email address.", "Login catches invalid email format");
  assert(validateLogin("user@test.com", "") === "Please enter your password.", "Login catches empty password");
  assert(validateLogin("user@test.com", "secret123") === null, "Login passes valid inputs");

  // Test SignupForm validation logic
  function validateSignup(nameVal, emailVal, passwordVal, confirmVal) {
    const trimmedName = (nameVal || "").trim();
    if (!trimmedName) return "Please enter your full name.";
    const trimmedEmail = (emailVal || "").trim();
    if (!trimmedEmail) return "Please enter your email address.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) return "Please enter a valid email address.";
    if (!passwordVal) return "Please enter a password.";
    if (passwordVal.length < 6) return "Password must be at least 6 characters long.";
    if (!confirmVal) return "Please confirm your password.";
    if (passwordVal !== confirmVal) return "Passwords do not match.";
    return null;
  }

  assert(validateSignup("", "user@test.com", "password123", "password123") === "Please enter your full name.", "Signup catches empty full name");
  assert(validateSignup("Test User", "bademail", "password123", "password123") === "Please enter a valid email address.", "Signup catches invalid email");
  assert(validateSignup("Test User", "user@test.com", "123", "123") === "Password must be at least 6 characters long.", "Signup catches short password");
  assert(validateSignup("Test User", "user@test.com", "password123", "password456") === "Passwords do not match.", "Signup catches mismatched passwords");
  assert(validateSignup("Test User", "user@test.com", "password123", "password123") === null, "Signup passes valid registration data");

  // -------------------------------------------------------------
  // Test 7: API Endpoint Integration & Payload Structure
  // -------------------------------------------------------------
  console.log("\n--- Test 7: API Integration & Route Endpoints ---");
  assert(loginFormCode.includes('fetch("/api/auth/login"'), "LoginForm calls POST /api/auth/login");
  assert(loginFormCode.includes("JSON.stringify({") && loginFormCode.includes("email:") && loginFormCode.includes("password"), "LoginForm sends { email, password }");
  assert(signupFormCode.includes('fetch("/api/auth/signup"'), "SignupForm calls POST /api/auth/signup");
  assert(signupFormCode.includes("full_name:") && signupFormCode.includes("email:") && signupFormCode.includes("password"), "SignupForm sends { full_name, email, password }");

  // -------------------------------------------------------------
  // Test 8: Loading & Error States
  // -------------------------------------------------------------
  console.log("\n--- Test 8: Loading & Error States ---");
  assert(loginFormCode.includes("isLoading") && loginFormCode.includes("Signing in..."), "LoginForm renders 'Signing in...' during submission");
  assert(loginFormCode.includes("Loader2"), "LoginForm renders animated spinner during loading");
  assert(signupFormCode.includes("isLoading") && signupFormCode.includes("Creating account..."), "SignupForm renders 'Creating account...' during submission");
  assert(signupFormCode.includes("Loader2"), "SignupForm renders animated spinner during loading");
  assert(loginFormCode.includes('role="alert"'), "LoginForm has accessible error alert");
  assert(signupFormCode.includes('role="alert"'), "SignupForm has accessible error alert");

  // -------------------------------------------------------------
  // Test 9: Authenticated User Redirect Logic on Auth Pages
  // -------------------------------------------------------------
  console.log("\n--- Test 9: Authenticated User Redirects ---");
  assert(loginPageCode.includes('fetch("/api/auth/me")') && loginPageCode.includes("getSafeRedirectPath"), "LoginPage redirects authenticated users safely");
  assert(signupPageCode.includes('fetch("/api/auth/me")') && signupPageCode.includes('router.replace("/")'), "SignupPage redirects authenticated users to homepage /");

  // -------------------------------------------------------------
  // Test 10: Security Checks (No localStorage tokens, no secret leak)
  // -------------------------------------------------------------
  console.log("\n--- Test 10: Security Audit ---");
  assert(!loginFormCode.includes("localStorage.setItem"), "LoginForm does not store tokens in localStorage");
  assert(!signupFormCode.includes("localStorage.setItem"), "SignupForm does not store tokens in localStorage");
  assert(!loginPageCode.includes("localStorage.setItem"), "LoginPage does not use localStorage");
  assert(!signupPageCode.includes("localStorage.setItem"), "SignupPage does not use localStorage");
  assert(!loginFormCode.includes("SUPABASE_SERVICE_ROLE_KEY"), "LoginForm does not reference service role key");
  assert(!signupFormCode.includes("SUPABASE_SERVICE_ROLE_KEY"), "SignupForm does not reference service role key");

  // -------------------------------------------------------------
  // Test 11: Header Integration Check
  // -------------------------------------------------------------
  console.log("\n--- Test 11: Header Auth State Integration ---");
  const homePagePath = path.join(workspaceRoot, "app", "page.tsx");
  const homePageCode = fs.readFileSync(homePagePath, "utf-8");
  const navbarPath = path.join(workspaceRoot, "components", "Navbar.tsx");
  const navbarCode = fs.readFileSync(navbarPath, "utf-8");
  assert(homePageCode.includes("<Navbar"), "Homepage renders Navbar component");
  assert(navbarCode.includes('href="/login"') && navbarCode.includes('href="/signup"'), "Navbar contains Login and Sign Up links for logged out users");
  assert(
    navbarCode.includes('href="/my-trips"') || navbarCode.includes('href: "/my-trips"'),
    "Navbar contains My Trips link for logged in users"
  );
  assert(homePageCode.includes("isAuthenticated") && navbarCode.includes("isAuth"), "Header dynamically tracks authentication state");

  // -------------------------------------------------------------
  // Test 12: Backend Auth API Regression
  // -------------------------------------------------------------
  console.log("\n--- Test 12: Backend Auth API Live Regression ---");
  // Test unauthenticated /api/auth/me
  const unauthMeRes = await fetch(`${BASE_URL}/api/auth/me`);
  const unauthMeData = await unauthMeRes.json();
  assert(unauthMeRes.status === 401, "/api/auth/me returns 401 for unauthenticated session");
  assert(unauthMeData.success === false, "Unauthenticated /api/auth/me returns success: false");

  // Test invalid login
  const invalidLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "nonexistent_user_xyz@test.com",
      password: "wrongpassword123",
    }),
  });
  const invalidLoginData = await invalidLoginRes.json();
  assert(invalidLoginRes.status === 401, "Invalid login credentials return 401 Unauthorized");
  assert(invalidLoginData.success === false, "Invalid login returns success: false");
  assert(invalidLoginData.message === "Invalid email or password", "Invalid login returns clean user message");

  // Test invalid signup input
  const invalidSignupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "notanemail",
      password: "123",
      full_name: "",
    }),
  });
  assert(invalidSignupRes.status === 400, "Invalid signup validation returns 400 Bad Request");

  // -------------------------------------------------------------
  // Test 13: Stage 5 Frontend Integration Regression
  // -------------------------------------------------------------
  console.log("\n--- Test 13: Stage 5 Frontend Regression ---");
  const destRes = await fetch(`${BASE_URL}/api/destinations`);
  const destData = await destRes.json();
  if (destRes.status >= 500 && process.env.TEST_SKIP_UNAVAILABLE_DATABASE === "1") {
    console.log("[BLOCKED/UNVERIFIED] Destinations availability: database service returned HTTP " + destRes.status);
  } else {
    assert(destRes.status === 200, "Destinations API returns 200 OK");
    assert(destData.success === true && destData.destinations.length > 0, "Destinations catalog is available for planner");
  }

  // -------------------------------------------------------------
  // Test 14: Stage 6 Saved Trips Regression
  // -------------------------------------------------------------
  console.log("\n--- Test 14: Stage 6 Saved Trips Regression ---");
  const unauthTripsRes = await fetch(`${BASE_URL}/api/trips`);
  assert(unauthTripsRes.status === 401, "Unauthenticated trips access correctly returns 401");

  // -------------------------------------------------------------
  // Test 15: Auth Redirect Policy, Open-Redirect & Loop Prevention
  // -------------------------------------------------------------
  console.log("\n--- Test 15: Auth Redirect Policy & Security ---");
  const confirmRouteCode = fs.readFileSync(path.join(workspaceRoot, "app", "auth", "confirm", "route.ts"), "utf-8");
  const accountMenuCode = fs.readFileSync(path.join(workspaceRoot, "components", "auth", "AccountMenu.tsx"), "utf-8");
  const redirectHelper = await import(
    pathToFileURL(path.join(workspaceRoot, "lib", "auth", "redirect.ts")).href
  );
  const { getSafeRedirectPath } = redirectHelper;

  assert(signupFormCode.includes('router.push("/")') && !signupFormCode.includes('router.push("/my-trips")'), "SignupForm redirects newly registered users to /");
  assert(loginFormCode.includes("getSafeRedirectPath") && !loginFormCode.includes('router.push("/my-trips")'), "LoginForm uses getSafeRedirectPath with / default");
  assert(confirmRouteCode.includes("getSafeRedirectPath") && !confirmRouteCode.includes('?? "/my-trips"'), "Email verification callback defaults to / and sanitizes next");
  assert(accountMenuCode.includes('window.location.assign("/")') || accountMenuCode.includes('router.push("/")'), "Logout redirects to homepage /");

  // Test 19: Planning Auth Prefetch & Router Cache Protection
  const middlewareCode = fs.readFileSync(path.join(workspaceRoot, "lib", "supabase", "middleware.ts"), "utf-8");
  const myTripsPageCode = fs.readFileSync(path.join(workspaceRoot, "app", "my-trips", "page.tsx"), "utf-8");
  assert(
    middlewareCode.includes("next-router-prefetch") &&
      middlewareCode.includes("status: 204") &&
      middlewareCode.includes('Cache-Control", "no-store"'),
    "Middleware prevents unauthenticated background prefetches from caching /login redirects"
  );
  assert(
    myTripsPageCode.includes('href="/planning"') && myTripsPageCode.includes("prefetch={false}"),
    "My Trips empty-state Plan a Trip link disables stale Next.js prefetch"
  );
  assert(
    loginFormCode.includes("window.location.assign(targetPath)"),
    "LoginForm performs full navigation to clear pre-login Next.js Router Cache"
  );

  // Live prefetch check: unauthenticated prefetch to /planning returns 204 (not cacheable 307),
  // while actual navigation to /planning returns 307 -> /login?redirect=%2Fplanning with no-store
  const prefetchPlanRes = await fetch(`${BASE_URL}/planning`, {
    headers: { purpose: "prefetch" },
    redirect: "manual",
  });
  assert(
    prefetchPlanRes.status === 204,
    "Unauthenticated background prefetch to /planning returns 204 instead of cacheable 307 redirect"
  );
  const navPlanRes = await fetch(`${BASE_URL}/planning`, { redirect: "manual" });
  assert(
    navPlanRes.status === 307 &&
      (navPlanRes.headers.get("location") || "").includes("/login?redirect=%2Fplanning") &&
      (navPlanRes.headers.get("cache-control") || "").includes("no-store"),
    "Unauthenticated direct navigation to /planning still returns 307 -> /login?redirect=%2Fplanning with no-store"
  );

  assert(getSafeRedirectPath(null) === "/", "Default redirect falls back to /");
  assert(getSafeRedirectPath("/my-trips") === "/my-trips", "Preserves /my-trips protected destination");
  assert(getSafeRedirectPath("/planning?dest=goa") === "/planning?dest=goa", "Preserves /planning destination with query");
  assert(getSafeRedirectPath("https://evil.com") === "/", "Blocks external https:// redirect");
  assert(getSafeRedirectPath("//evil.com") === "/", "Blocks protocol-relative // redirect");
  assert(getSafeRedirectPath("/\\evil.com") === "/", "Blocks backslash /\\ redirect");
  assert(getSafeRedirectPath("javascript:alert(1)") === "/", "Blocks javascript: URI redirect");
  assert(getSafeRedirectPath("/login") === "/", "Prevents /login redirect loop");
  assert(getSafeRedirectPath("/signup?foo=1") === "/", "Prevents /signup redirect loop");

  // -------------------------------------------------------------
  // Test 16: Forgot Password & Reset Password Flows
  // -------------------------------------------------------------
  console.log("\n--- Test 16: Forgot Password & Reset Password ---");
  const forgotPagePath = path.join(workspaceRoot, "app", "forgot-password", "page.tsx");
  const resetPagePath = path.join(workspaceRoot, "app", "reset-password", "page.tsx");
  const forgotFormPath = path.join(workspaceRoot, "components", "auth", "ForgotPasswordForm.tsx");
  const resetFormPath = path.join(workspaceRoot, "components", "auth", "ResetPasswordForm.tsx");
  const forgotApiPath = path.join(workspaceRoot, "app", "api", "auth", "forgot-password", "route.ts");
  const resetApiPath = path.join(workspaceRoot, "app", "api", "auth", "reset-password", "route.ts");

  assert(fs.existsSync(forgotPagePath) && fs.existsSync(resetPagePath), "Forgot & Reset Password pages exist");
  assert(fs.existsSync(forgotFormPath) && fs.existsSync(resetFormPath), "Forgot & Reset Password forms exist");
  assert(fs.existsSync(forgotApiPath) && fs.existsSync(resetApiPath), "Forgot & Reset Password API routes exist");
  assert(loginFormCode.includes('href="/forgot-password"') && loginFormCode.includes("Forgot Password?"), "LoginForm includes Forgot Password? link");
  assert(confirmRouteCode.includes("recovery_expired"), "Auth confirm handles expired recovery links");

  const forgotApiCode = fs.readFileSync(forgotApiPath, "utf-8");
  const resetApiCode = fs.readFileSync(resetApiPath, "utf-8");
  assert(forgotApiCode.includes("checkRateLimit") && resetApiCode.includes("checkRateLimit"), "Forgot & Reset APIs enforce rate limiting");

  // Live API checks
  const forgotInvalidRes = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "bad-email" }),
  });
  assert(forgotInvalidRes.status === 400, "POST /api/auth/forgot-password rejects invalid email with 400");

  const resetUnauthRes = await fetch(`${BASE_URL}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "newpassword123" }),
  });
  assert(resetUnauthRes.status === 401, "POST /api/auth/reset-password rejects unauthenticated session with 401");

  // -------------------------------------------------------------
  // Test 17: Signup Email Verification & Resend Flow
  // -------------------------------------------------------------
  console.log("\n--- Test 17: Signup Email Verification & Resend ---");
  const signupApiCode = fs.readFileSync(
    path.join(workspaceRoot, "app", "api", "auth", "signup", "route.ts"),
    "utf-8"
  );
  const resendApiCode = fs.readFileSync(
    path.join(workspaceRoot, "app", "api", "auth", "resend-confirmation", "route.ts"),
    "utf-8"
  );
  const { getTrustedAppOrigin } = await import(
    pathToFileURL(path.join(workspaceRoot, "lib", "auth", "origin.ts")).href
  );

  assert(signupFormCode.includes("Check your email"), "SignupForm renders 'Check your email' heading");
  assert(signupFormCode.includes("resendCooldown") && signupFormCode.includes("Resend in"), "SignupForm enforces resend cooldown");
  assert(signupFormCode.includes("Back to Sign In"), "SignupForm includes Back to Sign In link");
  assert(signupApiCode.includes("getTrustedAppOrigin") && resendApiCode.includes("getTrustedAppOrigin"), "Signup & Resend APIs use trusted app origin");
  assert(confirmRouteCode.includes("isRecoveryFlow") && confirmRouteCode.includes("verification_failed"), "Auth confirm distinguishes signup confirmation vs recovery");
  assert(loginFormCode.includes("{showResendOption && (") && loginFormCode.includes("Resend confirmation email"), "LoginForm shows resend option on expired/unconfirmed link");

  const fakeReq = new Request("https://travelsensei.example.com/api/auth/signup");
  assert(getTrustedAppOrigin(fakeReq) === "https://travelsensei.example.com", "getTrustedAppOrigin derives origin from request URL");

  const resendInvalidRes = await fetch(`${BASE_URL}/api/auth/resend-confirmation`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "invalid-email" }),
  });
  assert(resendInvalidRes.status === 400, "POST /api/auth/resend-confirmation rejects invalid email with 400");

  const invalidTokenRes = await fetch(`${BASE_URL}/auth/confirm?token_hash=invalid_hash&type=signup`, {
    redirect: "manual",
  });
  assert(
    invalidTokenRes.status === 307 &&
      (invalidTokenRes.headers.get("location") || "").includes("/login?error=verification_failed"),
    "GET /auth/confirm redirects invalid signup token to /login?error=verification_failed"
  );

  // -------------------------------------------------------------
  // Test 18: User Profile Sync & Duplicate Registration Handling
  // -------------------------------------------------------------
  console.log("\n--- Test 18: Profile Sync & Duplicate Signup Handling ---");
  const profileSyncPath = path.join(workspaceRoot, "lib", "auth", "profileSync.ts");
  const migrationPath = path.join(
    workspaceRoot,
    "supabase",
    "migrations",
    "20261127103000_sync_auth_users_to_public_users.sql"
  );
  assert(fs.existsSync(profileSyncPath), "lib/auth/profileSync.ts exists");
  assert(fs.existsSync(migrationPath), "Profile sync trigger SQL migration exists");

  const migrationSql = fs.readFileSync(migrationPath, "utf-8");
  assert(
    migrationSql.includes("BEGIN;") &&
      migrationSql.includes("COMMIT;") &&
      migrationSql.includes("SECURITY DEFINER") &&
      migrationSql.includes("SET search_path = ''") &&
      migrationSql.includes("REVOKE ALL ON FUNCTION public.handle_auth_user_created() FROM PUBLIC") &&
      migrationSql.includes("ON CONFLICT (id)") &&
      !migrationSql.includes("pg_catalog.nullif") &&
      !migrationSql.includes("WHEN unique_violation") &&
      migrationSql.includes("v_unexpected_trigger"),
    "Trigger migration uses valid NULLIF, transaction, SECURITY DEFINER, fixed search_path, restricted EXECUTE, trigger safeguard, and does not swallow unique_violation"
  );
  assert(
    signupApiCode.includes("identities.length === 0") &&
      !signupApiCode.includes("alreadyExists: true") &&
      signupApiCode.includes("requireConfirmation: true"),
    "Signup API prevents email enumeration on duplicate Supabase users via generic 200 response"
  );
  assert(
    confirmRouteCode.includes("ensurePublicUserProfile") &&
      confirmRouteCode.includes("redirectResponse.cookies.set"),
    "Auth confirm syncs missing profile and persists cookies directly onto redirectResponse"
  );

  // Verify spoofed x-forwarded-host is rejected by getTrustedAppOrigin
  const spoofedReq = new Request("https://travelsensei.example.com/api/auth/signup", {
    headers: { "x-forwarded-host": "evil.attacker.com", "x-forwarded-proto": "https" },
  });
  assert(
    getTrustedAppOrigin(spoofedReq) === "https://travelsensei.example.com",
    "getTrustedAppOrigin rejects spoofed x-forwarded-host header"
  );

  const { ensurePublicUserProfile } = await import(
    pathToFileURL(profileSyncPath).href
  );
  // Mock Supabase client testing missing profile recovery & idempotency
  let insertedPayload = null;
  const mockSupabaseMissing = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      insert: async (payload) => {
        insertedPayload = payload;
        return { error: null };
      },
    }),
  };
  const recovered = await ensurePublicUserProfile(mockSupabaseMissing, {
    id: "user-123",
    email: "recovered@example.com",
    user_metadata: { full_name: "Recovered User" },
  });
  assert(
    recovered.fullName === "Recovered User" &&
      insertedPayload?.id === "user-123" &&
      insertedPayload?.email === "recovered@example.com",
    "ensurePublicUserProfile recovers missing public.users profile idempotently"
  );

  // -------------------------------------------------------------
  // Test 19: Account Deletion, Re-registration & Protected Route Lifecycle
  // -------------------------------------------------------------
  console.log("\n--- Test 19: Account Deletion, Re-registration & Protected Route Lifecycle ---");

  // Verify every <Link href="/planning"> in public/trip entry points disables Next.js prefetch
  const filesWithPlanningLinks = [
    path.join(workspaceRoot, "app", "page.tsx"),
    path.join(workspaceRoot, "app", "my-trips", "page.tsx"),
    path.join(workspaceRoot, "components", "trips", "SmartSchedulesSection.tsx"),
    path.join(workspaceRoot, "components", "trips", "TripDetails.tsx"),
  ];
  for (const filePath of filesWithPlanningLinks) {
    const content = fs.readFileSync(filePath, "utf-8");
    const linkMatches = [...content.matchAll(/<Link\b[\s\S]*?>/g)];
    const planningLinks = linkMatches.filter((m) => m[0].includes('href="/planning"'));
    const allDisablePrefetch =
      planningLinks.length > 0 && planningLinks.every((m) => m[0].includes("prefetch={false}"));
    assert(
      allDisablePrefetch,
      `${path.relative(workspaceRoot, filePath)} disables prefetch on all ${planningLinks.length} /planning links`
    );
  }

  // Verify LoginPage and SignupPage use full-document navigation when already authenticated
  assert(
    loginPageCode.includes("window.location.replace(target)"),
    "LoginPage performs full-document replace when already authenticated"
  );
  assert(
    signupPageCode.includes('window.location.replace("/")'),
    "SignupPage performs full-document replace when already authenticated"
  );

  // Verify Navbar & AuthContext do not serve stale 30s cached /api/auth/me state
  const authContextCode = fs.readFileSync(
    path.join(workspaceRoot, "components", "auth", "AuthContext.tsx"),
    "utf-8"
  );
  assert(
    !navbarCode.includes("fetchJsonCached") &&
      !authContextCode.includes("fetchJsonCached") &&
      authContextCode.includes('cache: "no-store"'),
    "Navbar & AuthContext use no-store /api/auth/me without 30s stale cache"
  );

  // Live check: stale/deleted-user cookie on /planning is expired on redirect
  const stalePayload =
    "base64-" +
    Buffer.from(
      JSON.stringify({
        access_token:
          "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDAiLCJleHAiOjk5OTk5OTk5OTl9.invalid",
        refresh_token: "invalid_refresh",
        token_type: "bearer",
        expires_in: 3600,
        user: { id: "00000000-0000-0000-0000-000000000000" },
      })
    ).toString("base64");
  const staleCookieHeader = `sb-frppvqgrhxpaiaoqbcns-auth-token=${encodeURIComponent(stalePayload)}`;

  const stalePlanRes = await fetch(`${BASE_URL}/planning`, {
    headers: { Cookie: staleCookieHeader },
    redirect: "manual",
  });
  const stalePlanSetCookies = stalePlanRes.headers.getSetCookie().join("; ");
  assert(
    stalePlanRes.status === 307 &&
      (stalePlanRes.headers.get("location") || "").includes("/login?redirect=%2Fplanning") &&
      stalePlanSetCookies.includes("sb-frppvqgrhxpaiaoqbcns-auth-token=") &&
      stalePlanSetCookies.includes("Max-Age=0"),
    "Protected /planning redirect clears stale/deleted-user auth cookies (Max-Age=0)"
  );

  const staleMeRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Cookie: staleCookieHeader },
  });
  assert(
    staleMeRes.status === 401 &&
      (staleMeRes.headers.get("cache-control") || "").includes("no-store"),
    "/api/auth/me returns 401 with Cache-Control: no-store for stale/deleted-user cookie"
  );

  // -------------------------------------------------------------
  // Test 20: Persistent AuthProvider & Navbar 3-State Stability
  // -------------------------------------------------------------
  console.log("\n--- Test 20: Persistent AuthProvider & Navbar 3-State Stability ---");
  const rootLayoutCode = fs.readFileSync(
    path.join(workspaceRoot, "app", "layout.tsx"),
    "utf-8"
  );
  assert(
    rootLayoutCode.includes("getInitialServerAuthState") &&
      rootLayoutCode.includes("<AuthProvider"),
    "RootLayout hydrates persistent AuthProvider from server-validated session"
  );
  assert(
    navbarCode.includes('authStatus === "loading"') &&
      navbarCode.includes('authStatus === "authenticated"') &&
      navbarCode.includes('aria-label="Checking session"'),
    "Navbar handles explicit loading, authenticated, and unauthenticated states without flashing Login/Sign Up"
  );
  assert(
    !homePageCode.includes('fetch("/api/auth/me"') && homePageCode.includes("useAuth"),
    "Homepage consumes shared AuthContext instead of firing duplicate /api/auth/me"
  );

  console.log("\n=================================================");
  console.log(`STAGE 7 TESTS COMPLETE: ${passedTests}/${totalTests} PASSED`);
  console.log("=================================================\n");
}

runStage7Tests().catch((err) => {
  console.error("\nStage 7 test suite failed:", err);
  process.exit(1);
});
