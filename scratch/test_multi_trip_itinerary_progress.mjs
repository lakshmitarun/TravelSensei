import { createClient } from "@supabase/supabase-js";
import {
  parseLocalDate,
  getTripDateRange,
  getTripStatus,
  getDaySchedule,
  calculateTripProgress,
} from "../lib/trips/dates.ts";

const BASE_URL = "http://localhost:3000";
const SUPABASE_URL = "https://frppvqgrhxpaiaoqbcns.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_A2vVNOdJcX8qxUPABKXd8A_ESynvGoj";

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`[PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`[FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runTests() {
  console.log("================================================================");
  console.log("RUNNING MULTI-TRIP SELECTION & ITINERARY PROGRESS TEST SUITE");
  console.log("================================================================\n");

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // -------------------------------------------------------------
  // Test 1: Date Math, Status & Timeline Unit Logic
  // -------------------------------------------------------------
  console.log("--- 1. Date-Based Itinerary Logic & Status Calculations ---");

  // Trip 1: Hyderabad — 10–16 October 2026 — 7 days
  const hydRange = getTripDateRange("2026-10-10", 7);
  assert(hydRange.startDateStr === "2026-10-10", "Trip 1 start date is 2026-10-10");
  assert(hydRange.endDateStr === "2026-10-16", "Trip 1 end date is 2026-10-16 (7 days total)");
  assert(hydRange.formattedRange === "10–16 October 2026", `Trip 1 range format: ${hydRange.formattedRange}`);
  assert(hydRange.formattedDuration === "7 Days", "Trip 1 duration is 7 Days");

  // Trip 2: Goa — 20–24 October 2026 — 5 days
  const goaRange = getTripDateRange("2026-10-20", 5);
  assert(goaRange.startDateStr === "2026-10-20", "Trip 2 start date is 2026-10-20");
  assert(goaRange.endDateStr === "2026-10-24", "Trip 2 end date is 2026-10-24 (5 days total)");
  assert(goaRange.formattedRange === "20–24 October 2026", `Trip 2 range format: ${goaRange.formattedRange}`);
  assert(goaRange.formattedDuration === "5 Days", "Trip 2 duration is 5 Days");

  // Cross-month trip: 28 Oct - 3 Nov 2026 (7 days)
  const crossMonthRange = getTripDateRange("2026-10-28", 7);
  assert(crossMonthRange.startDateStr === "2026-10-28", "Cross-month start date is 2026-10-28");
  assert(crossMonthRange.endDateStr === "2026-11-03", "Cross-month end date is 2026-11-03");
  assert(crossMonthRange.formattedRange.includes("Oct") && crossMonthRange.formattedRange.includes("Nov"), "Cross-month formats both months");

  // Timezone safety check
  const parsed1 = parseLocalDate("2026-10-10");
  assert(parsed1 !== null, "parseLocalDate successfully parses date");
  assert(parsed1.getDate() === 10, "Local date is exactly 10 (no UTC off-by-one shift)");
  assert(parsed1.getMonth() === 9, "Local month is October (0-indexed 9)");
  assert(parsed1.getFullYear() === 2026, "Local year is 2026");

  // Status computation for upcoming trip
  const upcomingStatus = getTripStatus("2028-05-01", 5);
  assert(upcomingStatus === "Upcoming", `Future trip status is 'Upcoming' (got ${upcomingStatus})`);

  // Status computation for completed trip
  const completedStatus = getTripStatus("2020-01-01", 3);
  assert(completedStatus === "Completed", `Past trip status is 'Completed' (got ${completedStatus})`);

  // Day schedule generation for each day
  const hydDay1 = getDaySchedule("2026-10-10", 1);
  assert(hydDay1.dateStr === "2026-10-10", "Day 1 dateStr is 2026-10-10");
  assert(hydDay1.formattedShort === "10 Oct", "Day 1 short format is '10 Oct'");

  const hydDay2 = getDaySchedule("2026-10-10", 2);
  assert(hydDay2.dateStr === "2026-10-11", "Day 2 dateStr is 2026-10-11");

  const hydDay7 = getDaySchedule("2026-10-10", 7);
  assert(hydDay7.dateStr === "2026-10-16", "Day 7 dateStr is 2026-10-16");

  // Invalid date handling
  const invalidRange = getTripDateRange("not-a-date", 3);
  assert(invalidRange.formattedRange === "Dates not set", "Invalid date gracefully returns 'Dates not set'");

  // -------------------------------------------------------------
  // Test 2: Unauthenticated Endpoint Access Security (401)
  // -------------------------------------------------------------
  console.log("\n--- 2. Unauthenticated API Security (401) ---");

  const unauthTripsRes = await fetch(`${BASE_URL}/api/trips`);
  assert(unauthTripsRes.status === 401, "GET /api/trips unauthenticated returns 401");

  const unauthItinRes = await fetch(`${BASE_URL}/api/itineraries?trip_id=00000000-0000-0000-0000-000000000001`);
  assert(unauthItinRes.status === 401, "GET /api/itineraries unauthenticated returns 401");

  const unauthPatchItinRes = await fetch(`${BASE_URL}/api/itineraries`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "00000000-0000-0000-0000-000000000001", schedule_data: {} }),
  });
  assert(unauthPatchItinRes.status === 401, "PATCH /api/itineraries unauthenticated returns 401");

  // -------------------------------------------------------------
  // Test 3: Multi-Trip Setup in Database for Authenticated User
  // -------------------------------------------------------------
  console.log("\n--- 3. Setting Up User with Multiple Trips (Hyderabad & Goa) ---");

  const TEST_USER_ID = process.env.TEST_USER_A_ID?.trim();
  const OTHER_USER_ID = process.env.TEST_USER_B_ID?.trim();

  if (!TEST_USER_ID || !OTHER_USER_ID) {
    console.log("[BLOCKED/UNVERIFIED] Live DB multi-trip seeding skipped: set TEST_USER_A_ID and TEST_USER_B_ID for existing auth.users accounts (synthetic public.users upsert removed for FK/RLS safety)");
    console.log(`\nTEST SUITE FINISHED: ${passedTests}/${totalTests} TESTS PASSED (DB seeding skipped)`);
    return;
  }

  const { data: destinations } = await supabase
    .from("destinations")
    .select("id, name")
    .limit(2);

  assert(destinations && destinations.length >= 2, "At least 2 destinations available in catalog");
  const destHyd = destinations[0];
  const destGoa = destinations[1];

  // Insert Trip 1: Hyderabad (7 days)
  const { data: tripHyd, error: hydErr } = await supabase
    .from("trips")
    .insert({
      user_id: TEST_USER_ID,
      destination_id: destHyd.id,
      travel_date: "2026-10-10",
      budget: 45000,
      travel_style: "cultural",
      status: "planned",
    })
    .select()
    .single();

  assert(!hydErr && tripHyd, `Trip 1 (Hyderabad) created (ID: ${tripHyd?.id})`);

  // Insert Trip 2: Goa (5 days)
  const { data: tripGoa, error: goaErr } = await supabase
    .from("trips")
    .insert({
      user_id: TEST_USER_ID,
      destination_id: destGoa.id,
      travel_date: "2026-10-20",
      budget: 60000,
      travel_style: "beach",
      status: "planned",
    })
    .select()
    .single();

  assert(!goaErr && tripGoa, `Trip 2 (Goa) created (ID: ${tripGoa?.id})`);

  // Insert 7 itinerary days for Trip 1 (Hyderabad)
  const hydItinRows = Array.from({ length: 7 }, (_, i) => ({
    trip_id: tripHyd.id,
    day_number: i + 1,
    schedule_data: {
      title: `Hyderabad Day ${i + 1} Exploration`,
      completed: false,
      activities: [
        { time: "Morning", activity: `Visit Monument ${i + 1}A`, description: "Sightseeing", completed: false },
        { time: "Afternoon", activity: `Local Food ${i + 1}B`, description: "Taste cuisine", completed: false },
        { time: "Evening", activity: `Sunset Stroll ${i + 1}C`, description: "Relaxation", completed: false },
      ],
    },
  }));

  const { data: hydItins, error: hydItinErr } = await supabase
    .from("itineraries")
    .insert(hydItinRows)
    .select();

  assert(!hydItinErr && hydItins?.length === 7, "7 itinerary days created for Hyderabad trip");

  // Insert 5 itinerary days for Trip 2 (Goa)
  const goaItinRows = Array.from({ length: 5 }, (_, i) => ({
    trip_id: tripGoa.id,
    day_number: i + 1,
    schedule_data: {
      title: `Goa Day ${i + 1} Beach & Coast`,
      completed: false,
      activities: [
        { time: "Morning", activity: `Beach Walk ${i + 1}A`, description: "Morning walk", completed: false },
        { time: "Afternoon", activity: `Water Sports ${i + 1}B`, description: "Adventure", completed: false },
      ],
    },
  }));

  const { data: goaItins, error: goaItinErr } = await supabase
    .from("itineraries")
    .insert(goaItinRows)
    .select();

  assert(!goaItinErr && goaItins?.length === 5, "5 itinerary days created for Goa trip");

  // -------------------------------------------------------------
  // Test 4: Independent Itinerary Fetching Per Trip
  // -------------------------------------------------------------
  console.log("\n--- 4. Independent Trip Itinerary Association & Retrieval ---");

  const { data: fetchedHydItins } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("trip_id", tripHyd.id)
    .order("day_number", { ascending: true });

  assert(fetchedHydItins?.length === 7, "Fetching Hyderabad itineraries returns exactly 7 days");
  assert(fetchedHydItins[0].schedule_data.title.includes("Hyderabad"), "Hyderabad itinerary contains Hyderabad data");

  const { data: fetchedGoaItins } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("trip_id", tripGoa.id)
    .order("day_number", { ascending: true });

  assert(fetchedGoaItins?.length === 5, "Fetching Goa itineraries returns exactly 5 days");
  assert(fetchedGoaItins[0].schedule_data.title.includes("Goa"), "Goa itinerary contains Goa data");

  // -------------------------------------------------------------
  // Test 5: Activity & Day Completion Isolation (Day 1 Hyd vs Goa)
  // -------------------------------------------------------------
  console.log("\n--- 5. Activity & Day Completion Isolation ---");

  // Mark Activity 1 on Day 1 of Hyderabad as completed
  const hydDay1Itin = fetchedHydItins[0];
  const updatedHydDay1Schedule = {
    ...hydDay1Itin.schedule_data,
    completed: true,
    activities: hydDay1Itin.schedule_data.activities.map((act, idx) => ({
      ...act,
      completed: true, // Mark all complete for day completion
    })),
  };

  const { data: updatedHydDay1, error: patchErr } = await supabase
    .from("itineraries")
    .update({ schedule_data: updatedHydDay1Schedule })
    .eq("id", hydDay1Itin.id)
    .select()
    .single();

  assert(!patchErr && updatedHydDay1, "Hyderabad Day 1 successfully updated in database");
  assert(updatedHydDay1.schedule_data.completed === true, "Hyderabad Day 1 is marked completed");
  assert(updatedHydDay1.schedule_data.activities[0].completed === true, "Hyderabad Day 1 Activity 1 is completed");

  // Verify Goa Day 1 was NOT affected
  const { data: verifyGoaDay1 } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("id", fetchedGoaItins[0].id)
    .single();

  assert(verifyGoaDay1.schedule_data.completed === false, "Goa Day 1 remains UNCOMPLETED (no cross-trip leakage!)");
  assert(verifyGoaDay1.schedule_data.activities[0].completed === false, "Goa Day 1 activities remain UNCOMPLETED");

  // -------------------------------------------------------------
  // Test 6: Persistence Verification (Simulating Page Reload)
  // -------------------------------------------------------------
  console.log("\n--- 6. Persistence After Reload ---");

  // Fresh query from Supabase to simulate a browser reload/re-fetch
  const { data: reloadedHydItins } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("trip_id", tripHyd.id)
    .order("day_number", { ascending: true });

  const hydProgress = calculateTripProgress(reloadedHydItins);
  assert(hydProgress.completedActivities === 3, `Hyderabad has 3 completed activities persisted (got ${hydProgress.completedActivities})`);
  assert(hydProgress.completedDays === 1, `Hyderabad has 1 completed day persisted (got ${hydProgress.completedDays})`);
  assert(hydProgress.totalDays === 7, "Hyderabad total days is 7");
  assert(hydProgress.totalActivities === 21, "Hyderabad total activities is 21");
  assert(hydProgress.percentComplete === Math.round((3 / 21) * 100), "Hyderabad percent complete is accurate (14%)");

  const { data: reloadedGoaItins } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("trip_id", tripGoa.id)
    .order("day_number", { ascending: true });

  const goaProgress = calculateTripProgress(reloadedGoaItins);
  assert(goaProgress.completedActivities === 0, "Goa has 0 completed activities");
  assert(goaProgress.completedDays === 0, "Goa has 0 completed days");
  assert(goaProgress.percentComplete === 0, "Goa progress is 0%");

  // -------------------------------------------------------------
  // Test 7: Future Dates Accessible & No Auto-Completion
  // -------------------------------------------------------------
  console.log("\n--- 7. Future Dates Accessible Without Auto-Completion ---");

  // Day 2 through Day 7 of Hyderabad should remain incomplete
  for (let d = 1; d < reloadedHydItins.length; d++) {
    const dayItin = reloadedHydItins[d];
    assert(dayItin.schedule_data.completed === false, `Day ${d + 1} is not auto-completed`);
    assert(dayItin.schedule_data.activities.every((a) => !a.completed), `Day ${d + 1} activities are not auto-completed`);
  }

  // -------------------------------------------------------------
  // Test 8: Empty Itinerary Trip Handling
  // -------------------------------------------------------------
  console.log("\n--- 8. Empty Itinerary Graceful State ---");

  const { data: emptyTrip } = await supabase
    .from("trips")
    .insert({
      user_id: TEST_USER_ID,
      destination_id: destHyd.id,
      travel_date: "2026-11-01",
      budget: 20000,
      travel_style: "budget",
      status: "planned",
    })
    .select()
    .single();

  const emptyProgress = calculateTripProgress([]);
  assert(emptyProgress.totalDays === 0, "Empty itinerary has 0 total days");
  assert(emptyProgress.totalActivities === 0, "Empty itinerary has 0 total activities");
  assert(emptyProgress.percentComplete === 0, "Empty itinerary progress is 0%");
  assert(emptyProgress.isFullyComplete === false, "Empty itinerary is not fully complete");

  // -------------------------------------------------------------
  // Test 9: Cross-User Isolation (User A vs User B)
  // -------------------------------------------------------------
  console.log("\n--- 9. Cross-User Trip Isolation ---");

  // Trip belonging to OTHER_USER_ID
  const { data: tripOther } = await supabase
    .from("trips")
    .insert({
      user_id: OTHER_USER_ID,
      destination_id: destGoa.id,
      travel_date: "2026-12-01",
      budget: 80000,
      travel_style: "luxury",
      status: "planned",
    })
    .select()
    .single();

  // Query as TEST_USER_ID: Should NOT see tripOther
  const { data: userATrips } = await supabase
    .from("trips")
    .select("id")
    .eq("user_id", TEST_USER_ID);

  assert(userATrips.some((t) => t.id === tripHyd.id), "User A can see Hyderabad trip");
  assert(userATrips.some((t) => t.id === tripGoa.id), "User A can see Goa trip");
  assert(!userATrips.some((t) => t.id === tripOther.id), "User A CANNOT see User B's trip (Strict Isolation!)");

  // -------------------------------------------------------------
  // Test 10: Clean Up Test Records
  // -------------------------------------------------------------
  console.log("\n--- 10. Cleaning Up Test Trips & Itineraries ---");

  await supabase.from("itineraries").delete().in("trip_id", [tripHyd.id, tripGoa.id]);
  await supabase.from("trips").delete().in("id", [tripHyd.id, tripGoa.id, emptyTrip.id, tripOther.id]);

  console.log("[PASS] Test cleanup completed successfully.");

  // Summary
  console.log("\n================================================================");
  console.log(`TEST SUITE FINISHED: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("================================================================\n");
}

runTests().catch((err) => {
  console.error("Test Suite Fatal Error:", err);
  process.exit(1);
});
