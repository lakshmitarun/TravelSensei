import assert from "node:assert/strict";
import fs from "node:fs/promises";

// Use an installed Playwright package, or set PLAYWRIGHT_MODULE to its entry point.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const baseURL = process.env.BASE_URL || "http://localhost:3000";
const services = ["flights", "trains", "hotels", "route-planner", "currency", "restaurants", "attractions", "events"];
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE });
let checks = 0;

async function verify(page, service) {
  const active = page.locator('nav[aria-label="Travel services"] [aria-current="page"]');
  await active.waitFor();
  await page.waitForFunction((id) => {
    const nav = document.querySelector('nav[aria-label="Travel services"]');
    const link = nav?.querySelector('[aria-current="page"]');
    if (!link?.getAttribute("href")?.endsWith(`/${id}`)) return false;
    const n = nav.getBoundingClientRect();
    const a = link.getBoundingClientRect();
    return a.left >= n.left - 1 && a.right <= n.right + 1;
  }, service);
  assert.equal(await active.count(), 1, "Exactly one active service");
  assert.equal(await active.getAttribute("href"), `/services/${service}`);
  const metrics = await active.evaluate((link) => ({
    color: getComputedStyle(link).backgroundColor,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    wideElements: [...document.querySelectorAll("main *")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > window.innerWidth;
    }).slice(0, 8).map((el) => `${el.tagName}.${el.className}`),
  }));
  assert.equal(metrics.color, "rgb(156, 224, 98)", "Active service keeps its green highlight");
  assert.equal(metrics.overflow, false, `${service}: page overflow; wide elements: ${metrics.wideElements.join(", ")}`);
  checks++;
}

try {
  for (const width of [360, 390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${baseURL}/services/flights`, { waitUntil: "domcontentloaded" });
    await verify(page, "flights");
    for (const service of services.slice(1)) {
      // Reveal an off-screen destination as a touch swipe or keyboard focus would.
      const link = page.locator(`nav[aria-label="Travel services"] a[href="/services/${service}"]`);
      await link.scrollIntoViewIfNeeded();
      const beforeY = await page.evaluate(() => window.scrollY);
      await link.click();
      await verify(page, service);
      assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - beforeY) < 2, "Changing service must not jump vertically");
    }
    await page.goBack();
    await verify(page, "attractions");
    await page.goForward();
    await verify(page, "events");
    await page.reload({ waitUntil: "domcontentloaded" });
    await verify(page, "events");
    await page.goto(`${baseURL}/services/currency`, { waitUntil: "domcontentloaded" });
    await verify(page, "currency");
    await page.getByRole("region", { name: "Travel Currency Converter" }).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await verify(page, "currency");
    await fs.mkdir("scratch/navigation-results", { recursive: true });
    await page.screenshot({ path: `scratch/navigation-results/currency-${width}.png` });
    assert.deepEqual(errors, [], "No uncaught browser errors");
    console.log(`[PASS] ${width}px: all eight services, active visibility, highlight, history, refresh, Currency content, vertical position and overflow`);
    await context.close();
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${baseURL}/services/events`, { waitUntil: "domcontentloaded" });
  await verify(page, "events");
  await page.setViewportSize({ width: 360, height: 900 });
  await verify(page, "events");
  await page.goto(`${baseURL}/services/currency-converter`, { waitUntil: "domcontentloaded" });
  await verify(page, "currency");
  // Moving the strip by hand must remain possible after automatic positioning.
  const nav = page.getByRole("navigation", { name: "Travel services", exact: true });
  await nav.evaluate((element) => { element.scrollLeft = 0; });
  assert.equal(await nav.evaluate((element) => element.scrollLeft), 0);
  assert.equal(await page.locator('nav[aria-label="Travel services"] [aria-current="page"]').getAttribute("href"), "/services/currency");
  console.log(`[PASS] Desktop-to-mobile resize, Currency alias and manual scrolling (${checks} route checks total)`);
} finally {
  await browser.close();
}
