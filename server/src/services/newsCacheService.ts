
import {
  fetchNews,
  NewsServiceError,
} from "./newsService.js";

import type {
  NewsQuery,
  NewsResponse,
} from "../types/news.types.js";

// ==========================================
// CACHE CONFIGURATION
// ==========================================

const TODAY_TTL = 15 * 60 * 1000;

const HISTORICAL_TTL = 24 * 60 * 60 * 1000;

const REFRESH_COOLDOWN = 60 * 1000;

const REQUEST_INTERVAL = 1000;

const MAX_CACHE_ENTRIES = 200;

const MAX_PENDING_REQUESTS = 20;

const MAX_STALE_AGE = 48 * 60 * 60 * 1000;

// ==========================================
// TYPES
// ==========================================

interface CacheEntry {
  data: NewsResponse;
  cachedAt: number;
  expiresAt: number;
}

export interface CachedNewsResponse
  extends NewsResponse {

  cacheStatus: "HIT" | "MISS" | "STALE";

  cachedAt: string;
}

// ==========================================
// MEMORY STORAGE
// ==========================================

const cache = new Map<string, CacheEntry>();

const pendingRequests = new Map<
  string,
  Promise<CachedNewsResponse>
>();

let lastRequestAt = 0;

let requestQueue: Promise<void> =
  Promise.resolve();

// ==========================================
// CACHE STATISTICS
// ==========================================

const statistics = {
  hits: 0,
  misses: 0,
  externalRequests: 0,
  deduplicatedRequests: 0,
  staleResponses: 0,
  failedRequests: 0,
};

// ==========================================
// GET TODAY'S DATE IN INDIA
// ==========================================

function getTodayInIndia(): string {

  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const getPart = (type: string) =>
    parts.find(part => part.type === type)?.value;

  return [
    getPart("year"),
    getPart("month"),
    getPart("day"),
  ].join("-");

}

// ==========================================
// GENERATE CACHE KEY
// ==========================================

function generateCacheKey(
  query: NewsQuery
): string {

  return JSON.stringify([
    query.source,
    query.date,
    query.page || null,
  ]);

}

// ==========================================
// DETERMINE CACHE EXPIRY
// ==========================================

function getCacheTTL(date: string): number {

  return date === getTodayInIndia()
    ? TODAY_TTL
    : HISTORICAL_TTL;

}

// ==========================================
// REQUEST THROTTLING
// ==========================================

function waitForRequestSlot(): Promise<void> {

  const task = requestQueue.then(async () => {

    const elapsed =
      Date.now() - lastRequestAt;

    const remaining =
      Math.max(0, REQUEST_INTERVAL - elapsed);

    if (remaining > 0) {

      await new Promise<void>(resolve => {

        setTimeout(resolve, remaining);

      });

    }

    lastRequestAt = Date.now();

  });

  requestQueue = task.catch(() => {});

  return task;

}

// ==========================================
// REMOVE OLD CACHE ENTRIES
// ==========================================

function cleanCache(): void {

  const now = Date.now();

  for (const [key, entry] of cache) {

    if (
      now - entry.cachedAt > MAX_STALE_AGE
    ) {
      cache.delete(key);
    }

  }

  while (cache.size > MAX_CACHE_ENTRIES) {

    const oldestKey =
      cache.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    cache.delete(oldestKey);

  }

}

// ==========================================
// FORMAT CACHE RESPONSE
// ==========================================

function formatResponse(
  entry: CacheEntry,
  status: "HIT" | "MISS" | "STALE"
): CachedNewsResponse {

  return {
    ...entry.data,

    cacheStatus: status,

    cachedAt:
      new Date(entry.cachedAt).toISOString(),
  };

}

// ==========================================
// GET CACHED NEWS
// ==========================================

export async function getCachedNews(
  query: NewsQuery,
  forceRefresh = false
): Promise<CachedNewsResponse> {

  cleanCache();

  const key = generateCacheKey(query);

  const now = Date.now();

  const existing = cache.get(key);

  // Return valid cached data.

  if (existing && !forceRefresh) {

    if (now < existing.expiresAt) {

      statistics.hits++;

      return formatResponse(
        existing,
        "HIT"
      );

    }

  }

  // Share an already running request.

  const pending = pendingRequests.get(key);

  if (pending) {

    statistics.deduplicatedRequests++;

    return pending;

  }

  // Prevent excessive manual refreshes.

  if (
    forceRefresh &&
    existing &&
    now - existing.cachedAt < REFRESH_COOLDOWN
  ) {

    statistics.hits++;

    return formatResponse(existing, "HIT");

  }

  // Protect the backend request queue.

  if (
    pendingRequests.size >= MAX_PENDING_REQUESTS
  ) {

    if (existing) {

      statistics.staleResponses++;

      return formatResponse(existing, "STALE");

    }

    throw new NewsServiceError(
      "News service is busy. Try again shortly.",
      503
    );

  }

  statistics.misses++;

  const request = (async () => {

    try {

      await waitForRequestSlot();

      statistics.externalRequests++;

      const data = await fetchNews(query);

      const cachedAt = Date.now();

      const entry: CacheEntry = {

        data,

        cachedAt,

        expiresAt:
          cachedAt + getCacheTTL(query.date),

      };

      cache.delete(key);

      cache.set(key, entry);

      cleanCache();

      return formatResponse(entry, "MISS");

    } catch (error) {

      statistics.failedRequests++;

      // Only fall back on temporary
      // provider or connectivity failures.

      const temporaryFailure =
        !(error instanceof NewsServiceError) ||
        error.statusCode === 429 ||
        error.statusCode >= 500;

      if (
        temporaryFailure &&
        existing &&
        Date.now() - existing.cachedAt
          <= MAX_STALE_AGE
      ) {

        statistics.staleResponses++;

        return formatResponse(
          existing,
          "STALE"
        );

      }

      throw error;

    }

  })();

  pendingRequests.set(key, request);

  try {

    return await request;

  } finally {

    pendingRequests.delete(key);

  }

}

// ==========================================
// GET CACHE STATISTICS
// ==========================================

export function getNewsCacheStatistics() {

  return {

    ...statistics,

    cachedPages: cache.size,

    pendingRequests: pendingRequests.size,

  };

}
