import fs from "fs";
import path from "path";

function assert(condition, message) {
  if (condition) {
    console.log(`[PASS] ${message}`);
  } else {
    console.error(`[FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runHomepageVerification() {
  console.log("=== Testing Homepage Review Integration ===");

  const pagePath = path.resolve("app/page.tsx");
  const content = fs.readFileSync(pagePath, "utf-8");

  // Check imports
  assert(content.includes('import { WebsiteReviewModal, type WebsiteReview } from "@/components/reviews"'), "WebsiteReviewModal imported");
  
  // Check API route usage
  assert(content.includes('/api/website-reviews?limit=6'), "Fetches /api/website-reviews?limit=6");
  
  // Check state
  assert(content.includes("isReviewModalOpen"), "Modal open state present");
  assert(content.includes("isLoadingReviews"), "Loading state present");
  assert(content.includes("reviews.length > 0"), "Dynamic reviews rendering present");
  
  // Check UI elements
  assert(content.includes("Share Your Experience"), "Share Your Experience button present");
  assert(content.includes("Edit Your Review"), "Edit Your Review button present");
  assert(content.includes("Be the first to share your story"), "Empty state card present");
  assert(content.includes("WebsiteReviewModal"), "WebsiteReviewModal rendered on homepage");
  
  // Ensure hardcoded names are eliminated from testimonials
  assert(!content.includes("Solo Backpacker • Manali Trip"), "Static Ananya Sharma testimonial eliminated");
  assert(!content.includes("Couple Getaway • Kerala"), "Static Rahul & Priya testimonial eliminated");
  assert(!content.includes("Family of 4 • Jaipur Forts"), "Static Vikram Mehta testimonial eliminated");

  console.log("\nAll Homepage Review Integration checks PASSED successfully!");
}

runHomepageVerification().catch(console.error);
