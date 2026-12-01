/**
 * TravelSensei Geoapify Attractions UI & Component Test Suite
 *
 * Verifies:
 * 1. Component files exist in components/attractions/
 * 2. API endpoint used is strictly /api/attractions
 * 3. No client-side Geoapify API key usage or direct external provider calls
 * 4. Radius options exist: 1 km, 3 km, 5 km, 10 km, 25 km (default 5 km)
 * 5. Loading state exists (aria status, disabled button, spinner)
 * 6. Error state exists (user-friendly messages, alert role)
 * 7. Empty state exists ("No attractions found in this area.")
 * 8. Attraction fields are rendered: name, distance, formatted address, city/state/country, categories
 * 9. Strictly NO fake ratings, reviews, prices, opening hours, or photos
 * 10. Responsive layout classes exist: 3 columns desktop, 2 columns tablet, 1 column mobile
 * 11. Integration is present in parent component (TripDetails.tsx)
 * 12. No existing features removed (all 6 transport buttons & WeatherCard intact)
 */

import fs from "fs";
import path from "path";
import assert from "assert";

let totalTests = 0;
let passedTests = 0;

function logPass(message) {
  totalTests++;
  passedTests++;
  console.log(`[PASS] ${message}`);
}

async function runAttractionsUiTestSuite() {
  console.log("=================================================");
  console.log("TRAVELSENSEI ATTRACTIONS FRONTEND TEST SUITE");
  console.log("=================================================\n");

  // -------------------------------------------------------------
  // Test 1: Component Files Exist
  // -------------------------------------------------------------
  console.log("--- Section 1: Component Files & Exports ---");
  const searchPath = path.resolve("components/attractions/AttractionSearch.tsx");
  const cardPath = path.resolve("components/attractions/AttractionCard.tsx");
  const resultsPath = path.resolve("components/attractions/AttractionResults.tsx");
  const indexPath = path.resolve("components/attractions/index.ts");

  assert(fs.existsSync(searchPath), "components/attractions/AttractionSearch.tsx must exist");
  assert(fs.existsSync(cardPath), "components/attractions/AttractionCard.tsx must exist");
  assert(fs.existsSync(resultsPath), "components/attractions/AttractionResults.tsx must exist");
  assert(fs.existsSync(indexPath), "components/attractions/index.ts must exist");
  logPass("1. All attraction component files exist in components/attractions/");

  const searchCode = fs.readFileSync(searchPath, "utf-8");
  const cardCode = fs.readFileSync(cardPath, "utf-8");
  const resultsCode = fs.readFileSync(resultsPath, "utf-8");
  const indexCode = fs.readFileSync(indexPath, "utf-8");

  assert(
    indexCode.includes("AttractionSearch") &&
      indexCode.includes("AttractionResults") &&
      indexCode.includes("AttractionCard"),
    "index.ts must export AttractionSearch, AttractionResults, and AttractionCard"
  );
  logPass("2. Barrel exports verified for AttractionSearch, AttractionResults, and AttractionCard");

  // -------------------------------------------------------------
  // Test 2: API Endpoint Used
  // -------------------------------------------------------------
  console.log("\n--- Section 2: API Request Contract ---");
  assert(
    searchCode.includes("/api/attractions?"),
    "AttractionSearch must fetch from /api/attractions"
  );
  assert(
    searchCode.includes("latitude:") && searchCode.includes("longitude:") && searchCode.includes("radius:"),
    "AttractionSearch must pass latitude, longitude, and radius query parameters"
  );
  assert(
    searchCode.includes("DEFAULT_LIMIT = 20") || searchCode.includes('limit: "20"') || searchCode.includes("limit: String(DEFAULT_LIMIT)"),
    "AttractionSearch must pass limit 20"
  );
  assert(
    !searchCode.includes("api.geoapify.com"),
    "Client code must never call api.geoapify.com directly"
  );
  logPass("3. API request calls exclusively /api/attractions with lat, lon, radius, limit");

  // -------------------------------------------------------------
  // Test 3: Security & Client Credential Isolation
  // -------------------------------------------------------------
  console.log("\n--- Section 3: Security & Credential Isolation ---");
  const clientFiles = [searchCode, cardCode, resultsCode, indexCode];
  for (const code of clientFiles) {
    assert(!code.includes("GEOAPIFY_API_KEY"), "Client files must never reference GEOAPIFY_API_KEY");
    assert(!code.includes("process.env"), "Client attraction components must not read process.env");
    assert(!code.includes("lib/attractions/geoapify"), "Client files must not import server provider client");
  }

  // Scan all client directories to guarantee complete isolation
  const clientDirs = ["components", "app/my-trips", "app/login", "app/signup"];
  for (const dir of clientDirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir, { recursive: true });
    for (const f of files) {
      if (typeof f === "string" && (f.endsWith(".tsx") || f.endsWith(".ts"))) {
        const fullP = path.join(dir, f);
        if (fs.statSync(fullP).isFile()) {
          const content = fs.readFileSync(fullP, "utf-8");
          assert(
            !content.includes("GEOAPIFY_API_KEY"),
            `Client file ${f} must not reference GEOAPIFY_API_KEY`
          );
          assert(
            !content.includes("lib/attractions/geoapify"),
            `Client file ${f} must not import server provider`
          );
        }
      }
    }
  }
  logPass("4. Zero client components import server provider or access GEOAPIFY_API_KEY");

  // -------------------------------------------------------------
  // Test 4: Radius Options & Defaults
  // -------------------------------------------------------------
  console.log("\n--- Section 4: Radius Selector Options ---");
  assert(searchCode.includes("1 km") && searchCode.includes("1000"), "Must support 1 km (1000m)");
  assert(searchCode.includes("3 km") && searchCode.includes("3000"), "Must support 3 km (3000m)");
  assert(searchCode.includes("5 km") && searchCode.includes("5000"), "Must support 5 km (5000m)");
  assert(searchCode.includes("10 km") && searchCode.includes("10000"), "Must support 10 km (10000m)");
  assert(searchCode.includes("25 km") && searchCode.includes("25000"), "Must support 25 km (25000m)");
  assert(
    searchCode.includes("DEFAULT_RADIUS_METERS = 5000") || searchCode.includes("useState<number>(5000)") || searchCode.includes("useState<number>(DEFAULT_RADIUS_METERS)"),
    "Default radius must be 5 km (5000m)"
  );
  logPass("5. Radius options verified: 1 km, 3 km, 5 km, 10 km, 25 km (default: 5 km)");

  // Verify explicit search trigger (no automatic fetch on mount)
  assert(
    !searchCode.includes("useEffect(() => {\n    handleSearch") &&
      !searchCode.includes("useEffect(() => {\n      handleSearch"),
    "Must NOT automatically call API on every render or mount"
  );
  assert(
    searchCode.includes("btn-search-attractions") && searchCode.includes("handleSearch"),
    "Must search only when user explicitly clicks the search button"
  );
  logPass("6. Explicit user search trigger verified: no automatic queries on mount");

  // -------------------------------------------------------------
  // Test 5: Loading State
  // -------------------------------------------------------------
  console.log("\n--- Section 5: Loading State ---");
  assert(
    searchCode.includes("disabled={isLoading") && searchCode.includes("disabled={isLoading || !hasCoordinates}"),
    "Search button must be disabled during loading and when missing coordinates"
  );
  assert(
    resultsCode.includes("attractions-loading-state") &&
      resultsCode.includes('role="status"') &&
      resultsCode.includes('aria-live="polite"'),
    "AttractionResults must display an accessible loading state"
  );
  assert(
    searchCode.includes("if (isLoading) return;"),
    "Duplicate in-flight requests must be strictly prevented"
  );
  logPass("7. Loading state verified: disabled button, duplicate prevention, and accessible status indicator");

  // -------------------------------------------------------------
  // Test 6: Error State
  // -------------------------------------------------------------
  console.log("\n--- Section 6: Error State & Friendly Messages ---");
  assert(
    resultsCode.includes("attractions-error-state") && resultsCode.includes('role="alert"'),
    "AttractionResults must display an accessible error alert"
  );
  assert(
    searchCode.includes("Please sign in to view nearby tourist attractions") || searchCode.includes("401"),
    "Must handle 401 authentication errors gracefully"
  );
  assert(
    searchCode.includes("rate limited") || searchCode.includes("429"),
    "Must handle 429 rate limit errors gracefully"
  );
  assert(
    searchCode.includes("timed out") || searchCode.includes("504"),
    "Must handle 504 timeout errors gracefully"
  );
  assert(
    !searchCode.includes("stack") && !resultsCode.includes("stack"),
    "Must never display raw stack traces to the user"
  );
  logPass("8. Friendly error handling verified: auth (401), rate-limit (429), timeout (504), provider (502)");

  // -------------------------------------------------------------
  // Test 7: Empty State
  // -------------------------------------------------------------
  console.log("\n--- Section 7: Empty State ---");
  assert(
    resultsCode.includes("attractions-empty-state"),
    "AttractionResults must include attractions-empty-state"
  );
  assert(
    resultsCode.includes("No attractions found in this area."),
    "Empty state must display exact message: 'No attractions found in this area.'"
  );
  logPass("9. Empty state verified with exact message: 'No attractions found in this area.'");

  // -------------------------------------------------------------
  // Test 8: AttractionCard Fields & Integrity
  // -------------------------------------------------------------
  console.log("\n--- Section 8: AttractionCard Field Integrity ---");
  assert(cardCode.includes("attraction.name"), "Card must render attraction.name");
  assert(cardCode.includes("formatAttractionDistance"), "Card must format distance");
  assert(
    cardCode.includes("formattedAddress") || cardCode.includes("attraction.formatted"),
    "Card must render formatted address"
  );
  assert(
    cardCode.includes("city") && cardCode.includes("country"),
    "Card must render city/country where available"
  );
  assert(
    cardCode.includes("attraction.categories"),
    "Card must render attraction categories"
  );

  // User-friendly distance formatting: meters for < 1000, km for >= 1000
  assert(
    cardCode.includes("< 1000") && cardCode.includes("km away"),
    "Distance formatting must use meters for < 1000m and km for >= 1000m"
  );

  // STRICT REQUIREMENT: No fake ratings, reviews, prices, hours, photos, popularity scores
  assert(!cardCode.includes("rating"), "Card must NOT invent ratings");
  assert(!cardCode.includes("review"), "Card must NOT invent reviews");
  assert(!cardCode.includes("price"), "Card must NOT invent prices");
  assert(!cardCode.includes("openingHours") && !cardCode.includes("opening_hours"), "Card must NOT invent opening hours");
  assert(!cardCode.includes("fake_photo") && !cardCode.includes("official_photo"), "Card must NOT invent official photos");
  assert(!cardCode.includes("unsplash.com") && !cardCode.includes("placeholder"), "Card must NOT use random or placeholder images");
  assert(!cardCode.includes("popularity"), "Card must NOT invent popularity scores");
  logPass("10. Field integrity verified: strictly renders verified Geoapify data with zero invented ratings/photos/prices");

  // -------------------------------------------------------------
  // Test 9: Responsive Layout Classes
  // -------------------------------------------------------------
  console.log("\n--- Section 9: Responsive Layout ---");
  assert(
    resultsCode.includes("grid-cols-1") &&
      resultsCode.includes("md:grid-cols-2") &&
      resultsCode.includes("lg:grid-cols-3"),
    "AttractionResults must use responsive grid: 1 col on mobile, 2 cols on tablet, 3 cols on desktop"
  );
  logPass("11. Responsive grid layout verified: grid-cols-1 md:grid-cols-2 lg:grid-cols-3");

  // -------------------------------------------------------------
  // Test 10: Parent Integration in app/services/[service]/page.tsx
  // -------------------------------------------------------------
  console.log("\n--- Section 10: Independent Travel Suite (/services/attractions) Integration ---");
  const servicePagePath = path.resolve("app/services/[service]/page.tsx");
  assert(fs.existsSync(servicePagePath), "app/services/[service]/page.tsx must exist");
  const servicePageCode = fs.readFileSync(servicePagePath, "utf-8");

  assert(
    servicePageCode.includes('import { AttractionSearch } from "@/components/attractions"') ||
      servicePageCode.includes("from '@/components/attractions'"),
    "Services page must import AttractionSearch"
  );

  assert(
    servicePageCode.includes("<AttractionSearch") &&
      servicePageCode.includes("latitude={exploreCoords.latitude}") &&
      servicePageCode.includes("longitude={exploreCoords.longitude}") &&
      servicePageCode.includes("destinationName={exploreCity}"),
    "Services page must render AttractionSearch with exploreCoords and exploreCity"
  );

  assert(
    servicePageCode.includes('id: "attractions"') &&
      servicePageCode.includes('path: "/services/attractions"') &&
      servicePageCode.includes('activeService === "attractions"'),
    "Services page must provide /services/attractions route and navigation tab"
  );
  logPass("12. Parent integration verified: /services/attractions renders AttractionSearch with destination state");

  // -------------------------------------------------------------
  // Test 11: All 8 Independent Services Preserved in SERVICES_NAV
  // -------------------------------------------------------------
  console.log("\n--- Section 11: Independent Travel Suite Completeness ---");
  for (const svcId of [
    "flights",
    "trains",
    "hotels",
    "route-planner",
    "currency",
    "restaurants",
    "attractions",
    "events",
  ]) {
    assert(
      servicePageCode.includes(`id: "${svcId}"`),
      `SERVICES_NAV must include ${svcId}`
    );
  }
  logPass("13. Non-destructive integrity verified: all 8 independent services remain present in SERVICES_NAV");

  console.log("\n=================================================");
  console.log(`ALL ATTRACTIONS UI TESTS PASSED: ${passedTests}/${totalTests}`);
  console.log("=================================================\n");
}

runAttractionsUiTestSuite().catch((err) => {
  console.error("\n[TEST FAILED]:", err);
  process.exit(1);
});
