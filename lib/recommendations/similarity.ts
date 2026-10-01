import type {
  Destination,
  EncodedUserVector,
  EncodedDestinationVector,
  DestinationSimilarityResult,
} from "./types";

/**
 * Computes the cosine similarity between two numerical vectors.
 * Formula: similarity(A, B) = (A · B) / (||A|| × ||B||)
 *
 * Requirements:
 * - Accepts two numerical vectors.
 * - Safe handling of mismatched dimensions, empty vectors, or non-array inputs (returns 0).
 * - Safe handling of zero vectors (returns 0, prevents division by zero).
 * - Never returns NaN or Infinity.
 * - Non-mutating: does not modify input vectors.
 * - Results are bounded in [-1, 1] (or [0, 1] for non-negative feature vectors).
 */
export function cosineSimilarity(
  vectorA: readonly number[] | number[],
  vectorB: readonly number[] | number[]
): number {
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length === 0 ||
    vectorB.length === 0 ||
    vectorA.length !== vectorB.length
  ) {
    return 0;
  }

  let dotProduct = 0;
  let normASq = 0;
  let normBSq = 0;

  for (let i = 0; i < vectorA.length; i++) {
    const a = vectorA[i];
    const b = vectorB[i];

    if (
      typeof a !== "number" ||
      typeof b !== "number" ||
      isNaN(a) ||
      isNaN(b) ||
      !isFinite(a) ||
      !isFinite(b)
    ) {
      continue;
    }

    dotProduct += a * b;
    normASq += a * a;
    normBSq += b * b;
  }

  // Zero-vector safety: if either vector magnitude is 0, similarity is 0
  if (normASq <= 0 || normBSq <= 0) {
    return 0;
  }

  const normA = Math.sqrt(normASq);
  const normB = Math.sqrt(normBSq);
  const denominator = normA * normB;

  if (denominator <= 0 || isNaN(denominator) || !isFinite(denominator)) {
    return 0;
  }

  const rawSim = dotProduct / denominator;

  if (isNaN(rawSim) || !isFinite(rawSim)) {
    return 0;
  }

  // Clamp floating-point imprecision to [-1, 1]
  const clamped = Math.max(-1, Math.min(1, rawSim));

  // Round cleanly to 6 decimal places for deterministic floating-point precision
  return Number(clamped.toFixed(6));
}

/**
 * Calculates cosine similarity for multiple encoded destination vectors against a user vector,
 * and returns ranked results sorted descending by similarity.
 *
 * Ties are broken deterministically by destination_name ascending, then destination_id ascending.
 * Supports optional topN selection without altering calculated scores.
 */
export function rankEncodedDestinationsBySimilarity(
  userVector: EncodedUserVector | { vector: readonly number[] | number[] },
  destinationVectors: Array<
    | EncodedDestinationVector
    | {
        destination_id: string;
        destination_name: string;
        vector: readonly number[] | number[];
        destination?: Destination;
      }
  >,
  topN?: number
): DestinationSimilarityResult[] {
  if (
    !userVector ||
    !userVector.vector ||
    !Array.isArray(destinationVectors) ||
    destinationVectors.length === 0
  ) {
    return [];
  }

  const results: DestinationSimilarityResult[] = destinationVectors.map((item) => {
    const similarity = cosineSimilarity(userVector.vector, item.vector);
    return {
      destination_id: item.destination_id,
      destination_name: item.destination_name,
      similarity,
      destination: "destination" in item ? item.destination : undefined,
    };
  });

  // Sort descending by similarity, break ties deterministically by destination name, then ID
  results.sort((a, b) => {
    if (b.similarity !== a.similarity) {
      return b.similarity - a.similarity;
    }
    const nameCmp = a.destination_name.localeCompare(b.destination_name);
    if (nameCmp !== 0) {
      return nameCmp;
    }
    return a.destination_id.localeCompare(b.destination_id);
  });

  if (typeof topN === "number" && topN > 0) {
    return results.slice(0, topN);
  }

  return results;
}

/**
 * Alias for rankEncodedDestinationsBySimilarity
 */
export const calculateDestinationSimilarities = rankEncodedDestinationsBySimilarity;
