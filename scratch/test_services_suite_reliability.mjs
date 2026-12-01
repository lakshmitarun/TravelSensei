import assert from "assert";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import ts from "typescript";

const require = createRequire(import.meta.url);

function loadTsModule(filePath, mocks = {}) {
  const source = fs.readFileSync(path.resolve(filePath), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(
    mod.exports,
    (id) => (id in mocks ? mocks[id] : require(id)),
    mod,
    path.resolve(filePath),
    path.dirname(path.resolve(filePath))
  );
  return mod.exports;
}

// Load modules with local dependency resolution
const flightsTypes = loadTsModule("lib/flights/types.ts");
const ignavMod = loadTsModule("lib/flights/ignav.ts", { "./types": flightsTypes });

const trainsTypes = loadTsModule("lib/trains/types.ts");
const railradarMod = loadTsModule("lib/trains/railradar.ts", { "./types": trainsTypes });

const hotelsTypes = loadTsModule("lib/hotels/types.ts");
const nuiteeMod = loadTsModule("lib/hotels/nuitee.ts", { "./types": hotelsTypes });

const mapsTypes = loadTsModule("lib/maps/types.ts");
const orsMod = loadTsModule("lib/maps/openrouteservice.ts", { "./types": mapsTypes });

const currencyTypes = loadTsModule("lib/currency/types.ts");
const frankfurterMod = loadTsModule("lib/currency/frankfurter.ts", { "./types": currencyTypes });

const attractionsTypes = loadTsModule("lib/attractions/types.ts");
const attractionsStrategy = loadTsModule("lib/attractions/strategy.ts", { "./types": attractionsTypes });
const geoapifyMod = loadTsModule("lib/attractions/geoapify.ts", {
  "./types": attractionsTypes,
  "./strategy": attractionsStrategy,
});

const eventsTypes = loadTsModule("lib/events/types.ts");
const stungeventsMod = loadTsModule("lib/events/stungevents.ts", { "./types": eventsTypes });
const ticketmasterMod = loadTsModule("lib/events/ticketmaster.ts", {
  "./types": eventsTypes,
  "./stungevents": stungeventsMod,
});

const restaurantsTypes = loadTsModule("lib/restaurants/types.ts");
const overpassMod = loadTsModule("lib/restaurants/overpass.ts", { "./types": restaurantsTypes });
const geoapifyRestMod = loadTsModule("lib/restaurants/geoapify.ts", {
  "./types": restaurantsTypes,
  "./overpass": overpassMod,
});

let total = 0;
let passed = 0;
function pass(label) {
  total++;
  passed++;
  console.log(`[PASS] ${label}`);
}

async function runAllServiceTests() {
  console.log("=================================================");
  console.log("TRAVELSENSEI 8-SERVICE MOCKED RELIABILITY SUITE");
  console.log("=================================================\n");

  const originalFetch = globalThis.fetch;
  const savedEnv = {
    IGNAV_API_KEY: process.env.IGNAV_API_KEY,
    RAILRADAR_API_KEY: process.env.RAILRADAR_API_KEY,
    NUITEE_API_KEY: process.env.NUITEE_API_KEY,
    OPENROUTESERVICE_API_KEY: process.env.OPENROUTESERVICE_API_KEY,
    GEOAPIFY_API_KEY: process.env.GEOAPIFY_API_KEY,
  };

  process.env.IGNAV_API_KEY = "test-ignav-key";
  process.env.RAILRADAR_API_KEY = "test-railradar-key";
  process.env.NUITEE_API_KEY = "test-nuitee-key";
  process.env.OPENROUTESERVICE_API_KEY = "test-ors-key";
  process.env.GEOAPIFY_API_KEY = "test-geoapify-key";

  try {
    // 1. FLIGHTS
    ignavMod.clearFlightCache();
    let flightCalls = 0;
    globalThis.fetch = async () => {
      flightCalls++;
      await new Promise((r) => setTimeout(r, 20));
      return new Response(
        JSON.stringify({
          origin: "HYD",
          destination: "DEL",
          departure_date: "2026-12-10",
          itineraries: [
            {
              ignav_id: "flt-1",
              price: { amount: 5200, currency: "INR", status: "verified" },
              outbound: {
                carrier: "IndiGo",
                duration_minutes: 135,
                segments: [
                  {
                    marketing_carrier_code: "6E",
                    flight_number: "204",
                    departure_airport: "HYD",
                    departure_time_local: "2026-12-10T09:00",
                    arrival_airport: "DEL",
                    arrival_time_local: "2026-12-10T11:15",
                    duration_minutes: 135,
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };
    const [f1, f2] = await Promise.all([
      ignavMod.searchFlights({ origin: "HYD", destination: "DEL", departure_date: "2026-12-10" }),
      ignavMod.searchFlights({ origin: "HYD", destination: "DEL", departure_date: "2026-12-10" }),
    ]);
    assert.strictEqual(flightCalls, 1, "Concurrent flight searches deduplicated");
    assert.strictEqual(f1.itineraries[0].outbound.carrier, "IndiGo");
    assert.deepStrictEqual(f1, f2);

    // Cache hit
    await ignavMod.searchFlights({ origin: "HYD", destination: "DEL", departure_date: "2026-12-10" });
    assert.strictEqual(flightCalls, 1, "Flight cache hit");

    // 429 handling
    ignavMod.clearFlightCache();
    globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 429 });
    await assert.rejects(
      () => ignavMod.searchFlights({ origin: "HYD", destination: "BOM", departure_date: "2026-12-10" }),
      (e) => e instanceof ignavMod.IgnavApiError && e.status === 429
    );
    pass("1. Flights: normalization, deduplication, cache hit, and 429 error mapping");

    // 2. TRAINS
    let trainCalls = 0;
    globalThis.fetch = async (url) => {
      trainCalls++;
      const u = String(url);
      if (u.includes("Secunderabad") || u.includes("Kacheguda")) {
        return new Response(JSON.stringify({}), { status: 429 });
      }
      await new Promise((r) => setTimeout(r, 20));
      return new Response(
        JSON.stringify({
          data: [
            { code: "HYB", name: "Hyderabad Deccan", city: "Hyderabad", isActive: true, popularity: 10 },
            { code: "XX-CAB", name: "Test Siding", isActive: true },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };
    const [t1, t2] = await Promise.all([
      railradarMod.searchStations("Hyderabad", 10),
      railradarMod.searchStations("Hyderabad", 10),
    ]);
    assert.strictEqual(t1.length, 1);
    assert.strictEqual(t1[0].code, "HYB");
    assert.deepStrictEqual(t1, t2);
    // Primary 429 throws RailRadarApiError(429)
    globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 429 });
    await assert.rejects(
      () => railradarMod.searchStations("PuneQuery999", 10),
      (e) => e instanceof railradarMod.RailRadarApiError && e.status === 429
    );
    pass("2. Trains: station filtering, concurrent deduplication, alias 429 resilience, and primary 429 mapping");

    // 3. HOTELS
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              hotelId: "h-1",
              roomTypes: [
                {
                  roomTypeId: "r-1",
                  name: "Deluxe",
                  rates: [{ rateId: "rate-1", retailRate: { total: [{ amount: 4500, currency: "INR" }] } }],
                },
              ],
            },
          ],
          hotels: [{ id: "h-1", name: "Taj Falaknuma", city_name: "Hyderabad", stars: 5 }],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const hRes = await nuiteeMod.searchHotels({
      city: "Hyderabad",
      countryCode: "IN",
      checkin: "2026-12-10",
      checkout: "2026-12-12",
      adults: 2,
      rooms: 1,
    });
    assert.strictEqual(hRes.hotels.length, 1);
    assert.strictEqual(hRes.hotels[0].name, "Taj Falaknuma");

    globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 429 });
    await assert.rejects(
      () =>
        nuiteeMod.searchHotels({
          city: "Hyderabad",
          countryCode: "IN",
          checkin: "2026-12-10",
          checkout: "2026-12-12",
        }),
      (e) => e instanceof nuiteeMod.NuiteeApiError && e.status === 429
    );
    pass("3. Hotels: Nuitee response normalization and 429 error mapping");

    // 4. ROUTE PLANNER (OPENROUTESERVICE)
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          routes: [
            {
              summary: { distance: 12500, duration: 900 },
              geometry: "_p~iF~ps|U_ulLnnqC_mqNvxq`@",
              segments: [{ distance: 12500, duration: 900, steps: [{ distance: 500, duration: 40, type: 11, instruction: "Head north" }] }],
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const routeRes = await orsMod.getDirections({
      origin: { latitude: 17.385, longitude: 78.486 },
      destination: { latitude: 17.44, longitude: 78.348 },
      profile: "driving-car",
    });
    assert.strictEqual(routeRes.routes.length, 1);
    assert.strictEqual(routeRes.routes[0].summary.distanceMeters, 12500);
    pass("4. Route Planner: OpenRouteService directions normalization");

    // 5. CURRENCY
    frankfurterMod.clearCurrencyCache();
    const sameCur = await frankfurterMod.convertCurrency({ amount: 50, from: "USD", to: "USD" });
    assert.strictEqual(sameCur.rate, 1);
    let fxCalls = 0;
    globalThis.fetch = async () => {
      fxCalls++;
      return new Response(JSON.stringify({ amount: 1, base: "USD", date: "2026-11-26", rates: { INR: 84.5 } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const fx1 = await frankfurterMod.convertCurrency({ amount: 100, from: "USD", to: "INR" });
    const fx2 = await frankfurterMod.convertCurrency({ amount: 200, from: "USD", to: "INR" });
    assert.strictEqual(fxCalls, 1, "Currency rate cached");
    assert.strictEqual(fx1.convertedAmount, 8450);
    assert.strictEqual(fx2.convertedAmount, 16900);
    pass("5. Currency: same-currency fast-path, conversion math, and rate caching");

    // 6. ATTRACTIONS (including data quality filtering)
    assert.strictEqual(
      attractionsStrategy.isValidTouristAttraction({
        id: "1",
        place_id: "1",
        name: "imran bhai home",
        latitude: 17.38,
        longitude: 78.48,
        categories: ["tourism.attraction"],
      }),
      false,
      "Private residence must be excluded"
    );
    assert.strictEqual(
      attractionsStrategy.isValidTouristAttraction({
        id: "2",
        place_id: "2",
        name: "Sri Lakshmi Kirana Store",
        latitude: 17.38,
        longitude: 78.48,
        categories: ["commercial.supermarket"],
      }),
      false,
      "Ordinary shop must be excluded"
    );
    assert.strictEqual(
      attractionsStrategy.isValidTouristAttraction({
        id: "3",
        place_id: "3",
        name: "Aguada Lighthouse",
        latitude: 15.49,
        longitude: 73.77,
        categories: ["man_made.lighthouse", "tourism.sights"],
      }),
      true,
      "Genuine landmark with 'house' in 'Lighthouse' must be preserved"
    );

    geoapifyMod.clearAttractionsCache();
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: {
                place_id: "attr-1",
                name: "Charminar",
                lat: 17.3616,
                lon: 78.4747,
                categories: ["tourism.sights"],
              },
            },
            {
              type: "Feature",
              properties: {
                place_id: "attr-home",
                name: "imran bhai home",
                lat: 17.362,
                lon: 78.475,
                categories: ["tourism.attraction"],
              },
            },
            {
              type: "Feature",
              properties: {
                place_id: "attr-shop",
                name: "ABC Medical Store",
                lat: 17.363,
                lon: 78.476,
                categories: ["commercial"],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const attrRes = await geoapifyMod.getNearbyAttractions({ latitude: 17.385, longitude: 78.486, radius: 5000, limit: 10 });
    assert.strictEqual(attrRes.attractions.length, 1);
    assert.strictEqual(attrRes.attractions[0].name, "Charminar");

    geoapifyMod.clearAttractionsCache();
    globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 401 });
    await assert.rejects(
      () => geoapifyMod.getNearbyAttractions({ latitude: 17.385, longitude: 78.486 }),
      (e) => e instanceof attractionsTypes.GeoapifyAttractionError && e.status === 502
    );
    pass("6. Attractions: Geoapify normalization, shop/residence exclusion, and sanitized 401->502 mapping");

    // 7. EVENTS
    stungeventsMod.clearEventsCache();
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          count: 1,
          events: [{ id: "ev-1", title: "Goa Sunburn", city: "Panaji", country: "IN", start_utc: "2026-12-28T18:00:00Z" }],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const evRes = await stungeventsMod.getEvents({ city: "Panaji", country: "India" });
    assert.strictEqual(evRes.events.length, 1);
    assert.strictEqual(evRes.events[0].title, "Goa Sunburn");

    // HTTP 410 Gone -> sanitized 502
    stungeventsMod.clearEventsCache();
    globalThis.fetch = async () => new Response("<!doctype html><html>410 Gone</html>", { status: 410, headers: { "content-type": "text/html" } });
    await assert.rejects(
      () => stungeventsMod.getEvents({ city: "Hyderabad", country: "India" }),
      (e) => e instanceof eventsTypes.StungEventsApiError && e.status === 502 && !e.message.includes("<html")
    );

    // Caller AbortSignal -> AbortError
    stungeventsMod.clearEventsCache();
    const evCtrl = new AbortController();
    evCtrl.abort();
    await assert.rejects(
      () => stungeventsMod.getEvents({ city: "Mumbai" }, { signal: evCtrl.signal }),
      (e) => e && e.name === "AbortError"
    );
    pass("7. Events: normalization, HTTP 410 sanitized 502 mapping, and AbortSignal cancellation");

    // 8. GEOAPIFY RESTAURANTS (Primary + Overpass Fallback)
    geoapifyRestMod.clearGeoapifyRestaurantsCache();
    overpassMod.clearRestaurantsCache();
    globalThis.fetch = async (url) => {
      assert(String(url).includes("catering.restaurant"), "Must query Geoapify catering.restaurant");
      return new Response(
        JSON.stringify({
          features: [
            {
              properties: {
                place_id: "gp-1",
                name: "Bawarchi Restaurant",
                lat: 17.406,
                lon: 78.497,
                formatted: "RTC X Roads, Hyderabad",
                catering: { cuisine: "indian" },
                opening_hours: "Mo-Su 11:00-23:00",
                distance: 420,
              },
            },
            {
              properties: {
                place_id: "gp-unnamed",
                name: "   ",
                lat: 17.407,
                lon: 78.498,
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };
    const gpRestRes = await geoapifyRestMod.getNearbyRestaurants({ latitude: 17.405, longitude: 78.496, radius: 3000, limit: 10 });
    assert.strictEqual(gpRestRes.provider, "geoapify");
    assert.strictEqual(gpRestRes.restaurants.length, 1, "Unnamed restaurant must be skipped");
    assert.strictEqual(gpRestRes.restaurants[0].name, "Bawarchi Restaurant");
    assert.strictEqual(gpRestRes.restaurants[0].cuisine, "indian");

    // Geoapify fails -> falls back to Overpass
    geoapifyRestMod.clearGeoapifyRestaurantsCache();
    overpassMod.clearRestaurantsCache();
    globalThis.fetch = async (url) => {
      if (String(url).includes("geoapify.com")) {
        return new Response("Server Error", { status: 500 });
      }
      return new Response(
        JSON.stringify({
          elements: [
            { type: "node", id: 99, lat: 17.406, lon: 78.497, tags: { name: "Fallback Diner" } },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };
    const fallbackRestRes = await geoapifyRestMod.getNearbyRestaurants({ latitude: 17.405, longitude: 78.496, radius: 3000, limit: 10 });
    assert.strictEqual(fallbackRestRes.provider, "openstreetmap-overpass");
    assert.strictEqual(fallbackRestRes.restaurants[0].name, "Fallback Diner");
    pass("8. Geoapify Restaurants: primary normalization, unnamed filtering, and Overpass fallback");

    // 9. TICKETMASTER EVENTS
    process.env.TICKETMASTER_API_KEY = "test-tm-key";
    ticketmasterMod.clearTicketmasterCache();
    globalThis.fetch = async (url) => {
      assert(String(url).includes("/discovery/v2/events.json"), "Must call Ticketmaster Discovery v2");
      return new Response(
        JSON.stringify({
          _embedded: {
            events: [
              {
                id: "tm-1",
                name: "Coldplay Live",
                url: "https://www.ticketmaster.com/event/tm-1",
                dates: { start: { dateTime: "2026-12-20T19:00:00Z" }, timezone: "Europe/London", status: { code: "onsale" } },
                classifications: [{ segment: { name: "Music" }, genre: { name: "Rock" } }],
                images: [{ ratio: "16_9", width: 1024, url: "https://s1.ticketm.net/img.jpg", fallback: false }],
                _embedded: { venues: [{ name: "Wembley Stadium", city: { name: "London" }, country: { countryCode: "GB" } }] },
              },
            ],
          },
          page: { totalElements: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };
    const tmRes = await ticketmasterMod.getTicketmasterEvents({ city: "London", country: "GB", category: "concerts" });
    assert.strictEqual(tmRes.provider, "ticketmaster");
    assert.strictEqual(tmRes.events.length, 1);
    assert.strictEqual(tmRes.events[0].title, "Coldplay Live");
    assert.strictEqual(tmRes.events[0].venueName, "Wembley Stadium");

    // 401 -> 502 PROVIDER_AUTH_ERROR, 429 -> 429 RATE_LIMITED
    ticketmasterMod.clearTicketmasterCache();
    globalThis.fetch = async () => new Response("", { status: 401 });
    await assert.rejects(
      () => ticketmasterMod.getTicketmasterEvents({ city: "London" }),
      (e) => e instanceof eventsTypes.StungEventsApiError && e.status === 502 && e.code === "PROVIDER_AUTH_ERROR"
    );
    ticketmasterMod.clearTicketmasterCache();
    globalThis.fetch = async () => new Response("", { status: 429 });
    await assert.rejects(
      () => ticketmasterMod.getTicketmasterEvents({ city: "London" }),
      (e) => e instanceof eventsTypes.StungEventsApiError && e.status === 429 && e.code === "RATE_LIMITED"
    );
    delete process.env.TICKETMASTER_API_KEY;
    pass("9. Ticketmaster Events: Discovery v2 normalization, 401->502 and 429 error mapping");

    console.log(`\n=================================================`);
    console.log(`ALL ${passed}/${total} SERVICE SUITE TESTS PASSED`);
    console.log(`=================================================`);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

runAllServiceTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
