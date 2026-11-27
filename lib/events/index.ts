import type { EventsQueryParams, EventsResponseData } from "./types";
import { StungEventsApiError } from "./types";
import { getTicketmasterEvents } from "./ticketmaster";

export * from "./types";
export {
  PRIMARY_STUNGEVENTS_URL,
  DEFAULT_TIMEOUT_MS,
  MIN_LIMIT,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  resolveCountryCode,
  buildEventsCacheKey,
  getFromCache,
  saveToCache,
  clearEventsCache,
  buildStungEventsUrl,
  mapStungEventsError,
  normalizeStungEvent,
  normalizeStungEventsResponse,
  getEvents as getStungEvents,
} from "./stungevents";
export * from "./ticketmaster";

/**
 * Active Events Provider Dispatcher:
 * Uses Ticketmaster Discovery API v2 when TICKETMASTER_API_KEY is configured.
 * The legacy StungEvents provider returns HTTP 410 Gone and is disabled.
 */
export async function getEvents(
  params: EventsQueryParams = {},
  options?: { signal?: AbortSignal }
): Promise<EventsResponseData> {
  if (process.env.TICKETMASTER_API_KEY?.trim()) {
    return getTicketmasterEvents(params, options);
  }

  throw new StungEventsApiError(
    503,
    "Events discovery service is currently unavailable. Configure TICKETMASTER_API_KEY to enable live events.",
    "EVENTS_SERVICE_UNAVAILABLE"
  );
}
