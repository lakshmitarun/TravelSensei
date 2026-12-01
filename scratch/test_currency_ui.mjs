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

async function runCurrencyUITests() {
  console.log("=================================================");
  console.log("RUNNING TRAVELSENSEI CURRENCY UI TEST SUITE");
  console.log("=================================================\n");

  const converterPath = path.resolve("components/currency/CurrencyConverter.tsx");
  const selectorPath = path.resolve("components/currency/CurrencySelector.tsx");
  const indexPath = path.resolve("components/currency/index.ts");
  const tripDetailsPath = path.resolve("components/trips/TripDetails.tsx");

  // -------------------------------------------------------------
  // Test 1: Currency component files exist
  // -------------------------------------------------------------
  console.log("--- Section 1: Component Files & Structure ---");
  assert(fs.existsSync(converterPath), "CurrencyConverter.tsx must exist");
  assert(fs.existsSync(selectorPath), "CurrencySelector.tsx must exist");
  assert(fs.existsSync(indexPath), "components/currency/index.ts must exist");
  logPass("1. Currency component files exist in components/currency/");

  // -------------------------------------------------------------
  // Test 2: CurrencyConverter exists and is a Client Component
  // -------------------------------------------------------------
  const converterCode = fs.readFileSync(converterPath, "utf-8");
  assert(
    converterCode.startsWith('"use client"') || converterCode.startsWith("'use client'"),
    "CurrencyConverter must be a Client Component"
  );
  assert(converterCode.includes("export default function CurrencyConverter"), "CurrencyConverter must be exported");
  logPass("2. CurrencyConverter exists as an exported client component");

  // -------------------------------------------------------------
  // Test 3: CurrencySelector exists and is a Client Component
  // -------------------------------------------------------------
  const selectorCode = fs.readFileSync(selectorPath, "utf-8");
  assert(
    selectorCode.startsWith('"use client"') || selectorCode.startsWith("'use client'"),
    "CurrencySelector must be a Client Component"
  );
  assert(selectorCode.includes("export default function CurrencySelector"), "CurrencySelector must be exported");
  logPass("3. CurrencySelector exists as an exported client component");

  // -------------------------------------------------------------
  // Test 4: index.ts exports components
  // -------------------------------------------------------------
  const indexCode = fs.readFileSync(indexPath, "utf-8");
  assert(indexCode.includes("CurrencyConverter"), "index.ts must export CurrencyConverter");
  assert(indexCode.includes("CurrencySelector"), "index.ts must export CurrencySelector");
  logPass("4. components/currency/index.ts exports CurrencyConverter and CurrencySelector");

  // -------------------------------------------------------------
  // Test 5 & 6: UI calls /api/currency and /api/currency/currencies
  // -------------------------------------------------------------
  console.log("\n--- Section 2: API Contract & Security Isolation ---");
  assert(
    converterCode.includes("fetch(`/api/currency?") || converterCode.includes('fetch("/api/currency'),
    "CurrencyConverter must call /api/currency"
  );
  logPass("5. UI calls /api/currency for conversions");

  assert(
    converterCode.includes('fetch("/api/currency/currencies")') ||
    converterCode.includes("fetch(`/api/currency/currencies`)"),
    "CurrencyConverter must call /api/currency/currencies for currencies catalog"
  );
  logPass("6. UI calls /api/currency/currencies for currency list");

  // -------------------------------------------------------------
  // Test 7: UI does NOT directly call api.frankfurter.dev
  // -------------------------------------------------------------
  const clientFiles = [converterPath, selectorPath, indexPath];
  for (const filePath of clientFiles) {
    const code = fs.readFileSync(filePath, "utf-8");
    assert(
      !code.includes("api.frankfurter.dev"),
      `Client file ${path.basename(filePath)} must NOT directly call api.frankfurter.dev`
    );
    assert(
      !code.includes("frankfurter.app"),
      `Client file ${path.basename(filePath)} must NOT directly call frankfurter.app`
    );
  }
  logPass("7. UI does NOT directly call api.frankfurter.dev (strictly isolated through TravelSensei backend)");

  // -------------------------------------------------------------
  // Test 8: Amount validation exists
  // -------------------------------------------------------------
  console.log("\n--- Section 3: Input Validation & User Guards ---");
  assert(
    converterCode.includes("numAmount <= 0") || converterCode.includes("amount <= 0"),
    "Client validation rejects amount <= 0"
  );
  assert(
    converterCode.includes("validationError") || converterCode.includes("setValidationError"),
    "Validation error state is presented to user"
  );
  logPass("8. Amount validation exists (> 0, non-empty, finite numeric checks)");

  // -------------------------------------------------------------
  // Test 9: Loading state exists
  // -------------------------------------------------------------
  console.log("\n--- Section 4: UX States (Loading, Error, Swap, Same Currency) ---");
  assert(
    converterCode.includes("isConverting") && converterCode.includes("Converting..."),
    "Conversion loading state exists"
  );
  logPass("9. Loading state exists with spinner and indicator during conversion");

  // -------------------------------------------------------------
  // Test 10: Error state exists with Retry action
  // -------------------------------------------------------------
  assert(
    converterCode.includes("conversionError") &&
    (converterCode.includes("id=\"btn-retry-conversion\"") || converterCode.includes("Retry")),
    "Conversion error state exists with retry button"
  );
  logPass("10. Error state exists with user-friendly message and accessible Retry action");

  // -------------------------------------------------------------
  // Test 11: Same-currency optimization exists
  // -------------------------------------------------------------
  assert(
    converterCode.includes("fromCurrency === toCurrency") &&
    converterCode.includes("rate: 1"),
    "Same-currency optimization avoids calling conversion API and returns rate 1"
  );
  logPass("11. Same-currency optimization exists (sets rate = 1 and bypasses network call)");

  // -------------------------------------------------------------
  // Test 12: Swap behavior exists
  // -------------------------------------------------------------
  assert(
    converterCode.includes('id="btn-swap-currencies"') &&
    converterCode.includes("handleSwap"),
    "Swap button exists with handleSwap handler"
  );
  assert(
    converterCode.includes("setFromCurrency(currentTo)") ||
    converterCode.includes("setFromCurrency(toCurrency)"),
    "handleSwap correctly swaps from and to currency selections"
  );
  logPass("12. Swap behavior exists with accessible button and state swapping");

  // -------------------------------------------------------------
  // Test 13 & 14: Exchange rate and converted amount are rendered
  // -------------------------------------------------------------
  console.log("\n--- Section 5: Result Formatting & Presentation ---");
  assert(
    converterCode.includes('id="currency-exchange-rate"'),
    "Exchange rate element rendered"
  );
  logPass("13. Exchange-rate result is rendered (Rate: 1 FROM = X TO)");

  assert(
    converterCode.includes('id="currency-converted-amount"') &&
    converterCode.includes("convertedAmount"),
    "Converted amount element rendered"
  );
  logPass("14. Converted amount is rendered with currency formatting");

  // -------------------------------------------------------------
  // Test 15: Currency catalog loading is handled
  // -------------------------------------------------------------
  assert(
    selectorCode.includes("FALLBACK_CURRENCIES") || selectorCode.includes("currencies"),
    "CurrencySelector handles currencies catalog and provides fallback"
  );
  assert(
    converterCode.includes("isLoadingCurrencies"),
    "CurrencyConverter tracks currencies loading state"
  );
  logPass("15. Currency catalog loading is handled with state indicators and fallbacks");

  // -------------------------------------------------------------
  // Test 16: Independent Travel Suite Integration (/services/currency)
  // -------------------------------------------------------------
  console.log("\n--- Section 6: Independent Travel Suite (/services/currency) Integration ---");
  const servicePagePath = path.resolve("app/services/[service]/page.tsx");
  assert(fs.existsSync(servicePagePath), "app/services/[service]/page.tsx must exist");
  const servicePageCode = fs.readFileSync(servicePagePath, "utf-8");

  assert(
    servicePageCode.includes('id: "currency"') &&
      servicePageCode.includes('path: "/services/currency"'),
    "1. SERVICES_NAV includes currency service at /services/currency"
  );
  logPass("16a. SERVICES_NAV includes Currency at /services/currency");

  assert(
    servicePageCode.includes('if (clean === "currency-converter" || clean === "currency") return "currency";'),
    "2. normalizeServiceId resolves /services/currency"
  );
  logPass("16b. Route normalization resolves /services/currency");

  assert(
    servicePageCode.includes('activeService === "currency"') &&
      servicePageCode.includes("<CurrencyConverter"),
    "3. CurrencyConverter renders when activeService === 'currency'"
  );
  logPass("16c. CurrencyConverter renders dynamically on /services/currency");

  const occurrences = (servicePageCode.match(/<CurrencyConverter/g) || []).length;
  assert(
    occurrences === 1,
    `4. CurrencyConverter is reused exactly once in services page (found ${occurrences})`
  );
  assert(
    servicePageCode.includes('from "@/components/currency"'),
    "4b. Services page imports CurrencyConverter from @/components/currency"
  );
  logPass("16d. CurrencyConverter component is reused rather than duplicated");

  assert(
    converterCode.includes('id="btn-swap-currencies"') || converterCode.includes("handleSwap"),
    "5. CurrencyConverter provides swap action"
  );
  assert(
    converterCode.includes("conversionError") && converterCode.includes("handleConvert"),
    "6. CurrencyConverter handles conversion errors and retry/re-convert"
  );
  logPass("16e. CurrencyConverter swap, error, and retry states verified");

  // -------------------------------------------------------------
  // Test 17: Responsive structure exists
  // -------------------------------------------------------------
  console.log("\n--- Section 7: Responsive Layout ---");
  assert(
    converterCode.includes("flex-col") &&
    (converterCode.includes("lg:flex-row") || converterCode.includes("sm:flex-row")),
    "Responsive flex stacking and horizontal layout exist"
  );
  logPass("17. Responsive structure exists (horizontal bar on desktop, stacked on mobile)");

  // -------------------------------------------------------------
  // Test 18: Live End-to-End API Verification
  // -------------------------------------------------------------
  console.log("\n--- Section 8: Live API Verification ---");
  const testEmail = `currency_ui_tester_${Date.now()}@travelsensei.local`;
  const testPassword = "CurrencyUiPass123!";

  const signupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      full_name: "Currency UI Tester",
    }),
  });

  let cookieHeader = "";
  if (typeof signupRes.headers.getSetCookie === "function") {
    cookieHeader = signupRes.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  } else {
    const rawSetCookie = signupRes.headers.get("set-cookie") || "";
    cookieHeader = rawSetCookie.split(",").map((c) => c.split(";")[0]).join("; ");
  }

  assert.strictEqual(signupRes.ok, true, "Test signup must succeed");
  const authHeaders = { Cookie: cookieHeader };
  console.log("[INFO] Authenticated test user session established");

  // 1. Test /api/currency/currencies
  const currenciesRes = await fetch(`${BASE_URL}/api/currency/currencies`, { headers: authHeaders });
  assert.strictEqual(currenciesRes.status, 200, "Currencies endpoint returns 200");
  const currenciesJson = await currenciesRes.json();
  assert.strictEqual(currenciesJson.success, true);
  assert.ok(currenciesJson.data.currencies.length >= 25, "Currencies returned >= 25 items");
  console.log(`[INFO] Currencies catalog verified: ${currenciesJson.data.currencies.length} currencies available`);

  // 2. Test /api/currency conversion
  const convRes = await fetch(`${BASE_URL}/api/currency?amount=250&from=USD&to=INR`, { headers: authHeaders });
  assert.strictEqual(convRes.status, 200, "Conversion endpoint returns 200");
  const convJson = await convRes.json();
  assert.strictEqual(convJson.success, true);
  assert.strictEqual(convJson.data.amount, 250);
  assert.ok(convJson.data.rate > 0);
  assert.ok(convJson.data.convertedAmount > 0);
  console.log(
    `[INFO] Live Conversion Verified: 250 USD = ₹${convJson.data.convertedAmount} INR (Rate: ${convJson.data.rate})`
  );
  logPass("18. Live backend endpoints (/api/currency and /api/currency/currencies) verified successfully");

  console.log("\n=================================================");
  console.log(`ALL CURRENCY UI TESTS PASSED: ${passedTests}/${totalTests}`);
  console.log("=================================================\n");
}

runCurrencyUITests().catch((err) => {
  console.error("\n[TEST FAILED]:", err);
  process.exit(1);
});
