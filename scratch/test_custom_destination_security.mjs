import assert from "assert";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const BASE_URL = "http://localhost:3000";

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

async function runTests() {
  console.log("=================================================");
  console.log("CUSTOM DESTINATION & RLS COMPATIBILITY TEST SUITE");
  console.log("=================================================\n");

  let mockExistingDest = null;
  let mockRpcCalls = [];
  let mockRpcResult = { data: null, error: null };
  let mockGeoResults = [{ name: "Udaipur", latitude: 24.5854, longitude: 73.7125, admin1: "Rajasthan", country: "India" }];
  let mockGeoShouldThrow = false;

  const customMod = loadTsModule("lib/destinations/custom.ts", {
    "@/lib/geocoding": {
      searchLocations: async () => {
        if (mockGeoShouldThrow) throw new Error("Geocoding down");
        return { results: mockGeoResults };
      },
    },
  });

  const fakeSupabase = {
    from: () => ({
      select: () => ({
        ilike: () => ({
          limit: async () => ({
            data: mockExistingDest ? (Array.isArray(mockExistingDest) ? mockExistingDest : [mockExistingDest]) : [],
            error: null,
          }),
        }),
      }),
    }),
    rpc: async (fnName, args) => {
      mockRpcCalls.push({ fnName, args });
      return mockRpcResult;
    },
  };

  // 1. Existing catalog destination reuse (no RPC call)
  customMod.clearCustomDestinationRateLimit();
  mockExistingDest = {
    id: "cat-1",
    name: "Jaipur",
    state_country: "Rajasthan, India",
    description: "Pink City",
    latitude: 26.9124,
    longitude: 75.7873,
  };
  mockRpcCalls = [];
  const reused = await customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", {
    name: "  Jaipur ",
  });
  assert.strictEqual(reused.id, "cat-1");
  assert.strictEqual(mockRpcCalls.length, 0, "Existing destination must not invoke RPC");
  console.log("[PASS] 1. Existing catalog destination reused without RPC call");

  // 2. New custom destination creation via RPC + geocoding
  mockExistingDest = null;
  mockRpcCalls = [];
  mockRpcResult = {
    data: {
      id: "cust-1",
      name: "Udaipur",
      state_country: "Rajasthan, India",
      description: "Custom destination: Udaipur",
      latitude: 24.5854,
      longitude: 73.7125,
    },
    error: null,
  };
  const created = await customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", {
    name: "Udaipur",
  });
  assert.strictEqual(created.id, "cust-1");
  assert.strictEqual(mockRpcCalls.length, 1);
  assert.strictEqual(mockRpcCalls[0].fnName, "create_custom_destination");
  assert.strictEqual(mockRpcCalls[0].args.p_latitude, 24.5854);
  console.log("[PASS] 2. New custom destination verified via geocoding & created via RPC");

  // 3. Invalid destination rejection (XSS / short / overly long / SQL LIKE wildcards)
  for (const badName of ["A", "<script>alert(1)</script>", "12345", "Par%s", "Par_s", "X".repeat(121)]) {
    await assert.rejects(
      () => customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", { name: badName }),
      (e) => e instanceof customMod.CustomDestinationError && e.status === 400
    );
  }
  console.log("[PASS] 3. Invalid / malicious / LIKE-wildcard destination names rejected with 400");

  // 3b. Duplicate city names in different countries are NOT collapsed
  mockExistingDest = [{
    id: "paris-fr",
    name: "Paris",
    state_country: "France",
    description: "City of Light",
    latitude: 48.8566,
    longitude: 2.3522,
  }];
  mockRpcCalls = [];
  mockRpcResult = {
    data: {
      id: "paris-tx",
      name: "Paris",
      state_country: "Texas, United States",
      description: "Custom destination: Paris",
      latitude: 33.6609,
      longitude: -95.5555,
    },
    error: null,
  };
  const parisTx = await customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", {
    name: "Paris",
    stateCountry: "Texas, United States",
    latitude: 33.6609,
    longitude: -95.5555,
  });
  assert.strictEqual(parisTx.id, "paris-tx", "Paris, Texas must NOT reuse Paris, France");
  assert.strictEqual(mockRpcCalls.length, 1, "Distinct country city must invoke RPC");
  mockExistingDest = null;
  console.log("[PASS] 3b. Same city name in different country/coordinates creates distinct custom destination");

  // 4. Geocoding not found (400) & geocoding unavailable (502)
  mockGeoResults = [];
  await assert.rejects(
    () => customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", { name: "AtlantisCity" }),
    (e) => e instanceof customMod.CustomDestinationError && e.status === 400 && e.code === "GEOCODING_NOT_FOUND"
  );
  mockGeoShouldThrow = true;
  await assert.rejects(
    () => customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", { name: "AtlantisCity" }),
    (e) => e instanceof customMod.CustomDestinationError && e.status === 502 && e.code === "GEOCODING_UNAVAILABLE"
  );
  mockGeoShouldThrow = false;
  mockGeoResults = [{ name: "Udaipur", latitude: 24.5854, longitude: 73.7125, admin1: "Rajasthan", country: "India" }];
  console.log("[PASS] 4. Geocoding not found (400) & unavailable (502) handled cleanly");

  // 5. Missing RPC configuration (42883 / PGRST202 -> 503)
  mockRpcResult = { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
  await assert.rejects(
    () => customMod.resolveOrCreateCustomDestination(fakeSupabase, "user-1", { name: "Udaipur", latitude: 24.58, longitude: 73.71 }),
    (e) => e instanceof customMod.CustomDestinationError && e.status === 503 && e.code === "RPC_NOT_CONFIGURED"
  );
  console.log("[PASS] 5. Missing RPC configuration returns 503 without falling back to unsafe write");

  // 6. Per-user rate limiting (429 after 10 creations)
  customMod.clearCustomDestinationRateLimit();
  mockRpcResult = {
    data: { id: "cust-x", name: "TestCity", state_country: "IN", description: "Custom destination: TestCity", latitude: 20, longitude: 78 },
    error: null,
  };
  for (let i = 0; i < 10; i++) {
    await customMod.resolveOrCreateCustomDestination(fakeSupabase, "rate-user", { name: `City ${i}X`, latitude: 20, longitude: 78 });
  }
  await assert.rejects(
    () => customMod.resolveOrCreateCustomDestination(fakeSupabase, "rate-user", { name: "City 11X", latitude: 20, longitude: 78 }),
    (e) => e instanceof customMod.CustomDestinationError && e.status === 429 && e.code === "RATE_LIMITED"
  );
  console.log("[PASS] 6. Per-user rate limiting enforces 429 after 10 custom creations");

  // 6b. DB-level RPC rate-limit error (P0001) mapped to 429
  customMod.clearCustomDestinationRateLimit();
  mockRpcResult = { data: null, error: { code: "P0001", message: "Rate limit exceeded for custom destination creation" } };
  await assert.rejects(
    () => customMod.resolveOrCreateCustomDestination(fakeSupabase, "db-rl-user", { name: "TestCityDB", latitude: 20, longitude: 78 }),
    (e) => e instanceof customMod.CustomDestinationError && e.status === 429 && e.code === "RATE_LIMITED"
  );
  console.log("[PASS] 6b. DB-level RPC rate-limit error mapped cleanly to 429 RATE_LIMITED");

  // 7. Live unauthenticated /api/ai/travel-plan returns 401
  const unauthRes = await fetch(`${BASE_URL}/api/ai/travel-plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ destination: "Udaipur", travel_date: "2026-12-15", budget: 20000 }),
  });
  assert.strictEqual(unauthRes.status, 401, "Unauthenticated /api/ai/travel-plan must return 401");
  console.log("[PASS] 7. Unauthenticated POST /api/ai/travel-plan returns 401");

  // 8. Curated recommendations & curated route exclude custom destinations
  const recRouteCode = fs.readFileSync(path.resolve("app/api/recommendations/route.ts"), "utf-8");
  const curatedRouteCode = fs.readFileSync(path.resolve("app/api/curated/route.ts"), "utf-8");
  assert(
    recRouteCode.includes('!d.description?.startsWith("Custom destination:")'),
    "Recommendations route must exclude user-created custom destinations"
  );
  assert(
    curatedRouteCode.includes('!d.description?.startsWith("Custom destination:")'),
    "Curated route must exclude user-created custom destinations"
  );
  console.log("[PASS] 8. Curated recommendations & curated route exclude user-created custom destinations");

  console.log("\n=================================================");
  console.log("ALL 8/8 CUSTOM DESTINATION SECURITY TESTS PASSED");
  console.log("=================================================");
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
