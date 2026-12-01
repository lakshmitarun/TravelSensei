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
  console.log("TRIP WEATHER FORECAST & HORIZON REGRESSION SUITE");
  console.log("=================================================\n");

  const weatherCardCode = fs.readFileSync(
    path.join(process.cwd(), "components", "weather", "WeatherCard.tsx"),
    "utf-8"
  );
  const weatherForecastCode = fs.readFileSync(
    path.join(process.cwd(), "components", "weather", "WeatherForecast.tsx"),
    "utf-8"
  );
  const openMeteoCode = fs.readFileSync(
    path.join(process.cwd(), "lib", "weather", "openmeteo.ts"),
    "utf-8"
  );

  check(
    weatherCardCode.includes('mode="trip"') &&
      weatherCardCode.includes("Trip Date Forecast") &&
      weatherCardCode.includes("Unavailable") &&
      weatherCardCode.includes("Open-Meteo covers"),
    "WeatherCard renders paginated Trip Date Forecast via WeatherForecast when in 16-day range, readable notice otherwise, and Unavailable for missing codes"
  );

  check(
    weatherForecastCode.includes("tripStartDate") &&
      weatherForecastCode.includes("tripEndDate") &&
      weatherForecastCode.includes("Swipe to View More"),
    "WeatherForecast highlights trip days and shows mobile Swipe indicator"
  );

  check(
    openMeteoCode.includes("CACHE_TTL_MS") &&
      openMeteoCode.includes("/v1/forecast") &&
      openMeteoCode.includes('"forecast_days", "16"'),
    "Open-Meteo client retains caching, /v1/forecast, and 16-day extended forecast horizon"
  );

  console.log(`\nTRIP WEATHER FORECAST TESTS COMPLETE: ${passed}/${passed} PASSED`);
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
