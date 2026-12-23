import fs from "fs";
import path from "path";
import assert from "assert";

console.log("==================================================");
console.log("RUNNING TRAVELSENSEI PLANNING LAYOUT VERIFICATION");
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

const planningPagePath = path.resolve("app/planning/page.tsx");
const plannerFormPath = path.resolve("components/travel-planner/TravelPlannerForm.tsx");

const planningPageContent = fs.readFileSync(planningPagePath, "utf-8");
const plannerFormContent = fs.readFileSync(plannerFormPath, "utf-8");
const navbarContent = fs.readFileSync(path.resolve("components/Navbar.tsx"), "utf-8");

// 1. Header Structure
test("1. Header contains TravelSensei logo and right-side My Trips/Account actions", () => {
  assert(planningPageContent.includes("<Navbar"), "Page must render the shared Navbar");
  assert(navbarContent.includes("TravelSenseiLogo"), "Shared header must include TravelSenseiLogo");
  assert(navbarContent.includes('href: "/my-trips"'), "Shared header must include My Trips navigation");
  assert(navbarContent.includes("AccountMenu"), "Shared header must include AccountMenu/Profile");
});

// 2. Header does NOT contain Back to Home
test("2. Header does NOT contain 'Back to Home'", () => {
  const headerMatch = navbarContent.match(/<header[\s\S]*?<\/header>/);
  assert(headerMatch, "Must have header component");
  const headerText = headerMatch[0];
  assert(!headerText.includes("Back to Home"), "Header must NOT contain 'Back to Home'");
  assert(!headerText.includes("arrow_back"), "Header must NOT contain back arrow");
});

// 3. Back to Home is in Main content area below header
test("3. '← Back to Home' is in Main content area below the header", () => {
  const mainMatch = planningPageContent.match(/<main[\s\S]*?<\/main>/);
  assert(mainMatch, "Must have main component");
  const mainText = mainMatch[0];
  assert(mainText.includes("Back to Home"), "Main must contain 'Back to Home'");
  assert(mainText.includes('href="/"'), "Back to Home must link to '/'");
  assert(mainText.includes("arrow_back"), "Back to Home must include back arrow icon");
});

// 4. Compact Planner Container & Card
test("4. Compact centered planner card container", () => {
  assert(/w-full max-w-\[(?:580|700)px\]/.test(planningPageContent), "Main content container must have a bounded responsive width");
  assert(planningPageContent.includes("mx-auto"), "Planner must be centered horizontally");
  assert(plannerFormContent.includes("AI Travel Architect"), "Form must display 'AI Travel Architect'");
  assert(!plannerFormContent.includes("p-10") && !plannerFormContent.includes("p-12"), "Oversized padding removed");
});

// 5. Destination Inspiration and Form Controls Preserved
test("5. Destination Inspiration section and form controls preserved", () => {
  assert(plannerFormContent.includes("Need Destination Inspiration"), "Inspiration toggle button must be preserved");
  assert(plannerFormContent.includes("Generate Personalized Trip"), "Submit action button must be preserved");
  assert(plannerFormContent.includes("destination-search-input"), "Destination search input must be preserved");
});

console.log("\n==================================================");
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
