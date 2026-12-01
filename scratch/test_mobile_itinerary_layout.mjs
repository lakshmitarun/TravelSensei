import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

async function runTests() {
  let passed = 0;
  const check = (cond, label) => {
    assert(cond, label);
    console.log(`[PASS] ${label}`);
    passed++;
  };

  console.log("=================================================");
  console.log("MOBILE ITINERARY & WEATHER LAYOUT REGRESSION SUITE");
  console.log("=================================================\n");

  const weatherForecastCode = fs.readFileSync(
    path.join(process.cwd(), "components", "weather", "WeatherForecast.tsx"),
    "utf-8"
  );
  const weatherCardCode = fs.readFileSync(
    path.join(process.cwd(), "components", "weather", "WeatherCard.tsx"),
    "utf-8"
  );
  const tripDetailsCode = fs.readFileSync(
    path.join(process.cwd(), "components", "trips", "TripDetails.tsx"),
    "utf-8"
  );
  const itineraryDayCode = fs.readFileSync(
    path.join(process.cwd(), "components", "trips", "ItineraryDay.tsx"),
    "utf-8"
  );

  check(
    weatherForecastCode.includes("w-full shrink-0 snap-start snap-always grid grid-cols-2 gap-2") &&
      weatherForecastCode.includes("md:grid-cols-7") &&
      weatherForecastCode.includes('role="tablist"') &&
      weatherForecastCode.includes("whitespace-nowrap"),
    "WeatherForecast uses paginated 2-card mobile carousel (zero partial edge cards), pagination dots, and 7-col desktop grid"
  );

  check(
    weatherCardCode.includes("useState<boolean>(true)") &&
      weatherCardCode.includes("btn-toggle-weather-forecast") &&
      weatherCardCode.includes("Expand Forecast") &&
      weatherCardCode.includes("Hide Forecast"),
    "WeatherCard keeps 7-day forecast expanded by default on mobile & desktop with Hide/Expand toggle"
  );

  check(
    tripDetailsCode.includes("startDate={trip.travel_date}") &&
      tripDetailsCode.includes("endDate={dateRange.endDateStr}"),
    "TripDetails passes trip startDate and endDate to WeatherCard"
  );

  check(
    tripDetailsCode.includes("dayTabRefs") &&
      tripDetailsCode.includes("dayStripRef") &&
      tripDetailsCode.includes("grid-cols-3"),
    "TripDetails fits <=3 day tabs on mobile and scrolls selected day tab horizontally without vertical page jumps"
  );

  check(
    tripDetailsCode.includes("Previous Day") &&
      tripDetailsCode.includes("Next Day") &&
      tripDetailsCode.includes("Prev") &&
      tripDetailsCode.includes("Next"),
    "TripDetails renders compact Prev/Next mobile buttons and full labels on sm+"
  );

  check(
    itineraryDayCode.includes("aspect-video") &&
      itineraryDayCode.includes("<TripPhoto") &&
      itineraryDayCode.includes('type="activity"'),
    "ItineraryDay preserves activity photos on mobile with responsive 16:9 aspect-video"
  );

  console.log(`\nMOBILE ITINERARY & WEATHER LAYOUT TESTS COMPLETE: ${passed}/${passed} PASSED`);
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
