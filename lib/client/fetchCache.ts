/**
 * Lightweight client-side in-flight deduplication and short-TTL cache
 * for shared GET endpoints (/api/auth/me, /api/trips, /api/destinations).
 * Prevents duplicate requests from React Strict Mode double-mounts,
 * multiple sibling components, and rapid navigation.
 */

interface CacheEntry {
  status: number;
  ok: boolean;
  data: unknown;
  expiresAt: number;
}

const RESPONSE_CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT = new Map<string, Promise<CacheEntry>>();

export async function fetchJsonCached<T = unknown>(
  url: string,
  ttlMs: number = 15000
): Promise<{ ok: boolean; status: number; data: T }> {
  const cached = RESPONSE_CACHE.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    return { ok: cached.ok, status: cached.status, data: cached.data as T };
  }

  const existing = IN_FLIGHT.get(url);
  if (existing) {
    const entry = await existing;
    return { ok: entry.ok, status: entry.status, data: entry.data as T };
  }

  const promise = (async (): Promise<CacheEntry> => {
    const res = await fetch(url);
    const data = await res.json().catch(() => ({}));
    const entry: CacheEntry = {
      status: res.status,
      ok: res.ok,
      data,
      expiresAt: Date.now() + ttlMs,
    };
    if (res.ok) {
      RESPONSE_CACHE.set(url, entry);
    }
    return entry;
  })().finally(() => {
    IN_FLIGHT.delete(url);
  });

  IN_FLIGHT.set(url, promise);
  const result = await promise;
  return { ok: result.ok, status: result.status, data: result.data as T };
}

export function invalidateFetchCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    RESPONSE_CACHE.clear();
    return;
  }
  for (const key of RESPONSE_CACHE.keys()) {
    if (key.startsWith(urlPrefix)) {
      RESPONSE_CACHE.delete(key);
    }
  }
}
