import { NextResponse } from "next/server";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const RATE_LIMIT_STORE = new Map<string, RateLimitEntry>();
const MAX_STORE_ENTRIES = 5000;

/**
 * Extracts a normalized client IP address from standard proxy headers.
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "local";
}

function pruneExpiredEntries(now: number): void {
  for (const [key, entry] of RATE_LIMIT_STORE.entries()) {
    if (now >= entry.resetAt) {
      RATE_LIMIT_STORE.delete(key);
    }
  }
  // If still above cap, evict oldest entries
  while (RATE_LIMIT_STORE.size >= MAX_STORE_ENTRIES) {
    const firstKey = RATE_LIMIT_STORE.keys().next().value;
    if (!firstKey) break;
    RATE_LIMIT_STORE.delete(firstKey);
  }
}

/**
 * Checks and increments a fixed-window in-memory rate limit counter.
 * Note: For multi-instance horizontal scaling, back this with Redis/Supabase.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = RATE_LIMIT_STORE.get(key);

  if (!existing || now >= existing.resetAt) {
    if (RATE_LIMIT_STORE.size >= MAX_STORE_ENTRIES) {
      pruneExpiredEntries(now);
    }
    RATE_LIMIT_STORE.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * Standard 429 Too Many Requests JSON response with Retry-After header.
 */
export function rateLimitResponse(
  retryAfterSeconds: number,
  message = "Too many requests. Please wait a moment before trying again."
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      message,
      error: message,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}
