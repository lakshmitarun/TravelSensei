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

const typesMod = loadTsModule("lib/restaurants/types.ts");
const overpassMod = loadTsModule("lib/restaurants/overpass.ts", {
  "./types": typesMod,
});

const {
  getNearbyRestaurants,
  clearRestaurantsCache,
  getOverpassEndpoints,
} = overpassMod;
const { OverpassRestaurantError } = typesMod;

let totalTests = 0;
let passedTests = 0;

function logPass(name) {
  totalTests++;
  passedTests++;
  console.log(`[PASS] ${name}`);
}

function makeOverpassResponse(elements) {
  return new Response(JSON.stringify({ version: 0.6, elements }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

const SAMPLE_ELEMENTS = [
  {
    type: "node",
    id: 101,
    lat: 17.3855,
    lon: 78.4867,
    tags: {
      name: "Paradise Biryani",
      cuisine: "indian",
      "addr:street": "MG Road",
      "addr:city": "Hyderabad",
    },
  },
];

async function runTests() {
  console.log("=================================================");
  console.log("RUNNING MOCKED RESTAURANT RELIABILITY TESTS");
  console.log("=================================================\n");

  const originalFetch = globalThis.fetch;
  const originalWarn = console.warn;
  console.warn = () => {}; // silence expected fallback warnings during tests

  try {
    // 1. Primary Overpass provider success
    clearRestaurantsCache();
    let fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };

    const res1 = await getNearbyRestaurants({ latitude: 17.385, longitude: 78.486 });
    assert.strictEqual(fetchCalls.length, 1, "Should only call primary endpoint on success");
    assert.strictEqual(fetchCalls[0], getOverpassEndpoints()[0]);
    assert.strictEqual(res1.count, 1);
    assert.strictEqual(res1.restaurants[0].name, "Paradise Biryani");
    assert.strictEqual(res1.provider, "openstreetmap-overpass");
    logPass("1. Primary Overpass provider success");

    // 2. Primary timeout followed by fallback success
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url, init) => {
      fetchCalls.push(String(url));
      if (fetchCalls.length === 1) {
        return await new Promise((_, reject) => {
          init.signal.addEventListener("abort", () => {
            const err = new Error("The operation was aborted.");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };

    const res2 = await getNearbyRestaurants(
      { latitude: 17.386, longitude: 78.487 },
      { timeoutMs: 40 }
    );
    assert.strictEqual(fetchCalls.length, 2, "Should fall back to secondary endpoint after primary timeout");
    assert.strictEqual(fetchCalls[1], getOverpassEndpoints()[1]);
    assert.strictEqual(res2.count, 1);
    logPass("2. Primary timeout followed by fallback success");

    // 3a. All providers unavailable (all timeout -> 504)
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url, init) => {
      fetchCalls.push(String(url));
      return await new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => {
          const err = new Error("The operation was aborted.");
          err.name = "AbortError";
          reject(err);
        });
      });
    };

    let err3a = null;
    try {
      await getNearbyRestaurants({ latitude: 17.387, longitude: 78.488 }, { timeoutMs: 25 });
    } catch (e) {
      err3a = e;
    }
    assert(err3a instanceof OverpassRestaurantError, "Should throw OverpassRestaurantError");
    assert.strictEqual(err3a.status, 504, "All-timeout should return HTTP 504");
    assert.strictEqual(err3a.code, "RESTAURANT_PROVIDER_TIMEOUT");
    assert.strictEqual(fetchCalls.length, getOverpassEndpoints().length, "Fallback attempts must be bounded");
    logPass("3a. All providers timed out -> 504 RESTAURANT_PROVIDER_TIMEOUT (bounded attempts)");

    // 3b. All providers unavailable (non-timeout -> 502)
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      throw new Error("ECONNREFUSED");
    };

    let err3b = null;
    try {
      await getNearbyRestaurants({ latitude: 17.388, longitude: 78.489 });
    } catch (e) {
      err3b = e;
    }
    assert(err3b instanceof OverpassRestaurantError);
    assert.strictEqual(err3b.status, 502);
    assert.strictEqual(err3b.code, "RESTAURANT_PROVIDER_UNAVAILABLE");
    assert.strictEqual(fetchCalls.length, getOverpassEndpoints().length);
    logPass("3b. All providers unavailable (network error) -> 502 RESTAURANT_PROVIDER_UNAVAILABLE");

    // 3c. Strict overall request deadline stops fallback early
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url, init) => {
      fetchCalls.push(String(url));
      return await new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => {
          const err = new Error("The operation was aborted.");
          err.name = "AbortError";
          reject(err);
        });
      });
    };
    const startMs = Date.now();
    let err3c = null;
    try {
      await getNearbyRestaurants(
        { latitude: 17.3885, longitude: 78.4895 },
        { timeoutMs: 200, totalDeadlineMs: 90 }
      );
    } catch (e) {
      err3c = e;
    }
    const elapsedMs = Date.now() - startMs;
    assert(err3c instanceof OverpassRestaurantError && err3c.status === 504);
    assert(elapsedMs < 350, `Overall deadline should bound total duration (got ${elapsedMs}ms)`);
    assert(fetchCalls.length <= 2, "Overall deadline should stop before exhausting all 3 slow endpoints");
    logPass("3c. Strict overall request deadline bounds total fallback duration");

    // 4. Empty successful restaurant results
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      return makeOverpassResponse([]);
    };

    const res4 = await getNearbyRestaurants({ latitude: 17.389, longitude: 78.49 });
    assert.strictEqual(fetchCalls.length, 1);
    assert.strictEqual(res4.count, 0);
    assert.deepStrictEqual(res4.restaurants, []);
    logPass("4. Empty successful restaurant results handled cleanly");

    // 5. HTTP 429 and 503 responses
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      if (fetchCalls.length === 1) {
        return new Response("Too Many Requests", { status: 429 });
      }
      if (fetchCalls.length === 2) {
        return new Response("Service Unavailable", { status: 503 });
      }
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };

    const res5 = await getNearbyRestaurants({ latitude: 17.39, longitude: 78.491 });
    assert.strictEqual(fetchCalls.length, 3, "Should fall back past 429 and 503 to 3rd endpoint");
    assert.strictEqual(res5.count, 1);

    // If all endpoints return 429/503 -> 502
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      return new Response("Service Unavailable", { status: 503 });
    };
    let err5 = null;
    try {
      await getNearbyRestaurants({ latitude: 17.391, longitude: 78.492 });
    } catch (e) {
      err5 = e;
    }
    assert(err5 instanceof OverpassRestaurantError);
    assert.strictEqual(err5.status, 502);
    assert.strictEqual(err5.code, "RESTAURANT_PROVIDER_UNAVAILABLE");
    logPass("5. HTTP 429 and 503 responses trigger bounded fallback and normalize to 502 if all fail");

    // 6. Duplicate concurrent requests
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      await new Promise((r) => setTimeout(r, 40));
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };

    const [c1, c2, c3] = await Promise.all([
      getNearbyRestaurants({ latitude: 17.392, longitude: 78.493, radius: 3000, limit: 20 }),
      getNearbyRestaurants({ latitude: 17.392, longitude: 78.493, radius: 3000, limit: 20 }),
      getNearbyRestaurants({ latitude: 17.392, longitude: 78.493, radius: 3000, limit: 20 }),
    ]);
    assert.strictEqual(fetchCalls.length, 1, "Concurrent identical requests must be deduplicated to 1 fetch");
    assert.deepStrictEqual(c1, c2);
    assert.deepStrictEqual(c2, c3);
    logPass("6. Duplicate concurrent requests deduplicated to a single Overpass fetch");

    // 7. Cache hit and expiration
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };

    await getNearbyRestaurants({ latitude: 17.393, longitude: 78.494 }, { cacheTtlMs: 50 });
    assert.strictEqual(fetchCalls.length, 1);
    await getNearbyRestaurants({ latitude: 17.393, longitude: 78.494 }, { cacheTtlMs: 50 });
    assert.strictEqual(fetchCalls.length, 1, "Second call within TTL must hit cache");

    await new Promise((r) => setTimeout(r, 70));
    await getNearbyRestaurants({ latitude: 17.393, longitude: 78.494 }, { cacheTtlMs: 50 });
    assert.strictEqual(fetchCalls.length, 2, "Call after TTL expiration must re-fetch");
    logPass("7. Cache hit within TTL and re-fetch after expiration");

    // 8. User cancellation (pre-aborted, mid-flight single caller, and shared caller)
    clearRestaurantsCache();
    fetchCalls = [];
    const preAborted = new AbortController();
    preAborted.abort();
    let preAbortErr = null;
    try {
      await getNearbyRestaurants({ latitude: 17.394, longitude: 78.495 }, { signal: preAborted.signal });
    } catch (e) {
      preAbortErr = e;
    }
    assert(preAbortErr && preAbortErr.name === "AbortError", "Pre-aborted signal must throw AbortError");
    assert.strictEqual(fetchCalls.length, 0, "Pre-aborted signal must not call fetch");

    // Mid-flight cancellation must NOT try fallback endpoints
    clearRestaurantsCache();
    fetchCalls = [];
    const midController = new AbortController();
    globalThis.fetch = async (url, init) => {
      fetchCalls.push(String(url));
      return await new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    };
    setTimeout(() => midController.abort(), 20);
    let midErr = null;
    try {
      await getNearbyRestaurants(
        { latitude: 17.395, longitude: 78.496 },
        { signal: midController.signal, timeoutMs: 5000 }
      );
    } catch (e) {
      midErr = e;
    }
    assert(midErr && midErr.name === "AbortError", "Mid-flight abort must throw AbortError");
    assert.strictEqual(fetchCalls.length, 1, "User cancellation must abort immediately without trying fallbacks");

    // Shared concurrent request: caller A aborts, caller B still succeeds
    clearRestaurantsCache();
    fetchCalls = [];
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      await new Promise((r) => setTimeout(r, 60));
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };
    const sharedCtrlA = new AbortController();
    setTimeout(() => sharedCtrlA.abort(), 15);
    const [resA, resB] = await Promise.allSettled([
      getNearbyRestaurants({ latitude: 17.396, longitude: 78.497 }, { signal: sharedCtrlA.signal }),
      getNearbyRestaurants({ latitude: 17.396, longitude: 78.497 }),
    ]);
    assert.strictEqual(resA.status, "rejected");
    assert.strictEqual(resA.reason.name, "AbortError");
    assert.strictEqual(resB.status, "fulfilled");
    assert.strictEqual(resB.value.count, 1);
    assert.strictEqual(fetchCalls.length, 1);
    logPass("8. User cancellation (pre-aborted, mid-flight without fallback, and shared waiter isolation)");

    // 9. Retry after failure + UI 504 handling check
    clearRestaurantsCache();
    fetchCalls = [];
    let shouldFail = true;
    globalThis.fetch = async (url) => {
      fetchCalls.push(String(url));
      if (shouldFail) {
        return new Response("Gateway Timeout", { status: 504 });
      }
      return makeOverpassResponse(SAMPLE_ELEMENTS);
    };

    let firstErr = null;
    try {
      await getNearbyRestaurants({ latitude: 17.397, longitude: 78.498 });
    } catch (e) {
      firstErr = e;
    }
    assert(firstErr instanceof OverpassRestaurantError && firstErr.status === 504);

    // Now retry succeeds (also verifies failed provider did NOT leave stale IN_FLIGHT entry)
    shouldFail = false;
    const beforeRetryCalls = fetchCalls.length;
    const retryRes = await getNearbyRestaurants({ latitude: 17.397, longitude: 78.498 });
    assert.strictEqual(retryRes.count, 1);
    assert(fetchCalls.length > beforeRetryCalls, "Retry after failure must execute a fresh fetch, not reuse a stale IN_FLIGHT promise");

    // Verify frontend handles 504 and abort cleanly
    const uiCode = fs.readFileSync(path.resolve("components/restaurants/RestaurantSearch.tsx"), "utf-8");
    assert(uiCode.includes("res.status === 504"), "RestaurantSearch must handle HTTP 504");
    assert(uiCode.includes("if (!signal?.aborted)"), "RestaurantSearch must guard setIsLoading(false) on abort");
    assert(uiCode.includes("btn-retry-restaurants"), "RestaurantSearch must render Retry button on error");
    logPass("9. Retry after failure succeeds & frontend handles HTTP 504 gracefully");

    console.log(`\n=================================================`);
    console.log(`ALL ${passedTests}/${totalTests} RELIABILITY TESTS PASSED`);
    console.log(`=================================================`);
  } finally {
    globalThis.fetch = originalFetch;
    console.warn = originalWarn;
    clearRestaurantsCache();
  }
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
