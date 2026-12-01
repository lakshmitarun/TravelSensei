import assert from "assert";
import {
  cosineSimilarity,
  rankEncodedDestinationsBySimilarity,
  calculateDestinationSimilarities,
} from "../lib/recommendations/similarity.ts";
import {
  encodeDestinationVector,
  encodeUserPreferencesVector,
  FEATURE_DIMENSIONS,
} from "../lib/recommendations/features.ts";

let totalTests = 0;
let passedTests = 0;

function logPass(message) {
  totalTests++;
  passedTests++;
  console.log(`[PASS] ${message}`);
}

async function runCosineSimilarityTestSuite() {
  console.log("=================================================");
  console.log("TRAVELSENSEI COSINE SIMILARITY TEST SUITE");
  console.log("=================================================\n");

  // -------------------------------------------------------------
  // Section 1: Mathematical Correctness
  // -------------------------------------------------------------
  console.log("--- Section 1: Mathematical Correctness ---");

  // 1. Identical vectors -> similarity 1.0
  const vecA = [1, 0, 1, 0.5, 0];
  const vecAClone = [1, 0, 1, 0.5, 0];
  const simIdentical = cosineSimilarity(vecA, vecAClone);
  assert.strictEqual(simIdentical, 1, "Identical vectors must have similarity exactly 1.0");
  logPass("1. Identical vectors have cosine similarity of 1.0");

  // 2. Orthogonal vectors -> similarity 0.0
  const vecOrthA = [1, 0, 0, 0];
  const vecOrthB = [0, 1, 0, 0];
  const simOrth = cosineSimilarity(vecOrthA, vecOrthB);
  assert.strictEqual(simOrth, 0, "Orthogonal vectors must have similarity exactly 0.0");
  logPass("2. Orthogonal vectors have cosine similarity of 0.0");

  // 3. Known vector calculation with hand-computed truth:
  // v1 = [1, 2, 3], v2 = [4, 5, 6]
  // dot = 1*4 + 2*5 + 3*6 = 4 + 10 + 18 = 32
  // ||v1|| = sqrt(1^2 + 2^2 + 3^2) = sqrt(14)
  // ||v2|| = sqrt(4^2 + 5^2 + 6^2) = sqrt(77)
  // cos = 32 / (sqrt(14) * sqrt(77)) = 32 / sqrt(1078) ≈ 0.974631848 -> 0.974632
  const knownA = [1, 2, 3];
  const knownB = [4, 5, 6];
  const simKnown = cosineSimilarity(knownA, knownB);
  assert.strictEqual(simKnown, 0.974632, "Manual calculation matches 0.974632");
  logPass("3. Hand-computed expected cosine value verified (0.974632)");

  // 4. Opposing vectors (with negative inputs)
  const negA = [1, 0];
  const negB = [-1, 0];
  const simOpp = cosineSimilarity(negA, negB);
  assert.strictEqual(simOpp, -1, "Opposing vectors have cosine similarity of -1.0");
  logPass("4. Opposing vectors have cosine similarity of -1.0");

  // -------------------------------------------------------------
  // Section 2: Edge Cases & Robustness
  // -------------------------------------------------------------
  console.log("\n--- Section 2: Edge Cases & Robustness ---");

  // 5. Zero vector vs Non-zero vector
  const zeroVec = [0, 0, 0, 0];
  const nonZeroVec = [1, 0, 1, 0];
  const simZeroNonZero = cosineSimilarity(zeroVec, nonZeroVec);
  assert.strictEqual(simZeroNonZero, 0, "Zero vs non-zero vector returns 0 without error");
  logPass("5. Zero vector vs non-zero vector safely returns 0");

  // 6. Zero vector vs Zero vector
  const simZeroZero = cosineSimilarity(zeroVec, zeroVec);
  assert.strictEqual(simZeroZero, 0, "Zero vs zero vector returns 0 without division by zero");
  logPass("6. Zero vector vs zero vector safely returns 0 (no NaN/Infinity)");

  // 7. Mismatched vector lengths
  const vecLen3 = [1, 2, 3];
  const vecLen4 = [1, 2, 3, 4];
  const simMismatched = cosineSimilarity(vecLen3, vecLen4);
  assert.strictEqual(simMismatched, 0, "Mismatched dimensions safely returns 0");
  logPass("7. Mismatched vector dimensions safely returns 0");

  // 8. Empty vectors
  assert.strictEqual(cosineSimilarity([], []), 0, "Empty vectors return 0");
  assert.strictEqual(cosineSimilarity([1], []), 0, "Empty vector B returns 0");
  logPass("8. Empty vectors safely return 0");

  // 9. Non-array or malformed inputs
  assert.strictEqual(cosineSimilarity(null, [1, 2]), 0, "null input returns 0");
  assert.strictEqual(cosineSimilarity([1, 2], undefined), 0, "undefined input returns 0");
  logPass("9. Non-array / null / undefined inputs safely return 0");

  // 10. Very small values
  const tinyA = [1e-9, 1e-9];
  const tinyB = [1e-9, 1e-9];
  const simTiny = cosineSimilarity(tinyA, tinyB);
  assert.strictEqual(simTiny, 1, "Very small values compute accurately to 1.0");
  logPass("10. Very small floating-point numbers handle scaling without precision loss");

  // -------------------------------------------------------------
  // Section 3: Determinism & Immutability
  // -------------------------------------------------------------
  console.log("\n--- Section 3: Determinism & Immutability ---");

  const mutableA = [0.2, 0.4, 0.6, 0.8];
  const mutableB = [0.1, 0.3, 0.5, 0.7];
  const origACopy = [...mutableA];
  const origBCopy = [...mutableB];

  const res1 = cosineSimilarity(mutableA, mutableB);
  const res2 = cosineSimilarity(mutableA, mutableB);
  assert.strictEqual(res1, res2, "Same input produces identical output");
  assert.deepStrictEqual(mutableA, origACopy, "Input vector A is not mutated");
  assert.deepStrictEqual(mutableB, origBCopy, "Input vector B is not mutated");
  logPass("11. Input immutability & deterministic idempotency verified");

  // -------------------------------------------------------------
  // Section 4: Destination Ranking & Vector Matching
  // -------------------------------------------------------------
  console.log("\n--- Section 4: Destination Ranking & Vector Matching ---");

  const sampleDestinations = [
    {
      id: "dest-beach-01",
      name: "Goa Beach Resort",
      state_country: "Goa, India",
      description: "Tropical beaches and seaside water sports",
      latitude: 15.2993,
      longitude: 74.124,
      travel_styles: ["beach", "relaxation"],
      budget_level: "moderate",
      destination_type: "beach",
      ideal_duration: 4,
      activities: ["beach relaxation", "water sports"],
      best_season: ["winter"],
    },
    {
      id: "dest-nature-02",
      name: "Kerala Houseboats",
      state_country: "Kerala, India",
      description: "Lush tropical backwaters and nature cruises",
      latitude: 9.4981,
      longitude: 76.3388,
      travel_styles: ["nature", "relaxation"],
      budget_level: "moderate",
      destination_type: "nature",
      ideal_duration: 5,
      activities: ["houseboat cruise", "nature walk"],
      best_season: ["winter"],
    },
    {
      id: "dest-heritage-03",
      name: "Jaipur Forts",
      state_country: "Rajasthan, India",
      description: "Historic palaces, forts, and royal heritage",
      latitude: 26.9124,
      longitude: 75.7873,
      travel_styles: ["heritage", "history", "culture"],
      budget_level: "budget",
      destination_type: "heritage",
      ideal_duration: 3,
      activities: ["fort palace visit", "cultural events"],
      best_season: ["winter"],
    },
  ];

  // User preferences targeting beach & relaxation
  const beachPreferences = {
    travel_style: "beach",
    budget: 45000, // moderate
    duration: 4,
    season: "winter",
  };

  const userEncoded = encodeUserPreferencesVector(beachPreferences);
  const destsEncoded = sampleDestinations.map((d) => ({
    ...encodeDestinationVector(d),
    destination: d,
  }));

  const rankedResults = rankEncodedDestinationsBySimilarity(userEncoded, destsEncoded);
  assert.strictEqual(rankedResults.length, 3, "All 3 destinations scored and ranked");

  // Goa should be #1 for beach preferences
  assert.strictEqual(rankedResults[0].destination_name, "Goa Beach Resort", "Top match is Goa Beach Resort");
  assert(rankedResults[0].similarity > rankedResults[1].similarity, "Goa similarity is strictly higher than 2nd place");
  assert(rankedResults[1].similarity > rankedResults[2].similarity, "Kerala similarity is higher than Jaipur for beach style");
  logPass("12. Destination ranking orders candidates descending by cosine similarity");

  // Top-N parameter test
  const top2Results = calculateDestinationSimilarities(userEncoded, destsEncoded, 2);
  assert.strictEqual(top2Results.length, 2, "Top-N (2) returns exactly 2 results");
  assert.strictEqual(top2Results[0].destination_id, rankedResults[0].destination_id, "Top 1 item is identical");
  assert.strictEqual(top2Results[1].destination_id, rankedResults[1].destination_id, "Top 2 item is identical");
  logPass("13. Top-N slice returns correct subset without score alteration");

  // Tie-breaker test with identical vectors
  const tieUserVec = { vector: new Array(FEATURE_DIMENSIONS).fill(0.5) };
  const tieDestVectors = [
    { destination_id: "id-b", destination_name: "Zeta Hills", vector: new Array(FEATURE_DIMENSIONS).fill(0.5) },
    { destination_id: "id-a", destination_name: "Alpha Valley", vector: new Array(FEATURE_DIMENSIONS).fill(0.5) },
    { destination_id: "id-c", destination_name: "Beta Beach", vector: new Array(FEATURE_DIMENSIONS).fill(0.5) },
  ];

  const tieRanked = rankEncodedDestinationsBySimilarity(tieUserVec, tieDestVectors);
  assert.strictEqual(tieRanked[0].destination_name, "Alpha Valley", "Ties broken alphabetically: Alpha Valley first");
  assert.strictEqual(tieRanked[1].destination_name, "Beta Beach", "Ties broken alphabetically: Beta Beach second");
  assert.strictEqual(tieRanked[2].destination_name, "Zeta Hills", "Ties broken alphabetically: Zeta Hills third");
  logPass("14. Deterministic tie-breaking by destination name ascending");

  // -------------------------------------------------------------
  // Section 5: Separation from Deterministic Scorer
  // -------------------------------------------------------------
  console.log("\n--- Section 5: Separation from Deterministic Scorer ---");

  const { scoreDestination, generateRecommendations } = await import("../lib/recommendations/scorer.ts");
  const baselineRecs = generateRecommendations(sampleDestinations, beachPreferences);
  assert(Array.isArray(baselineRecs) && baselineRecs.length === 3, "Baseline scorer runs independently");
  assert(typeof baselineRecs[0].score === "number" && baselineRecs[0].score >= 0 && baselineRecs[0].score <= 100, "Baseline scorer uses [0, 100] score");
  assert(typeof rankedResults[0].similarity === "number" && rankedResults[0].similarity >= 0 && rankedResults[0].similarity <= 1, "ML matcher uses [0, 1] similarity");
  logPass("15. ML cosine similarity remains clean and decoupled from baseline scorer");

  console.log("\n=================================================");
  console.log(`ALL COSINE SIMILARITY TESTS PASSED: ${passedTests}/${totalTests}`);
  console.log("=================================================\n");
}

runCosineSimilarityTestSuite().catch((err) => {
  console.error("\n[TEST FAILED]:", err);
  process.exit(1);
});
