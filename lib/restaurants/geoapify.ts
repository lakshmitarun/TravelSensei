/**
 * Geoapify Places v2 Client for Nearby Restaurants (Primary Provider)
 * Reuses GEOAPIFY_API_KEY / GEOAPIFY_API_BASE_URL and falls back to Overpass
 * when Geoapify fails or is unconfigured.
 */

import {
  RestaurantItem,
  RestaurantsQueryParams,
  RestaurantsResponseData,
  OverpassRestaurantError,
} from "./types";
import {
  buildRestaurantsCacheKey,
  calculateDistanceMeters,
  getNearbyRestaurants as getNearbyRestaurantsFromOverpass,
} from "./overpass";

export const PRIMARY_GEOAPIFY_URL = "https://api.geoapify.com";
const GEOAPIFY_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 300;

interface GeoapifyPlaceProperties {
  place_id?: string;
  name?: string;
  formatted?: string;
  address_line1?: string;
  address_line2?: string;
  lat?: number;
  lon?: number;
  distance?: number;
  website?: string;
  opening_hours?: string;
  wheelchair?: string;
  catering?: {
    cuisine?: string;
  };
  contact?: {
    phone?: string;
  };
}

interface GeoapifyPlaceFeature {
  properties?: GeoapifyPlaceProperties;
  geometry?: {
    coordinates?: [number, number];
  };
}

interface GeoapifyPlacesResponse {
  features?: GeoapifyPlaceFeature[];
}

interface CacheEntry {
  data: RestaurantsResponseData;
  expiresAt: number;
}

interface InFlightEntry {
  promise: Promise<RestaurantsResponseData>;
  controller: AbortController;
  waiters: number;
}

const CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT = new Map<string, InFlightEntry>();

function createAbortError(message = "The operation was aborted."): Error {
  const err = new Error(message);
  err.name = "AbortError";
  return err;
}

function raceWithAbortSignal<T>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  onAbortCleanup?: () => void
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    onAbortCleanup?.();
    return Promise.reject(createAbortError());
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      onAbortCleanup?.();
      reject(createAbortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });

    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

export function clearGeoapifyRestaurantsCache(): void {
  CACHE.clear();
  IN_FLIGHT.clear();
}

function getFromCache(key: string): RestaurantsResponseData | null {
  const entry = CACHE.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    CACHE.delete(key);
    return null;
  }
  return entry.data;
}

function saveToCache(key: string, data: RestaurantsResponseData, ttlMs: number = CACHE_TTL_MS): void {
  if (CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = CACHE.keys().next().value;
    if (oldestKey) CACHE.delete(oldestKey);
  }
  CACHE.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

export function getGeoapifyRestaurantsConfig(): { apiKey: string; baseUrl: string } | null {
  const apiKey = process.env.GEOAPIFY_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (process.env.GEOAPIFY_API_BASE_URL || PRIMARY_GEOAPIFY_URL).replace(/\/+$/, "");
  return { apiKey, baseUrl };
}

export function buildGeoapifyRestaurantsUrl(
  baseUrl: string,
  params: {
    latitude: number;
    longitude: number;
    radius: number;
    limit: number;
    apiKey: string;
  }
): string {
  const searchParams = new URLSearchParams({
    categories: "catering.restaurant",
    filter: `circle:${params.longitude},${params.latitude},${params.radius}`,
    bias: `proximity:${params.longitude},${params.latitude}`,
    limit: String(params.limit),
    lang: "en",
    apiKey: params.apiKey,
  });
  return `${baseUrl}/v2/places?${searchParams.toString()}`;
}

export function normalizeGeoapifyRestaurants(
  raw: GeoapifyPlacesResponse,
  userLat: number,
  userLng: number,
  limit: number
): RestaurantItem[] {
  const features = Array.isArray(raw?.features) ? raw.features : [];
  const seenIds = new Set<string>();
  const normalized: RestaurantItem[] = [];

  for (let i = 0; i < features.length; i++) {
    const feature = features[i];
    if (!feature || typeof feature !== "object") continue;

    const props = feature.properties || {};
    const rawName = typeof props.name === "string" ? props.name.trim() : "";
    if (!rawName) continue; // Skip restaurants without valid names

    const coords = feature.geometry?.coordinates;
    const lat =
      typeof props.lat === "number" && isFinite(props.lat)
        ? props.lat
        : Array.isArray(coords) && typeof coords[1] === "number" && isFinite(coords[1])
        ? coords[1]
        : null;
    const lon =
      typeof props.lon === "number" && isFinite(props.lon)
        ? props.lon
        : Array.isArray(coords) && typeof coords[0] === "number" && isFinite(coords[0])
        ? coords[0]
        : null;

    if (lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      continue;
    }

    const id =
      typeof props.place_id === "string" && props.place_id.trim()
        ? props.place_id.trim()
        : `geoapify_rest_${i}_${lat.toFixed(5)}_${lon.toFixed(5)}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const distanceMeters =
      typeof props.distance === "number" && isFinite(props.distance)
        ? Math.round(props.distance)
        : calculateDistanceMeters(userLat, userLng, lat, lon);

    const address =
      typeof props.formatted === "string" && props.formatted.trim()
        ? props.formatted.trim()
        : [props.address_line1, props.address_line2]
            .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
            .join(", ") || null;

    normalized.push({
      id,
      name: rawName,
      latitude: lat,
      longitude: lon,
      cuisine: props.catering?.cuisine?.trim() || null,
      address,
      phone: props.contact?.phone?.trim() || null,
      website: props.website?.trim() || null,
      openingHours: props.opening_hours?.trim() || null,
      wheelchair: props.wheelchair?.trim() || null,
      distanceMeters,
      photo: null,
    });
  }

  normalized.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return normalized.slice(0, limit);
}

/**
 * Fetches nearby restaurants using Geoapify Places API v2 as primary provider,
 * falling back to Overpass if Geoapify is unconfigured or fails.
 */
export async function getNearbyRestaurants(
  params: RestaurantsQueryParams,
  options?: {
    signal?: AbortSignal;
    bypassCache?: boolean;
    timeoutMs?: number;
    cacheTtlMs?: number;
  }
): Promise<RestaurantsResponseData> {
  if (options?.signal?.aborted) {
    throw createAbortError();
  }

  const { latitude, longitude } = params;
  const radius =
    typeof params.radius === "number" && params.radius >= 500 && params.radius <= 10000
      ? params.radius
      : 3000;
  const limit =
    typeof params.limit === "number" && params.limit >= 1 && params.limit <= 50
      ? params.limit
      : 20;
  const timeoutMs =
    typeof options?.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : GEOAPIFY_TIMEOUT_MS;
  const cacheTtlMs =
    typeof options?.cacheTtlMs === "number" && options.cacheTtlMs >= 0
      ? options.cacheTtlMs
      : CACHE_TTL_MS;

  const cacheKey = buildRestaurantsCacheKey(latitude, longitude, radius, limit);
  if (!options?.bypassCache) {
    const cached = getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    const existing = IN_FLIGHT.get(cacheKey);
    if (existing) {
      existing.waiters += 1;
      return raceWithAbortSignal(existing.promise, options?.signal, () => {
        existing.waiters -= 1;
        if (existing.waiters <= 0) {
          existing.controller.abort();
          IN_FLIGHT.delete(cacheKey);
        }
      });
    }
  }

  const sharedController = new AbortController();

  const executeFetch = async (): Promise<RestaurantsResponseData> => {
    const config = getGeoapifyRestaurantsConfig();

    if (config) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const onSharedAbort = () => controller.abort();
      sharedController.signal.addEventListener("abort", onSharedAbort, { once: true });

      try {
        const url = buildGeoapifyRestaurantsUrl(config.baseUrl, {
          latitude,
          longitude,
          radius,
          limit,
          apiKey: config.apiKey,
        });

        const response = await fetch(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        sharedController.signal.removeEventListener("abort", onSharedAbort);

        if (!response.ok) {
          await response.text().catch(() => "");
          throw new Error(`Geoapify HTTP ${response.status}`);
        }

        const raw: GeoapifyPlacesResponse = await response.json();
        const restaurants = normalizeGeoapifyRestaurants(raw, latitude, longitude, limit);
        const result: RestaurantsResponseData = {
          restaurants,
          count: restaurants.length,
          radiusMeters: radius,
          provider: "geoapify",
        };
        saveToCache(cacheKey, result, cacheTtlMs);
        return result;
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        sharedController.signal.removeEventListener("abort", onSharedAbort);

        if (sharedController.signal.aborted) {
          throw createAbortError();
        }

        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[Restaurants] Geoapify failed (${msg}); falling back to Overpass.`);
      }
    }

    // Fallback to Overpass when Geoapify is unconfigured or fails
    try {
      const overpassResult = await getNearbyRestaurantsFromOverpass(
        { latitude, longitude, radius, limit },
        { signal: sharedController.signal, bypassCache: options?.bypassCache }
      );
      saveToCache(cacheKey, overpassResult, cacheTtlMs);
      return overpassResult;
    } catch (err: unknown) {
      if (sharedController.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
        throw createAbortError();
      }
      if (err instanceof OverpassRestaurantError) {
        throw err;
      }
      throw new OverpassRestaurantError(
        "Nearby restaurant service is temporarily unavailable.",
        502,
        "RESTAURANT_PROVIDER_UNAVAILABLE"
      );
    }
  };

  const entry: InFlightEntry = {
    promise: executeFetch().finally(() => {
      if (IN_FLIGHT.get(cacheKey) === entry) {
        IN_FLIGHT.delete(cacheKey);
      }
    }),
    controller: sharedController,
    waiters: 1,
  };

  if (!options?.bypassCache) {
    IN_FLIGHT.set(cacheKey, entry);
  }

  return raceWithAbortSignal(entry.promise, options?.signal, () => {
    entry.waiters -= 1;
    if (entry.waiters <= 0) {
      entry.controller.abort();
      if (IN_FLIGHT.get(cacheKey) === entry) {
        IN_FLIGHT.delete(cacheKey);
      }
    }
  });
}
