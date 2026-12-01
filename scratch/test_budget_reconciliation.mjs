import assert from "node:assert/strict";
import { reconcileBudgetBreakdown } from "../lib/ai/feasibility.ts";

async function runTests() {
  let passed = 0;
  const check = (cond, label) => {
    assert(cond, label);
    console.log(`[PASS] ${label}`);
    passed++;
  };

  console.log("=================================================");
  console.log("BUDGET RECONCILIATION REGRESSION SUITE");
  console.log("=================================================\n");

  // 1. Deduplicates duplicate outbound_transport / accommodation and preserves free (0) entry fees
  const deduped = reconcileBudgetBreakdown(
    [
      {
        category: "outbound_transport",
        label: "Sleeper Train (Outbound)",
        unit_cost_inr: 700,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "outbound_transport",
        label: "Duplicate Flight (Outbound)",
        unit_cost_inr: 5500,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "return_transport",
        label: "Sleeper Train (Return)",
        unit_cost_inr: 700,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "accommodation",
        label: "Budget Guesthouse",
        unit_cost_inr: 2200,
        sharing_mode: "shared",
        travelers_or_rooms: 1,
        nights_or_days: 2,
      },
      {
        category: "accommodation",
        label: "Duplicate Resort",
        unit_cost_inr: 8000,
        sharing_mode: "shared",
        travelers_or_rooms: 1,
        nights_or_days: 2,
      },
      {
        category: "entry_fees",
        label: "Free Public Beaches",
        unit_cost_inr: 0,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "food",
        label: "Meals",
        unit_cost_inr: 600,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 3,
      },
    ],
    {
      userTotalBudget: 30000,
      adults: 2,
      children: 0,
      duration: 3,
      hasDepartureCity: true,
    }
  );

  // Expected: 1400 (out) + 1400 (ret) + 4400 (acc) + 0 (entry) + 3600 (food) = 10800
  check(
    deduped.items.filter((i) => i.category === "outbound_transport").length === 1 &&
      deduped.items.filter((i) => i.category === "accommodation").length === 1 &&
      deduped.has_missing_prices === false &&
      deduped.total_estimated_inr === 10800 &&
      deduped.is_within_budget === true,
    "Deduplicates single-occurrence transport/accommodation and allows ₹0 free entry fees without flagging missing price"
  );

  // 2. Rejects negative prices as missing (invalid)
  const negativeCheck = reconcileBudgetBreakdown(
    [
      {
        category: "outbound_transport",
        unit_cost_inr: -500,
        sharing_mode: "per_person",
      },
      {
        category: "return_transport",
        unit_cost_inr: 800,
        sharing_mode: "per_person",
      },
    ],
    {
      userTotalBudget: 20000,
      adults: 2,
      children: 0,
      duration: 2,
      hasDepartureCity: true,
    }
  );
  check(
    negativeCheck.has_missing_prices === true &&
      negativeCheck.is_within_budget === false,
    "Rejects negative unit_cost_inr as missing price"
  );

  // 3. Caps nights_or_days to duration for daily-capped categories
  const cappedDays = reconcileBudgetBreakdown(
    [
      {
        category: "food",
        unit_cost_inr: 500,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 10,
      },
    ],
    {
      userTotalBudget: 30000,
      adults: 2,
      children: 0,
      duration: 3,
      hasDepartureCity: false,
    }
  );
  check(
    cappedDays.items[0].nights_or_days === 3 && cappedDays.total_estimated_inr === 3000,
    "Caps daily-capped food category nights_or_days to trip duration (3 days instead of 10)"
  );

  // 4. Preserves legitimate connecting transport segment and multi-hotel split stay
  const multiSegment = reconcileBudgetBreakdown(
    [
      {
        category: "outbound_transport",
        label: "Hyderabad to Pune Train",
        unit_cost_inr: 600,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "outbound_transport",
        label: "Connecting Bus Pune to Goa (Leg 2)",
        unit_cost_inr: 500,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "return_transport",
        label: "Goa to Hyderabad Train",
        unit_cost_inr: 700,
        sharing_mode: "per_person",
        travelers_or_rooms: 2,
        nights_or_days: 1,
      },
      {
        category: "accommodation",
        label: "North Goa Guesthouse",
        unit_cost_inr: 2000,
        sharing_mode: "shared",
        travelers_or_rooms: 1,
        nights_or_days: 1,
      },
      {
        category: "accommodation",
        label: "South Goa Eco-Hut",
        unit_cost_inr: 2200,
        sharing_mode: "shared",
        travelers_or_rooms: 1,
        nights_or_days: 1,
      },
    ],
    {
      userTotalBudget: 25000,
      adults: 2,
      children: 0,
      duration: 3,
      hasDepartureCity: true,
    }
  );
  // 1200 + 1000 + 1400 + 2000 + 2200 = 7800
  check(
    multiSegment.items.filter((i) => i.category === "outbound_transport").length === 2 &&
      multiSegment.items.filter((i) => i.category === "accommodation").length === 2 &&
      multiSegment.total_estimated_inr === 7800,
    "Preserves legitimate connecting transport segments and multi-hotel stays within duration"
  );

  console.log(`\nBUDGET RECONCILIATION TESTS COMPLETE: ${passed}/${passed} PASSED`);
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
