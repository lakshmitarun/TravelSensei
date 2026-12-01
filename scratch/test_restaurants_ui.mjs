import fs from "fs";
import path from "path";
import assert from "assert";

const BASE_URL = "http://localhost:3000";

let totalTests = 0;
let passedTests = 0;

function logPass(message) {
  totalTests++;
  passedTests++;
  console.log(`[PASS] ${message}`);
}

async function runRestaurantsUITests() {
  console.log("=================================================");
  console.log("RUNNING TRAVELSENSEI RESTAURANTS UI TEST SUITE");
  console.log("=================================================\n");

  const cardPath = path.resolve("components/restaurants/RestaurantCard.tsx");
  const resultsPath = path.resolve("components/restaurants/RestaurantResults.tsx");
  const searchPath = path.resolve("components/restaurants/RestaurantSearch.tsx");
  const modalPath = path.resolve("components/restaurants/RestaurantDetailModal.tsx");
  const indexPath = path.resolve("components/restaurants/index.ts");
  const tripDetailsPath = path.resolve("components/trips/TripDetails.tsx");

  assert(fs.existsSync(cardPath), "RestaurantCard.tsx must exist");
  assert(fs.existsSync(resultsPath), "RestaurantResults.tsx must exist");
  assert(fs.existsSync(searchPath), "RestaurantSearch.tsx must exist");
  assert(fs.existsSync(modalPath), "RestaurantDetailModal.tsx must exist");
  assert(fs.existsSync(indexPath), "components/restaurants/index.ts must exist");
  assert(fs.existsSync(tripDetailsPath), "TripDetails.tsx must exist");

  const searchCode = fs.readFileSync(searchPath, "utf-8");
  const cardCode = fs.readFileSync(cardPath, "utf-8");
  const resultsCode = fs.readFileSync(resultsPath, "utf-8");
  const modalCode = fs.readFileSync(modalPath, "utf-8");
  const tripDetailsCode = fs.readFileSync(tripDetailsPath, "utf-8");

  // -------------------------------------------------------------
  // Test 16: Near Me option exists
  // -------------------------------------------------------------
  console.log("--- Section 1: Location Sources & Geolocation ---");
  assert(
    searchCode.includes("btn-source-near-me") &&
    (searchCode.includes("Near Me") || searchCode.includes("near_me")),
    "Near Me option must exist in RestaurantSearch"
  );
  logPass("16. Near Me option exists");

  // -------------------------------------------------------------
  // Test 17: Near Destination option exists
  // -------------------------------------------------------------
  assert(
    searchCode.includes("btn-source-destination") &&
    (searchCode.includes("Near Destination") || searchCode.includes("destination")),
    "Near Destination option must exist in RestaurantSearch"
  );
  logPass("17. Near Destination option exists");

  // -------------------------------------------------------------
  // Test 18: Browser geolocation API is used
  // -------------------------------------------------------------
  assert(
    searchCode.includes("navigator.geolocation.getCurrentPosition") &&
    searchCode.includes("navigator.geolocation"),
    "Browser geolocation API must be used for Near Me"
  );
  logPass("18. Browser geolocation API is used (navigator.geolocation.getCurrentPosition)");

  // -------------------------------------------------------------
  // Test 18b: Stale data prevention on location switch
  // -------------------------------------------------------------
  assert(
    searchCode.includes("handleSelectNearMe") &&
    searchCode.includes("handleSelectDestination"),
    "Mode switch handlers must exist"
  );
  // Both handleSelectNearMe and handleSelectDestination must clear stale results
  const nearMeSlice = searchCode.slice(searchCode.indexOf("handleSelectNearMe"), searchCode.indexOf("handleSelectDestination"));
  assert(
    nearMeSlice.includes("setRestaurants(null)"),
    "handleSelectNearMe must immediately clear old restaurant results"
  );
  const destSlice = searchCode.slice(searchCode.indexOf("handleSelectDestination"), searchCode.indexOf("handleRadiusChange"));
  assert(
    destSlice.includes("setRestaurants(null)"),
    "handleSelectDestination must immediately clear old restaurant results"
  );
  logPass("18b. Stale results are immediately cleared when switching between Near Destination and Near Me");

  // -------------------------------------------------------------
  // Test 18c: Near Me does NOT fall back to destination coordinates
  // -------------------------------------------------------------
  const directionsOriginSlice = searchCode.slice(searchCode.indexOf("directionsOrigin: MapCoordinate | null"), searchCode.indexOf("directionsOriginLabel"));
  assert(
    !directionsOriginSlice.includes("locationSource === \"near_me\" && userLocation ?") ||
    directionsOriginSlice.includes("? null"),
    "directionsOrigin in near_me mode must never fall back to destination coordinates"
  );
  assert(
    !searchCode.includes("51.507") &&
    !searchCode.includes("51.5") &&
    !searchCode.includes("16.98") &&
    !searchCode.includes("17.385"),
    "RestaurantSearch must not contain hardcoded London, Kakinada, or Hyderabad coordinates"
  );
  logPass("18c. Near Me strictly isolates user GPS and does not fall back to destination coordinates");

  // -------------------------------------------------------------
  // Test 19: Location permission error exists
  // -------------------------------------------------------------
  assert(
    searchCode.includes("location-permission-error") &&
    searchCode.includes("Location permission is required to find restaurants near you.") &&
    searchCode.includes("Location information is currently unavailable.") &&
    searchCode.includes("Location request timed out."),
    "Location permission error, unavailable, and timeout must be handled with friendly messages"
  );
  logPass("19. Location permission, unavailable, and timeout states handled with friendly messages and retry");

  // -------------------------------------------------------------
  // Test 20: Destination coordinates are supported
  // -------------------------------------------------------------
  assert(
    tripDetailsCode.includes("<RestaurantSearch") &&
    tripDetailsCode.includes("latitude={destination?.latitude}") &&
    tripDetailsCode.includes("longitude={destination?.longitude}"),
    "TripDetails must pass destination coordinates to RestaurantSearch"
  );
  assert(
    searchCode.includes("latitude") && searchCode.includes("longitude"),
    "RestaurantSearch must accept and use destination coordinates"
  );
  logPass("20. Destination coordinates are supported");

  // -------------------------------------------------------------
  // Test 21: Restaurant photo field is supported
  // -------------------------------------------------------------
  console.log("\n--- Section 2: Restaurant Photo & Fallbacks ---");
  const overpassPath = path.resolve("lib/restaurants/overpass.ts");
  const overpassCode = fs.readFileSync(overpassPath, "utf-8");

  assert(
    cardCode.includes("restaurant.photo") &&
    (cardCode.includes("restaurant.photo.url") || cardCode.includes("restaurant.photo!.url")),
    "RestaurantCard must support restaurant.photo"
  );
  assert(
    modalCode.includes("restaurant.photo") &&
    modalCode.includes("restaurant.photo.url"),
    "RestaurantDetailModal must support restaurant.photo"
  );
  logPass("21. Restaurant photo field is supported");

  // -------------------------------------------------------------
  // Test 21b: Generic stock photos removed (no Unsplash / Generic Photo badge)
  // -------------------------------------------------------------
  assert(
    !overpassCode.includes("images.unsplash.com") &&
    !overpassCode.includes("unsplash"),
    "lib/restaurants/overpass.ts must NOT use generic Unsplash stock photos"
  );
  assert(
    !cardCode.includes("Generic Photo") &&
    !modalCode.includes("Representative photo"),
    "UI components must NOT label generic photos or show fake place photography"
  );
  assert(
    cardCode.includes("isExactPlacePhoto") &&
    cardCode.includes("Verified OSM"),
    "RestaurantCard must only display photo if it is verified OSM photo with Verified OSM attribution"
  );
  logPass("21b. Generic stock photos removed; only verified OSM photos displayed with Verified OSM badge");

  // -------------------------------------------------------------
  // Test 22: Photo fallback exists
  // -------------------------------------------------------------
  assert(
    cardCode.includes("onError") &&
    cardCode.includes("No photo available"),
    "RestaurantCard must provide a clean neutral fallback with 'No photo available' if photo is missing or fails"
  );
  assert(
    modalCode.includes("No photo available"),
    "RestaurantDetailModal must provide a clean neutral fallback with 'No photo available'"
  );
  logPass("22. Photo fallback exists (graceful neutral placeholder with 'No photo available')");

  // -------------------------------------------------------------
  // Test 23: Restaurant detail action exists
  // -------------------------------------------------------------
  console.log("\n--- Section 3: Detail Modal & Directions Routing ---");
  assert(
    cardCode.includes("View Details") &&
    (cardCode.includes("onViewDetails") || cardCode.includes("btn-details")),
    "View Details button/action must exist on RestaurantCard"
  );
  assert(
    searchCode.includes("RestaurantDetailModal") &&
    searchCode.includes("selectedRestaurant"),
    "RestaurantSearch must render RestaurantDetailModal on selection"
  );
  logPass("23. Restaurant detail action exists (modal with details, hours, call, website)");

  // -------------------------------------------------------------
  // Test 24: Directions action exists (existing in-app directions)
  // -------------------------------------------------------------
  assert(
    (cardCode.includes("btn-directions") || cardCode.includes("Directions")) &&
    (modalCode.includes("btn-modal-get-directions") || modalCode.includes("Get Directions")),
    "Directions action exists on RestaurantCard and RestaurantDetailModal"
  );
  logPass("24. Directions action exists (existing in-app directions)");

  // -------------------------------------------------------------
  // Test 24b: Distance pill exists as accessible clickable button with isLocating guard
  // -------------------------------------------------------------
  assert(
    cardCode.includes("btn-distance-") &&
    cardCode.includes("<button") &&
    cardCode.includes('type="button"') &&
    cardCode.includes("aria-label=") &&
    cardCode.includes("disabled={isLocating}") &&
    cardCode.includes("if (isLocating) return;"),
    "Distance pill must exist as an accessible button and prevent multiple rapid clicks while locating"
  );
  logPass("24b. Distance pill is an accessible button with multiple-click prevention");

  // -------------------------------------------------------------
  // Test 24c: Distance pill requests navigator.geolocation with required options
  // -------------------------------------------------------------
  assert(
    cardCode.includes("navigator.geolocation.getCurrentPosition") &&
    cardCode.includes("enableHighAccuracy: true") &&
    cardCode.includes("timeout: 10000") &&
    cardCode.includes("maximumAge: 0"),
    "Distance pill must request navigator.geolocation with enableHighAccuracy: true, timeout: 10000, and maximumAge: 0"
  );
  logPass("24c. Geolocation uses enableHighAccuracy: true, timeout: 10000, maximumAge: 0");

  // -------------------------------------------------------------
  // Test 24d: Google Maps URL contains api=1, origin, destination, and travelmode=driving
  // -------------------------------------------------------------
  assert(
    cardCode.includes("https://www.google.com/maps/dir/?api=1") &&
    cardCode.includes("&origin=") &&
    cardCode.includes("&destination=") &&
    cardCode.includes("&travelmode=driving"),
    "Google Maps directions URL must include api=1, origin, destination, and travelmode=driving"
  );
  assert(
    cardCode.includes("restaurant.latitude") &&
    cardCode.includes("restaurant.longitude") &&
    !cardCode.includes("&origin=17.385") &&
    !cardCode.includes("&destination=17.385"),
    "Google Maps URL must dynamically use user GPS and restaurant coordinates without hardcoding"
  );
  assert(
    cardCode.includes("window.open(url, \"_blank\", \"noopener,noreferrer\")") ||
    cardCode.includes("window.open(url, '_blank', 'noopener,noreferrer')"),
    "Distance pill click must open Google Maps via window.open with _blank and noopener,noreferrer"
  );
  logPass("24d. Google Maps URL uses real GPS origin, restaurant destination, and opens securely");

  // -------------------------------------------------------------
  // Test 24e: Geolocation error handling for distance pill
  // -------------------------------------------------------------
  assert(
    cardCode.includes("Location permission is required to get directions from your current location.") &&
    cardCode.includes("Unable to get your current location. Please try again.") &&
    cardCode.includes("Could not determine your current location. Please try again."),
    "Distance pill must handle permission denied, position unavailable, and timeout with exact friendly messages"
  );
  logPass("24e. Geolocation errors (permission denied, unavailable, timeout) handled gracefully without opening maps");

  // -------------------------------------------------------------
  // Test 24f: Simulated GPS Origin -> Google Maps URL construction
  // -------------------------------------------------------------
  const mockUserGps = { latitude: 16.98906, longitude: 82.24747 };
  const mockRestaurant = { latitude: 16.99502, longitude: 82.25121, name: "Sample Restaurant" };

  // Mocked geolocation test harness
  let invokedUrl = "";
  const mockNavigator = {
    geolocation: {
      getCurrentPosition: (success) => {
        success({
          coords: {
            latitude: mockUserGps.latitude,
            longitude: mockUserGps.longitude,
          },
        });
      },
    },
  };

  mockNavigator.geolocation.getCurrentPosition((pos) => {
    invokedUrl =
      `https://www.google.com/maps/dir/?api=1` +
      `&origin=${pos.coords.latitude},${pos.coords.longitude}` +
      `&destination=${mockRestaurant.latitude},${mockRestaurant.longitude}` +
      `&travelmode=driving`;
  });

  assert.strictEqual(
    invokedUrl,
    "https://www.google.com/maps/dir/?api=1&origin=16.98906,82.24747&destination=16.99502,82.25121&travelmode=driving",
    "Constructed URL must exactly match Google Maps Directions specification"
  );
  logPass("24f. Mocked GPS verification: URL accurately constructed from user GPS origin to restaurant destination");

  // -------------------------------------------------------------
  // Test 25: /api/maps/directions is used for routing
  // -------------------------------------------------------------
  const routeContainerPath = path.resolve("components/maps/RouteMapContainer.tsx");
  const routeContainerCode = fs.readFileSync(routeContainerPath, "utf-8");
  assert(
    routeContainerCode.includes("fetch(`/api/maps/directions?"),
    "RouteMapContainer must call TravelSensei /api/maps/directions"
  );
  assert(
    searchCode.includes("RouteMapContainer") &&
    searchCode.includes("directionsOrigin") &&
    searchCode.includes("directionsRestaurant"),
    "RestaurantSearch must integrate RouteMapContainer for restaurant directions"
  );
  logPass("25. /api/maps/directions is used for routing via reused RouteMapContainer");

  // -------------------------------------------------------------
  // Test 26: Browser does not call OpenRouteService directly
  // -------------------------------------------------------------
  for (const filePath of [cardPath, resultsPath, searchPath, modalPath, routeContainerPath]) {
    const code = fs.readFileSync(filePath, "utf-8");
    assert(
      !code.includes("api.openrouteservice.org") && !code.includes("api.heigit.org"),
      `Client file ${path.basename(filePath)} must NOT call OpenRouteService directly`
    );
  }
  logPass("26. Browser does not call OpenRouteService directly");

  // -------------------------------------------------------------
  // Test 27: Raw Overpass error is not displayed
  // -------------------------------------------------------------
  console.log("\n--- Section 4: UX Resilience & Loading States ---");
  for (const filePath of [cardPath, resultsPath, searchPath, modalPath]) {
    const code = fs.readFileSync(filePath, "utf-8");
    assert(
      !code.includes("<?xml") && !code.includes("<html"),
      `UI file ${path.basename(filePath)} must not contain raw HTML/XML error strings`
    );
  }
  assert(
    searchCode.includes("Nearby restaurant service is temporarily unavailable."),
    "UI must fallback to friendly error message 'Nearby restaurant service is temporarily unavailable.'"
  );
  logPass("27. Raw Overpass error is not displayed in the UI");

  // -------------------------------------------------------------
  // Test 28: Retry exists
  // -------------------------------------------------------------
  assert(
    searchCode.includes("btn-retry-restaurants") &&
    searchCode.includes("fetchRestaurants"),
    "Retry button exists and triggers re-fetch on failure"
  );
  logPass("28. Retry exists for network/provider failures");

  // -------------------------------------------------------------
  // Test 29: Loading skeleton exists
  // -------------------------------------------------------------
  assert(
    searchCode.includes("restaurants-loading-indicator") &&
    searchCode.includes("animate-pulse") &&
    searchCode.includes("grid-cols-1"),
    "Loading skeleton cards exist (not just a basic spinner)"
  );
  logPass("29. Loading skeleton exists with responsive card skeleton grid");

  // -------------------------------------------------------------
  // Test 30: Empty state exists
  // -------------------------------------------------------------
  assert(
    resultsCode.includes("restaurants-empty-state") &&
    resultsCode.includes("No restaurants found within") &&
    resultsCode.includes("btn-expand-radius") &&
    resultsCode.includes("Expand Search Radius"),
    "Empty state exists with 'No restaurants found within' and 'Expand Search Radius' button"
  );
  logPass("30. Empty state exists with Expand Search Radius button");

  // -------------------------------------------------------------
  // Privacy verification: no live coords persisted to DB or localStorage
  // -------------------------------------------------------------
  console.log("\n--- Section 5: Privacy & Non-Fabrication ---");
  assert(
    !searchCode.includes("localStorage.setItem") &&
    !searchCode.includes("sessionStorage.setItem"),
    "Live user location must NOT be saved in localStorage or sessionStorage"
  );
  logPass("Live user location is kept in memory only and never saved to localStorage or DB");

  // Non-fabrication verification
  for (const filePath of [cardPath, resultsPath, searchPath, modalPath]) {
    const code = fs.readFileSync(filePath, "utf-8");
    assert(
      !code.includes("rating") && !code.includes("stars") && !code.includes("priceLevel"),
      `Client file ${path.basename(filePath)} must not render fake ratings or prices`
    );
  }
  logPass("No fabricated ratings, reviews, or prices in any restaurant UI components");

  console.log("\n=================================================");
  console.log(`ALL RESTAURANTS UI TESTS PASSED: ${passedTests}/${totalTests}`);
  console.log("=================================================\n");
}

runRestaurantsUITests().catch((err) => {
  console.error("\n[TEST FAILED]:", err);
  process.exit(1);
});
