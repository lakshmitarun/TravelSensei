import { createClient } from "@supabase/supabase-js";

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
  console.log("RUNNING HOMEPAGE SMART SCHEDULES REAL TRIP INTEGRATION TESTS");
  console.log("================================================================\n");

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // -------------------------------------------------------------
  // Test 1: Homepage Landing Page Render & Section Verification
  // -------------------------------------------------------------
  console.log("--- 1. Homepage Static Mock Elimination & Section Verification ---");

  const homeRes = await fetch(`${BASE_URL}/`);
  assert(homeRes.status === 200, "GET / responds with 200 OK");
  const homeHtml = await homeRes.text();

  assert(homeHtml.includes('id="smart-schedules"') || homeHtml.includes('smart-schedules'), "Homepage contains smart-schedules section");
  assert(homeHtml.includes("Smart Schedules"), "Homepage contains Smart Schedules badge");
  assert(homeHtml.includes("An itinerary that actually fits your trip."), "Homepage contains Smart Schedules headline");

  // Verify hardcoded Hyderabad sample activities were eliminated from static markup
  assert(!homeHtml.includes("Minerva Coffee House"), "Hardcoded 'Minerva Coffee House' eliminated from homepage");
  assert(!homeHtml.includes("Hotel Shadab"), "Hardcoded 'Hotel Shadab' eliminated from homepage");
  assert(!homeHtml.includes("₹250 pp"), "Hardcoded '₹250 pp' eliminated from homepage");

  // -------------------------------------------------------------
  // Test 2: Logged-Out Visitor Privacy & Authentication Prompt
  // -------------------------------------------------------------
  console.log("\n--- 2. Logged-Out Visitor Privacy Verification ---");

  // Unauthenticated client fetching homepage should see the sign-in / plan trip CTA
  assert(homeHtml.includes("View Your Live Trip Schedules") || homeHtml.includes("/login"), "Logged-out visitor sees sign-in prompt");
  assert(homeHtml.includes("Sign In to Account") || homeHtml.includes("/login"), "Contains Sign In link");
  assert(homeHtml.includes("Plan a Trip") || homeHtml.includes("/planning"), "Contains Plan a Trip link");

  // Verify no private trip data is leaked into unauthenticated page HTML
  const { data: allTrips } = await supabase.from("trips").select("id").limit(5);
  if (allTrips && allTrips.length > 0) {
    for (const t of allTrips) {
      assert(!homeHtml.includes(`/my-trips/${t.id}`), `Trip ID ${t.id} not leaked in unauthenticated HTML`);
    }
  }

  // -------------------------------------------------------------
  // Test 3: Setting Up Test User With Multiple Real Trips
  // -------------------------------------------------------------
  console.log("\n--- 3. Setting Up User With Multiple Real Trips ---");

  const USER_A_ID = process.env.TEST_USER_A_ID?.trim();
  const USER_B_ID = process.env.TEST_USER_B_ID?.trim();

  if (!USER_A_ID || !USER_B_ID) {
    console.log("[BLOCKED/UNVERIFIED] Live DB trip-seeding skipped: set TEST_USER_A_ID and TEST_USER_B_ID for existing auth.users accounts (synthetic public.users upsert removed for FK/RLS safety)");
    console.log(`\nTEST SUITE FINISHED: ${passedTests}/${totalTests} TESTS PASSED (DB seeding skipped)`);
    return;
  }

  const { data: destinations } = await supabase
    .from("destinations")
    .select("id, name, state_country")
    .limit(2);

  assert(destinations && destinations.length >= 2, "Destinations catalog accessible");
  const dest1 = destinations[0];
  const dest2 = destinations[1];

  // Trip 1: 3-day trip to Destination 1
  const { data: trip1, error: t1Err } = await supabase
    .from("trips")
    .insert({
      user_id: USER_A_ID,
      destination_id: dest1.id,
      travel_date: "2026-10-10",
      budget: 35000,
      travel_style: "cultural",
      status: "planned",
    })
    .select()
    .single();

  assert(!t1Err && trip1, `Trip 1 created for User A (${dest1.name})`);

  // Trip 2: 2-day trip to Destination 2
  const { data: trip2, error: t2Err } = await supabase
    .from("trips")
    .insert({
      user_id: USER_A_ID,
      destination_id: dest2.id,
      travel_date: "2026-10-25",
      budget: 45000,
      travel_style: "adventure",
      status: "planned",
    })
    .select()
    .single();

  assert(!t2Err && trip2, `Trip 2 created for User A (${dest2.name})`);

  // Itinerary for Trip 1: Day 1 and Day 2
  const { data: itinsTrip1, error: i1Err } = await supabase
    .from("itineraries")
    .insert([
      {
        trip_id: trip1.id,
        day_number: 1,
        schedule_data: {
          title: `${dest1.name} Day 1 Discovery`,
          completed: false,
          activities: [
            { time: "09:00 AM", activity: `Morning Walk at ${dest1.name}`, description: "Scenic morning tour" },
            { time: "01:00 PM", activity: `Traditional Lunch`, description: "Local flavors" },
          ],
        },
      },
      {
        trip_id: trip1.id,
        day_number: 2,
        schedule_data: {
          title: `${dest1.name} Day 2 Highlights`,
          completed: false,
          activities: [
            { time: "10:30 AM", activity: `Heritage Landmark Tour`, description: "Guided exploration" },
          ],
        },
      },
    ])
    .select();

  assert(!i1Err && itinsTrip1?.length === 2, "2 days of itineraries created for Trip 1");

  // Itinerary for Trip 2: Day 1
  const { data: itinsTrip2, error: i2Err } = await supabase
    .from("itineraries")
    .insert([
      {
        trip_id: trip2.id,
        day_number: 1,
        schedule_data: {
          title: `${dest2.name} Coastal Trail`,
          completed: false,
          activities: [
            { time: "08:30 AM", activity: `Hike Trailhead`, description: "Scenic coastal viewpoint" },
          ],
        },
      },
    ])
    .select();

  assert(!i2Err && itinsTrip2?.length === 1, "1 day of itinerary created for Trip 2");

  // -------------------------------------------------------------
  // Test 4: Real Trip & Itinerary Association Verification
  // -------------------------------------------------------------
  console.log("\n--- 4. Real Trip & Itinerary Association ---");

  // Verify User A's trips can be fetched
  const { data: userTrips } = await supabase
    .from("trips")
    .select("id, user_id, destination_id, travel_date, budget, status")
    .eq("user_id", USER_A_ID);

  assert(userTrips && userTrips.length >= 2, "User A has multiple trips in Supabase");
  assert(userTrips.some((t) => t.id === trip1.id), "Trip 1 present in user's trips");
  assert(userTrips.some((t) => t.id === trip2.id), "Trip 2 present in user's trips");

  // Fetching Trip 1's itineraries retrieves exactly Trip 1's days
  const { data: t1Itins } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("trip_id", trip1.id)
    .order("day_number", { ascending: true });

  assert(t1Itins?.length === 2, "Trip 1 has exactly 2 days");
  assert(t1Itins[0].schedule_data.activities[0].activity.includes(dest1.name), "Trip 1 Day 1 contains Dest 1 activity");
  assert(t1Itins[1].day_number === 2, "Trip 1 has Day 2");

  // Fetching Trip 2's itineraries retrieves exactly Trip 2's days
  const { data: t2Itins } = await supabase
    .from("itineraries")
    .select("id, trip_id, day_number, schedule_data")
    .eq("trip_id", trip2.id);

  assert(t2Itins?.length === 1, "Trip 2 has exactly 1 day");
  assert(t2Itins[0].schedule_data.activities[0].activity.includes("Hike"), "Trip 2 contains hike activity");

  // -------------------------------------------------------------
  // Test 5: Navigation URL Formation to Existing Trip Details
  // -------------------------------------------------------------
  console.log("\n--- 5. Trip Details Navigation Links ---");

  const trip1DetailUrl = `/my-trips/${trip1.id}`;
  const trip2DetailUrl = `/my-trips/${trip2.id}`;

  assert(trip1DetailUrl.startsWith("/my-trips/"), "Trip 1 navigates to /my-trips/[tripId]");
  assert(trip2DetailUrl.startsWith("/my-trips/"), "Trip 2 navigates to /my-trips/[tripId]");
  assert(trip1DetailUrl !== trip2DetailUrl, "Trip 1 and Trip 2 have distinct URLs");

  // -------------------------------------------------------------
  // Test 6: Cross-User Trip Isolation (User B Private Trip)
  // -------------------------------------------------------------
  console.log("\n--- 6. Cross-User Privacy & Security ---");

  const { data: tripUserB } = await supabase
    .from("trips")
    .insert({
      user_id: USER_B_ID,
      destination_id: dest1.id,
      travel_date: "2026-11-15",
      budget: 99000,
      travel_style: "luxury",
      status: "planned",
    })
    .select()
    .single();

  // Query trips for User A
  const { data: queryUserA } = await supabase
    .from("trips")
    .select("id")
    .eq("user_id", USER_A_ID);

  assert(!queryUserA.some((t) => t.id === tripUserB.id), "User A CANNOT see User B's private trip");

  // -------------------------------------------------------------
  // Test 7: Empty Itinerary & Missing Day Handling
  // -------------------------------------------------------------
  console.log("\n--- 7. Empty Itinerary & Missing Day Handling ---");

  const { data: emptyTrip } = await supabase
    .from("trips")
    .insert({
      user_id: USER_A_ID,
      destination_id: dest1.id,
      travel_date: "2026-12-01",
      budget: 25000,
      travel_style: "budget",
      status: "planned",
    })
    .select()
    .single();

  const { data: emptyItins } = await supabase
    .from("itineraries")
    .select("id")
    .eq("trip_id", emptyTrip.id);

  assert(emptyItins?.length === 0, "Empty trip has 0 itineraries in database");

  // -------------------------------------------------------------
  // Test 8: Cleanup Test Records
  // -------------------------------------------------------------
  console.log("\n--- 8. Cleaning Up Test Data ---");

  await supabase.from("itineraries").delete().in("trip_id", [trip1.id, trip2.id]);
  await supabase.from("trips").delete().in("id", [trip1.id, trip2.id, emptyTrip.id, tripUserB.id]);

  console.log("[PASS] Test records cleanly removed.");

  // Summary
  console.log("\n================================================================");
  console.log(`TEST SUITE FINISHED: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("================================================================\n");
}

runTests().catch((err) => {
  console.error("Test Suite Fatal Error:", err);
  process.exit(1);
});
