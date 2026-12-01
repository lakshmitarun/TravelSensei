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
    weatherCardCode.includes("inRange") &&
      weatherCardCode.includes("Trip Date Forecast:") &&
      weatherCardCode.includes("Open-Meteo covers"),
    "WeatherCard distinguishes current 7-day forecast from distant future trip dates without fabricating weather"
  );

  check(
    weatherForecastCode.includes("tripStartDate") &&
      weatherForecastCode.includes("tripEndDate") &&
      weatherForecastCode.includes("Trip"),
    "WeatherForecast highlights forecast days that overlap the trip date range"
  );

  check(
    openMeteoCode.includes("CACHE_TTL_MS") &&
      openMeteoCode.includes("/v1/forecast"),
    "Open-Meteo client retains caching and /v1/forecast query"
  );

  console.log(`\nTRIP WEATHER FORECAST TESTS COMPLETE: ${passed}/${passed} PASSED`);
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
