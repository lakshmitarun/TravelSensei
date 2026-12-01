import {
  parseLocalDate,
  getTripDateRange,
  getTripStatus,
  getDaySchedule,
  calculateTripProgress,
  getTodayDateString,
} from "../lib/trips/dates.ts";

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

async function runRegressionSuite() {
  console.log("================================================================");
  console.log("RUNNING TRIP STATUS LOGIC REGRESSION TEST SUITE");
  console.log("================================================================\n");

  const todayStr = getTodayDateString();
  console.log(`Reference Today Date: ${todayStr}\n`);

  // Sample mock itinerary builder helper
  function buildMockItinerary(tripId, dayCount, activitiesPerDay, completedCount) {
    let completedLeft = completedCount;
    return Array.from({ length: dayCount }, (_, dayIdx) => {
      const activities = Array.from({ length: activitiesPerDay }, (_, actIdx) => {
        const isDone = completedLeft > 0;
        if (isDone) completedLeft--;
        return {
          time: "Morning",
          activity: `Activity ${dayIdx + 1}.${actIdx + 1}`,
          completed: isDone,
        };
      });
      const dayAllDone = activities.length > 0 && activities.every((a) => a.completed);
      return {
        id: `itin-${tripId}-${dayIdx + 1}`,
        trip_id: tripId,
        day_number: dayIdx + 1,
        schedule_data: {
          title: `Day ${dayIdx + 1}`,
          completed: dayAllDone,
          activities,
        },
      };
    });
  }

  // --------------------------------------------------------------------------
  // Case 1: All activities completed before the trip end date → COMPLETED
  // (e.g. 15/15 activities completed for an active trip starting today)
  // --------------------------------------------------------------------------
  console.log("--- Test Case 1: All activities completed before end date ---");
  const trip1Itins = buildMockItinerary("trip-1", 5, 3, 15); // 5 days * 3 activities = 15 total, 15 completed
  const trip1Progress = calculateTripProgress(trip1Itins);
  assert(trip1Progress.totalActivities === 15, "Trip 1 has 15 total activities");
  assert(trip1Progress.completedActivities === 15, "Trip 1 has 15 completed activities");
  assert(trip1Progress.percentComplete === 100, "Trip 1 progress is 100%");
  assert(trip1Progress.isFullyComplete === true, "Trip 1 isFullyComplete is true");

  const trip1Status = getTripStatus(todayStr, 5, trip1Itins);
  assert(
    trip1Status === "Completed",
    `Trip with 15/15 activities completed displays as 'Completed' before end date (got '${trip1Status}')`
  );

  // Button logic verification for Trip 1
  const trip1IsInProgress = trip1Status === "In Progress";
  const trip1ButtonText = trip1IsInProgress ? "Continue Trip" : "View Itinerary";
  assert(
    trip1ButtonText === "View Itinerary",
    `Completed trip action button displays 'View Itinerary', NOT 'Continue Trip' (got '${trip1ButtonText}')`
  );

  // --------------------------------------------------------------------------
  // Case 2: Some activities completed during an active trip → IN PROGRESS
  // --------------------------------------------------------------------------
  console.log("\n--- Test Case 2: Some activities completed during active trip ---");
  const trip2Itins = buildMockItinerary("trip-2", 5, 3, 6); // 15 total, 6 completed
  const trip2Progress = calculateTripProgress(trip2Itins);
  assert(trip2Progress.totalActivities === 15, "Trip 2 has 15 total activities");
  assert(trip2Progress.completedActivities === 6, "Trip 2 has 6 completed activities");
  assert(trip2Progress.percentComplete === 40, "Trip 2 progress is 40%");
  assert(trip2Progress.isFullyComplete === false, "Trip 2 isFullyComplete is false");

  const trip2Status = getTripStatus(todayStr, 5, trip2Itins);
  assert(
    trip2Status === "In Progress",
    `Active trip with 6/15 activities completed displays as 'In Progress' (got '${trip2Status}')`
  );

  const trip2IsInProgress = trip2Status === "In Progress";
  const trip2ButtonText = trip2IsInProgress ? "Continue Trip" : "View Itinerary";
  assert(
    trip2ButtonText === "Continue Trip",
    `In-progress trip action button displays 'Continue Trip' (got '${trip2ButtonText}')`
  );

  // --------------------------------------------------------------------------
  // Case 3: Future trip with incomplete activities → UPCOMING
  // --------------------------------------------------------------------------
  console.log("\n--- Test Case 3: Future trip with incomplete activities ---");
  const futureDate = "2029-01-01";
  const trip3Itins = buildMockItinerary("trip-3", 3, 2, 0); // 6 total, 0 completed
  const trip3Progress = calculateTripProgress(trip3Itins);
  assert(trip3Progress.totalActivities === 6, "Trip 3 has 6 total activities");
  assert(trip3Progress.completedActivities === 0, "Trip 3 has 0 completed activities");
  assert(trip3Progress.isFullyComplete === false, "Trip 3 is not complete");

  const trip3Status = getTripStatus(futureDate, 3, trip3Itins);
  assert(
    trip3Status === "Upcoming",
    `Future trip with incomplete activities displays as 'Upcoming' (got '${trip3Status}')`
  );

  const trip3ButtonText = trip3Status === "In Progress" ? "Continue Trip" : "View Itinerary";
  assert(
    trip3ButtonText === "View Itinerary",
    `Future trip button displays 'View Itinerary' (got '${trip3ButtonText}')`
  );

  // Future trip with some activities done (e.g. 2/6) still displays Upcoming
  const trip3PartialItins = buildMockItinerary("trip-3-part", 3, 2, 2);
  const trip3PartialStatus = getTripStatus(futureDate, 3, trip3PartialItins);
  assert(
    trip3PartialStatus === "Upcoming",
    `Future trip with partial activities displays as 'Upcoming' (got '${trip3PartialStatus}')`
  );

  // --------------------------------------------------------------------------
  // Case 4: Past trip → follows existing completed-trip rules
  // --------------------------------------------------------------------------
  console.log("\n--- Test Case 4: Past trip follows existing completed rules ---");
  const pastDate = "2020-01-01";
  // Incomplete activities on a past trip
  const trip4Itins = buildMockItinerary("trip-4", 3, 2, 2); // 6 total, 2 completed
  const trip4Status = getTripStatus(pastDate, 3, trip4Itins);
  assert(
    trip4Status === "Completed",
    `Past trip with incomplete activities displays as 'Completed' by date rule (got '${trip4Status}')`
  );

  // Past trip with 0 activities
  const trip4NoActStatus = getTripStatus(pastDate, 3, []);
  assert(
    trip4NoActStatus === "Completed",
    `Past trip with no activities displays as 'Completed' by date rule (got '${trip4NoActStatus}')`
  );

  // --------------------------------------------------------------------------
  // Case 5: Empty itinerary → not automatically completed
  // --------------------------------------------------------------------------
  console.log("\n--- Test Case 5: Empty itinerary is not automatically completed ---");
  const emptyItins = [];
  const emptyProgress = calculateTripProgress(emptyItins);
  assert(emptyProgress.totalActivities === 0, "Empty itinerary has 0 activities");
  assert(emptyProgress.isFullyComplete === false, "Empty itinerary is NOT fully complete");

  // Active trip with empty itinerary
  const activeEmptyStatus = getTripStatus(todayStr, 5, emptyItins);
  assert(
    activeEmptyStatus === "In Progress",
    `Active trip with empty itinerary is 'In Progress', NOT 'Completed' (got '${activeEmptyStatus}')`
  );

  // Future trip with empty itinerary
  const futureEmptyStatus = getTripStatus(futureDate, 5, emptyItins);
  assert(
    futureEmptyStatus === "Upcoming",
    `Future trip with empty itinerary is 'Upcoming', NOT 'Completed' (got '${futureEmptyStatus}')`
  );

  // Itinerary with days but zero activities across all days
  const zeroActivitiesItins = [
    { id: "1", trip_id: "t-zero", day_number: 1, schedule_data: { activities: [] } },
    { id: "2", trip_id: "t-zero", day_number: 2, schedule_data: { activities: [] } },
  ];
  const zeroActProgress = calculateTripProgress(zeroActivitiesItins);
  assert(zeroActProgress.totalActivities === 0, "Days with empty activity arrays have 0 total activities");
  assert(zeroActProgress.isFullyComplete === false, "Zero activities itinerary is NOT fully complete");

  const zeroActActiveStatus = getTripStatus(todayStr, 2, zeroActivitiesItins);
  assert(
    zeroActActiveStatus === "In Progress",
    `Active trip with zero activities across days is 'In Progress', NOT 'Completed' (got '${zeroActActiveStatus}')`
  );

  // --------------------------------------------------------------------------
  // Case 6: Two trips → each trip's status and progress remain independent
  // (Completing Hyderabad must not affect Kerala)
  // --------------------------------------------------------------------------
  console.log("\n--- Case 6: Two trips calculated independently ---");
  const hyderabadItins = buildMockItinerary("hyd-trip", 5, 3, 15); // 15/15 complete
  const keralaItins = buildMockItinerary("kerala-trip", 5, 3, 5);  // 5/15 complete

  const hydProgress = calculateTripProgress(hyderabadItins);
  const keralaProgress = calculateTripProgress(keralaItins);

  const hydStatus = getTripStatus(todayStr, 5, hyderabadItins);
  const keralaStatus = getTripStatus(todayStr, 5, keralaItins);

  assert(hydProgress.percentComplete === 100, "Hyderabad progress is 100%");
  assert(keralaProgress.percentComplete === 33, `Kerala progress is 33% (got ${keralaProgress.percentComplete}%)`);
  assert(hydStatus === "Completed", `Hyderabad status is 'Completed' (got '${hydStatus}')`);
  assert(keralaStatus === "In Progress", `Kerala status remains 'In Progress' (got '${keralaStatus}')`);

  const hydButton = hydStatus === "In Progress" ? "Continue Trip" : "View Itinerary";
  const keralaButton = keralaStatus === "In Progress" ? "Continue Trip" : "View Itinerary";
  assert(hydButton === "View Itinerary", `Hyderabad button is 'View Itinerary' (got '${hydButton}')`);
  assert(keralaButton === "Continue Trip", `Kerala button is 'Continue Trip' (got '${keralaButton}')`);

  // --------------------------------------------------------------------------
  // Case 7: Uncompleting an activity on Hyderabad reverts status to In Progress
  // --------------------------------------------------------------------------
  console.log("\n--- Case 7: Reverting completed activity reverts status ---");
  const uncompletedHyd = buildMockItinerary("hyd-trip", 5, 3, 14); // 14/15 complete
  const uncompletedHydStatus = getTripStatus(todayStr, 5, uncompletedHyd);
  assert(
    uncompletedHydStatus === "In Progress",
    `Trip with 14/15 activities reverted to 'In Progress' (got '${uncompletedHydStatus}')`
  );

  console.log("\n================================================================");
  console.log(`ALL REGRESSION TESTS PASSED: ${passedTests}/${totalTests}`);
  console.log("================================================================\n");
}

runRegressionSuite().catch((err) => {
  console.error("Test Suite Fatal Error:", err);
  process.exit(1);
});
