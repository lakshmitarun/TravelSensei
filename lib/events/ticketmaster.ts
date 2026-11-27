/**
 * Ticketmaster Discovery API v2 Server Provider Client
 * Reference: https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/
 */

import type {
  EventItem,
  EventsQueryParams,
  EventsResponseData,
} from "./types";
import { StungEventsApiError } from "./types";
import {
  buildEventsCacheKey,
  resolveCountryCode,
  MIN_LIMIT,
  MAX_LIMIT,
  DEFAULT_LIMIT,
} from "./stungevents";

export const PRIMARY_TICKETMASTER_URL = "https://app.ticketmaster.com";
const TICKETMASTER_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 300;

interface RawTmImage {
  ratio?: string;
  url?: string;
  width?: number;
  fallback?: boolean;
}

interface RawTmVenue {
  name?: string;
  city?: { name?: string };
  state?: { name?: string };
  country?: { name?: string; countryCode?: string };
  address?: { line1?: string };
  location?: { latitude?: string; longitude?: string };
}

interface RawTmClassification {
  segment?: { name?: string };
  genre?: { name?: string };
}

interface RawTmEvent {
  id?: string;
  name?: string;
  info?: string;
  pleaseNote?: string;
  url?: string;
  images?: RawTmImage[];
  dates?: {
    start?: { dateTime?: string; localDate?: string };
    end?: { dateTime?: string; localDate?: string };
    timezone?: string;
    status?: { code?: string };
  };
  classifications?: RawTmClassification[];
  priceRanges?: Array<{ min?: number; max?: number; currency?: string }>;
  _embedded?: {
    venues?: RawTmVenue[];
  };
}

interface RawTmDiscoveryResponse {
  _embedded?: {
    events?: RawTmEvent[];
  };
  page?: {
    size?: number;
    totalElements?: number;
    number?: number;
  };
}

interface CacheEntry {
  data: EventsResponseData;
  expiresAt: number;
}

interface InFlightEntry {
  promise: Promise<EventsResponseData>;
  controller: AbortController;
  waiters: number;
}

const CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT = new Map<string, InFlightEntry>();

const CATEGORY_TO_CLASSIFICATION: Record<string, string> = {
  concerts: "Music",
  festivals: "Festival",
  sports: "Sports",
  theatre: "Arts & Theatre",
  nightlife: "Music",
  art_galleries: "Arts & Theatre",
};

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

export function clearTicketmasterCache(): void {
  CACHE.clear();
  IN_FLIGHT.clear();
}

export function getTicketmasterConfig(): { apiKey: string; baseUrl: string } {
  const apiKey = process.env.TICKETMASTER_API_KEY?.trim();
  if (!apiKey) {
    throw new StungEventsApiError(
      503,
      "Events discovery service is not configured. Missing API key.",
      "MISSING_API_KEY"
    );
  }
  const baseUrl = (process.env.TICKETMASTER_API_BASE_URL || PRIMARY_TICKETMASTER_URL).replace(/\/+$/, "");
  return { apiKey, baseUrl };
}

function toIsoUtc(dateStr?: string): string | undefined {
  if (!dateStr || !dateStr.trim()) return undefined;
  const parsed = new Date(dateStr.trim());
  if (isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function buildTicketmasterUrl(
  baseUrl: string,
  apiKey: string,
  params: EventsQueryParams
): string {
  const searchParams = new URLSearchParams({ apikey: apiKey });

  if (params.city && params.city.trim()) {
    searchParams.set("city", params.city.trim());
  }

  const countryCode = resolveCountryCode(params.country);
  if (countryCode) {
    searchParams.set("countryCode", countryCode);
  }

  if (params.category && params.category.trim()) {
    const cat = params.category.trim().toLowerCase();
    const mapped = CATEGORY_TO_CLASSIFICATION[cat];
    if (mapped) {
      searchParams.set("classificationName", mapped);
    }
  }

  if (params.query && params.query.trim()) {
    searchParams.set("keyword", params.query.trim());
  }

  const startIso = toIsoUtc(params.startDate);
  if (startIso) searchParams.set("startDateTime", startIso);

  const endIso = toIsoUtc(params.endDate);
  if (endIso) searchParams.set("endDateTime", endIso);

  const limit = Math.max(MIN_LIMIT, Math.min(MAX_LIMIT, params.limit ?? DEFAULT_LIMIT));
  const page = Math.max(1, params.page ?? 1);
  searchParams.set("size", String(limit));
  searchParams.set("page", String(page - 1));

  return `${baseUrl}/discovery/v2/events.json?${searchParams.toString()}`;
}

function pickBestImage(images?: RawTmImage[]): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;
  const nonFallback = images.filter((img) => img.url && img.url.startsWith("http") && !img.fallback);
  const candidates = nonFallback.length > 0 ? nonFallback : images.filter((img) => img.url && img.url.startsWith("http"));
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const aWide = a.ratio === "16_9" ? 1 : 0;
    const bWide = b.ratio === "16_9" ? 1 : 0;
    if (aWide !== bWide) return bWide - aWide;
    return (b.width ?? 0) - (a.width ?? 0);
  });

  return candidates[0].url || null;
}

export function normalizeTicketmasterEvent(raw: RawTmEvent): EventItem {
  const venue = raw._embedded?.venues?.[0];
  const classification = raw.classifications?.[0];
  const price = raw.priceRanges?.[0];

  const latNum = venue?.location?.latitude ? Number(venue.location.latitude) : NaN;
  const lonNum = venue?.location?.longitude ? Number(venue.location.longitude) : NaN;

  const addressParts = [
    venue?.address?.line1?.trim(),
    venue?.city?.name?.trim(),
    venue?.state?.name?.trim(),
    venue?.country?.name?.trim(),
  ].filter((v): v is string => Boolean(v));

  return {
    id: raw.id?.trim() || `tm_${Math.random().toString(36).slice(2, 10)}`,
    title: raw.name?.trim() || "Untitled Event",
    description: raw.info?.trim() || raw.pleaseNote?.trim() || null,
    startDate: raw.dates?.start?.dateTime || raw.dates?.start?.localDate || null,
    endDate: raw.dates?.end?.dateTime || raw.dates?.end?.localDate || null,
    timezone: raw.dates?.timezone || null,
    venueName: venue?.name?.trim() || null,
    venueAddress: addressParts.length > 0 ? addressParts.join(", ") : null,
    city: venue?.city?.name?.trim() || null,
    country: venue?.country?.countryCode?.trim() || venue?.country?.name?.trim() || null,
    latitude: isFinite(latNum) ? latNum : null,
    longitude: isFinite(lonNum) ? lonNum : null,
    category: classification?.segment?.name?.trim() || null,
    subcategory: classification?.genre?.name?.trim() || null,
    imageUrl: pickBestImage(raw.images),
    eventUrl: raw.url && raw.url.startsWith("http") ? raw.url : null,
    ticketUrl: raw.url && raw.url.startsWith("http") ? raw.url : null,
    priceMin: typeof price?.min === "number" && isFinite(price.min) ? price.min : null,
    priceMax: typeof price?.max === "number" && isFinite(price.max) ? price.max : null,
    currency: price?.currency?.trim() || null,
    status: raw.dates?.status?.code?.trim() || null,
    source: "ticketmaster",
    provider: "ticketmaster",
  };
}

export function mapTicketmasterError(status: number): StungEventsApiError {
  switch (status) {
    case 400:
      return new StungEventsApiError(400, "Invalid events query parameters.", "BAD_REQUEST");
    case 401:
    case 403:
      return new StungEventsApiError(
        502,
        "Events provider authentication failed. Please verify provider credentials.",
        "PROVIDER_AUTH_ERROR"
      );
    case 429:
      return new StungEventsApiError(
        429,
        "Events service is currently rate limited. Please try again shortly.",
        "RATE_LIMITED"
      );
    case 504:
      return new StungEventsApiError(504, "Events discovery service request timed out.", "GATEWAY_TIMEOUT");
    default:
      return new StungEventsApiError(
        502,
        "Events discovery service is temporarily unavailable.",
        "PROVIDER_UNAVAILABLE"
      );
  }
}

export async function getTicketmasterEvents(
  params: EventsQueryParams = {},
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<EventsResponseData> {
  if (options?.signal?.aborted) {
    throw createAbortError();
  }

  const limit = Math.max(MIN_LIMIT, Math.min(MAX_LIMIT, params.limit ?? DEFAULT_LIMIT));
  const page = Math.max(1, params.page ?? 1);
  const normalizedCountry = resolveCountryCode(params.country);
  const normalizedParams: EventsQueryParams = {
    ...params,
    country: normalizedCountry,
    limit,
    page,
  };

  const cacheKey = `tm|${buildEventsCacheKey(normalizedParams)}`;
  const cached = CACHE.get(cacheKey);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached.data;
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

  const { apiKey, baseUrl } = getTicketmasterConfig();
  const requestUrl = buildTicketmasterUrl(baseUrl, apiKey, normalizedParams);
  const timeoutMs =
    typeof options?.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : TICKETMASTER_TIMEOUT_MS;

  const sharedController = new AbortController();

  const executeFetch = async (): Promise<EventsResponseData> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const onSharedAbort = () => controller.abort();
    sharedController.signal.addEventListener("abort", onSharedAbort, { once: true });

    let response: Response;
    try {
      response = await fetch(requestUrl, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      });
    } catch {
      clearTimeout(timeoutId);
      sharedController.signal.removeEventListener("abort", onSharedAbort);
      if (sharedController.signal.aborted) {
        throw createAbortError();
      }
      throw mapTicketmasterError(504);
    } finally {
      clearTimeout(timeoutId);
      sharedController.signal.removeEventListener("abort", onSharedAbort);
    }

    if (!response.ok) {
      await response.text().catch(() => "");
      throw mapTicketmasterError(response.status);
    }

    let rawData: RawTmDiscoveryResponse;
    try {
      rawData = (await response.json()) as RawTmDiscoveryResponse;
    } catch {
      throw new StungEventsApiError(
        502,
        "Events service returned an invalid response format.",
        "INVALID_PROVIDER_RESPONSE"
      );
    }

    const rawEvents = Array.isArray(rawData?._embedded?.events) ? rawData._embedded.events : [];
    const events = rawEvents.map(normalizeTicketmasterEvent);
    const total =
      typeof rawData?.page?.totalElements === "number" && isFinite(rawData.page.totalElements)
        ? rawData.page.totalElements
        : events.length;

    const result: EventsResponseData = {
      events,
      total,
      page,
      limit,
      provider: "ticketmaster",
    };

    if (CACHE.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = CACHE.keys().next().value;
      if (oldestKey) CACHE.delete(oldestKey);
    }
    CACHE.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
    return result;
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

  IN_FLIGHT.set(cacheKey, entry);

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
