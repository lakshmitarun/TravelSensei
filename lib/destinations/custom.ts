import type { SupabaseClient } from "@supabase/supabase-js";
import type { Destination } from "@/lib/recommendations";
import { searchLocations } from "@/lib/geocoding";

const MAX_NAME_LENGTH = 120;
const MIN_NAME_LENGTH = 2;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_CREATIONS = 10;

const USER_CREATION_TIMESTAMPS = new Map<string, number[]>();

export class CustomDestinationError extends Error {
  public status: number;
  public code: string;

  constructor(status: number, message: string, code: string) {
    super(message);
    this.name = "CustomDestinationError";
    this.status = status;
    this.code = code;
  }
}

export function clearCustomDestinationRateLimit(): void {
  USER_CREATION_TIMESTAMPS.clear();
}

export function normalizeDestinationName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

export function isValidDestinationName(name: string): boolean {
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) return false;
  // Reject HTML/script characters, SQL LIKE wildcards, or control characters
  if (/[<>{}%_\x00-\x1F\x7F]/.test(name)) return false;
  // Must contain at least 2 letters
  if ((name.match(/\p{L}/gu) || []).length < 2) return false;
  return true;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function isMatchingDestination(
  candidate: Destination,
  normalizedName: string,
  normalizedStateCountry: string,
  lat: number | null,
  lng: number | null
): boolean {
  if (candidate.name.trim().toLowerCase() !== normalizedName.toLowerCase()) {
    return false;
  }
  if (
    normalizedStateCountry &&
    candidate.state_country &&
    candidate.state_country.trim().toLowerCase() === normalizedStateCountry.toLowerCase()
  ) {
    return true;
  }
  if (
    lat !== null &&
    lng !== null &&
    typeof candidate.latitude === "number" &&
    typeof candidate.longitude === "number" &&
    Math.abs(candidate.latitude - lat) < 0.5 &&
    Math.abs(candidate.longitude - lng) < 0.5
  ) {
    return true;
  }
  // If neither country nor coords were supplied, reuse exact name match
  return !normalizedStateCountry && lat === null && lng === null;
}

function checkRateLimit(userId: string): void {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (USER_CREATION_TIMESTAMPS.get(userId) || []).filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_CREATIONS) {
    throw new CustomDestinationError(
      429,
      "Too many custom destinations created recently. Please wait a few minutes and try again.",
      "RATE_LIMITED"
    );
  }

  recent.push(now);
  USER_CREATION_TIMESTAMPS.set(userId, recent);
}

export interface CustomDestinationInput {
  name: string;
  stateCountry?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Resolves an existing destination or creates a validated custom destination
 * using trusted Open-Meteo geocoding and the restricted `create_custom_destination` RPC.
 */
export async function resolveOrCreateCustomDestination(
  supabase: SupabaseClient,
  userId: string,
  input: CustomDestinationInput
): Promise<Destination> {
  const normalizedName = normalizeDestinationName(input.name);
  if (!isValidDestinationName(normalizedName)) {
    throw new CustomDestinationError(
      400,
      "Invalid destination name. Must be 2–120 valid characters.",
      "INVALID_DESTINATION_NAME"
    );
  }

  const normalizedStateCountry = input.stateCountry
    ? normalizeDestinationName(input.stateCountry).slice(0, MAX_NAME_LENGTH)
    : "";

  const inputLat =
    typeof input.latitude === "number" &&
    isFinite(input.latitude) &&
    input.latitude >= -90 &&
    input.latitude <= 90
      ? input.latitude
      : null;
  const inputLng =
    typeof input.longitude === "number" &&
    isFinite(input.longitude) &&
    input.longitude >= -180 &&
    input.longitude <= 180
      ? input.longitude
      : null;

  // 1. Check if destination already exists (matching name + country/region or coordinate proximity)
  const { data: candidates, error: lookupError } = await supabase
    .from("destinations")
    .select("id, name, state_country, description, latitude, longitude, created_at")
    .ilike("name", escapeLikePattern(normalizedName))
    .limit(10);

  if (lookupError) {
    console.error("Destination lookup failed:", lookupError.message);
    throw new CustomDestinationError(
      500,
      "Failed to look up destination.",
      "DESTINATION_LOOKUP_ERROR"
    );
  }

  const existing = Array.isArray(candidates)
    ? (candidates as Destination[]).find((c) =>
        isMatchingDestination(c, normalizedName, normalizedStateCountry, inputLat, inputLng)
      )
    : undefined;

  if (existing) {
    return existing;
  }

  // 2. Enforce per-user rate limiting before external geocoding / RPC creation
  checkRateLimit(userId);

  // 3. Validate/resolve coordinates via trusted Open-Meteo geocoding
  let finalLat = inputLat;
  let finalLng = inputLng;
  let finalStateCountry = normalizedStateCountry;

  if (finalLat === null || finalLng === null) {
    try {
      const geoRes = await searchLocations({
        query: normalizedStateCountry ? `${normalizedName} ${normalizedStateCountry}` : normalizedName,
        count: 1,
        language: "en",
      });

      const best = geoRes.results?.[0];
      if (!best || typeof best.latitude !== "number" || typeof best.longitude !== "number") {
        throw new CustomDestinationError(
          400,
          `Could not verify location "${normalizedName}". Please select a valid city.`,
          "GEOCODING_NOT_FOUND"
        );
      }

      finalLat = best.latitude;
      finalLng = best.longitude;
      if (!finalStateCountry) {
        finalStateCountry = [best.admin1, best.country].filter(Boolean).join(", ");
      }
    } catch (err: unknown) {
      if (err instanceof CustomDestinationError) throw err;
      throw new CustomDestinationError(
        502,
        "Unable to verify destination coordinates right now. Please try again.",
        "GEOCODING_UNAVAILABLE"
      );
    }
  }

  // 4. Create via restricted SECURITY DEFINER RPC (works with admin-only RLS)
  const { data: rpcData, error: rpcError } = await supabase.rpc("create_custom_destination", {
    p_name: normalizedName,
    p_state_country: finalStateCountry || null,
    p_latitude: finalLat,
    p_longitude: finalLng,
  });

  if (rpcError || !rpcData) {
    const errCode = (rpcError as { code?: string } | null)?.code || "";
    console.error("Custom destination RPC failed:", rpcError?.message || "No row returned");

    if (errCode === "42883" || errCode === "PGRST202") {
      throw new CustomDestinationError(
        503,
        "Custom destination service is not yet configured in the database.",
        "RPC_NOT_CONFIGURED"
      );
    }
    if (errCode === "42501") {
      throw new CustomDestinationError(401, "Authentication required.", "UNAUTHORIZED");
    }
    if (errCode === "P0001" && rpcError?.message?.toLowerCase().includes("rate limit")) {
      throw new CustomDestinationError(
        429,
        "Too many custom destinations created recently. Please wait a few minutes and try again.",
        "RATE_LIMITED"
      );
    }
    if (errCode === "22023") {
      throw new CustomDestinationError(
        400,
        "Invalid destination parameters.",
        "INVALID_DESTINATION_PARAMS"
      );
    }

    throw new CustomDestinationError(
      500,
      "Failed to register custom destination.",
      "DESTINATION_CREATE_FAILED"
    );
  }

  return rpcData as Destination;
}
