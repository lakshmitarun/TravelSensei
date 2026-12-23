import fs from "fs";
import path from "path";
import assert from "assert";

console.log("==================================================");
console.log("RUNNING TRAVELSENSEI TRIP DETAILS UI VERIFICATION");
console.log("==================================================\n");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`✗ FAIL: ${name}`);
    console.error(`  Error: ${err.message}`);
    failed++;
  }
}

const tripDetailsPath = path.resolve("components/trips/TripDetails.tsx");
const tripDetailsPagePath = path.resolve("app/my-trips/[tripId]/page.tsx");

const tripDetailsContent = fs.readFileSync(tripDetailsPath, "utf-8");
const tripDetailsPageContent = fs.readFileSync(tripDetailsPagePath, "utf-8");
const navbarContent = fs.readFileSync(path.resolve("components/Navbar.tsx"), "utf-8");

// 1. Header Rendering Test
test("1. Header rendering with TravelSensei branding and Account/Auth menu", () => {
  assert(tripDetailsPageContent.includes("<Navbar"), "Trip details must use the shared Navbar");
  assert(navbarContent.includes("TravelSenseiLogo"), "Shared header should render TravelSenseiLogo");
  assert(navbarContent.includes("AccountMenu"), "Shared header should render AccountMenu for authenticated users");
  assert(tripDetailsPageContent.includes('href="/my-trips"'), "Header should have link to My Trips");
});

// 2. Back to Home Navigation
test("2. Home and Back to My Trips navigation are present", () => {
  assert(tripDetailsPageContent.includes('href="/"'), "Should link to Home ('/')");
  assert(tripDetailsPageContent.includes("Back to My Trips"), "Should display the back-to-trips label");
  assert(tripDetailsPageContent.includes("arrow_back"), "Should render back arrow icon");
});

// 3. Main Trip Content Container (Rectangle from Sketch)
test("3. Main centered Trip Content container without giant photo hero", () => {
  assert(tripDetailsContent.includes("bg-surface-container-lowest"), "Content container should use clean surface container styling");
  assert(tripDetailsContent.includes("rounded-2xl") || tripDetailsContent.includes("rounded-3xl"), "Content container should have rounded corners");
  assert(tripDetailsContent.includes("shadow-xl"), "Content container should have clean shadow elevation");
  assert(!tripDetailsContent.includes("min-h-[440px]"), "Oversized photo hero min-height must be removed");
  assert(!tripDetailsContent.includes("min-h-[340px]"), "Oversized photo hero min-height must be removed");
});

// 4. Destination Information Rendering
test("4. Destination details and metrics bar display accurately", () => {
  assert(tripDetailsContent.includes("{destName}"), "Container should display destination name");
  assert(tripDetailsContent.includes("{destLocation}"), "Container should display destination location/country");
  assert(tripDetailsContent.includes("Travel Date"), "Container should display travel date metric");
  assert(tripDetailsContent.includes("Duration"), "Container should display planned duration metric");
  assert(tripDetailsContent.includes("Estimated Budget") || tripDetailsContent.includes("Budget"), "Container should display budget metric");
  assert(tripDetailsContent.includes("Status"), "Container should display trip status");
});

// 5. Stay / Hotels Section Action
test("5. Stay / Hotels section and action is clearly represented", () => {
  assert(tripDetailsContent.includes("Hotel Search & Stays") && tripDetailsContent.includes('activeTransport === "hotels"'), "Hotels must have a selectable labeled panel");
  assert(tripDetailsContent.includes("HotelSearchWidget") && tripDetailsContent.includes("HotelResultsList"), "Hotel search components must be preserved");
});

// 6. Preservation of All Existing Sections
test("6. Preservation of all live trip tools and subsections", () => {
  assert(tripDetailsContent.includes("<WeatherCard"), "WeatherCard must be preserved");
  assert(tripDetailsContent.includes("FlightSearchWidget") && tripDetailsContent.includes("FlightResultsList"), "Flight search must be preserved");
  assert(tripDetailsContent.includes("TrainSearchForm") && tripDetailsContent.includes("TrainResultsList"), "Train search must be preserved");
  assert(tripDetailsContent.includes("RouteMapContainer"), "Route Map container must be preserved");
  assert(tripDetailsContent.includes("<CurrencyConverter"), "Currency Converter must be preserved");
  assert(tripDetailsContent.includes("<RestaurantSearch"), "Restaurant Search must be preserved");
  assert(tripDetailsContent.includes("<AttractionSearch"), "Attraction Search must be preserved");
  assert(tripDetailsContent.includes("<EventSearch"), "Event Search must be preserved");
  assert(tripDetailsContent.includes("<ItineraryDay"), "Day-by-day Itinerary must be preserved");
  assert(tripDetailsContent.includes("onDeleteTrip"), "Delete trip action must be preserved");
});

// 7. Responsive-Safe Layout & Classes
test("7. Responsive-safe layout classes without hardcoded overflowing dimensions", () => {
  assert(tripDetailsPageContent.includes("max-w-[960px]"), "Main content has structured max-width");
  assert(tripDetailsPageContent.includes("mx-auto"), "Main content is centered horizontally");
  assert(tripDetailsPageContent.includes("px-4 sm:px-6"), "Responsive horizontal padding is applied");
  assert(!/(?<![a-zA-Z0-9_-])w-\[\d{3,4}px\]/.test(tripDetailsPageContent), "No fixed non-responsive width (like w-[1440px])");
  assert(!tripDetailsPageContent.includes("overflow-x-scroll"), "No unwanted horizontal scrolling in page container");
});

console.log("\n==================================================");
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
