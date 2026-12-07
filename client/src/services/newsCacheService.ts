
import {
  getNewsArticles,
  refreshNewsArticles,
} from "./newsService";

import type {
  NewsQuery,
  NewsResponse,
} from "../types/news.types";

import { getToday } from "../utils/newsDateUtils";

// ==========================================
// CACHE CONFIGURATION
// ==========================================

const TODAY_TTL = 5 * 60 * 1000;

const HISTORICAL_TTL = 30 * 60 * 1000;

const MAX_CACHE_ENTRIES = 50;

// ==========================================
// CACHE INTERFACE
// ==========================================

interface CacheEntry {
  data: NewsResponse;
  expiresAt: number;
}

interface PendingRequest {
  promise: Promise<NewsResponse>;
  controller: AbortController;
  subscribers: number;
}

// ==========================================
// IN-MEMORY CACHE
// ==========================================

const cache = new Map<string, CacheEntry>();

const pendingRequests =
  new Map<string, PendingRequest>();

// ==========================================
// GENERATE CACHE KEY
// ==========================================

function getCacheKey(query: NewsQuery): string {

  return JSON.stringify([
    query.source,
    query.date,
    query.page || null,
  ]);

}

// ==========================================
// CACHE EXPIRATION
// ==========================================

function getTTL(date: string): number {

  return date === getToday()
    ? TODAY_TTL
    : HISTORICAL_TTL;

}

// ==========================================
// CLEAN EXPIRED CACHE
// ==========================================

function cleanCache(): void {

  const now = Date.now();

  for (const [key, entry] of cache) {

    if (entry.expiresAt <= now) {

      cache.delete(key);

    }

  }

  while (cache.size > MAX_CACHE_ENTRIES) {

    const oldestKey =
      cache.keys().next().value;

    if (oldestKey === undefined) break;

    cache.delete(oldestKey);

  }

}

// ==========================================
// SAVE CACHE
// ==========================================

function saveCache(
  query: NewsQuery,
  data: NewsResponse
): void {

  const key = getCacheKey(query);

  cache.delete(key);

  cache.set(key, {
    data,
    expiresAt:
      Date.now() +
      (data.cacheStatus === "STALE"
        ? 30_000
        : getTTL(query.date)),
  });

  cleanCache();

}

// ==========================================
// SUBSCRIBE TO SHARED REQUEST
// ==========================================

function subscribe(
  request: PendingRequest,
  signal?: AbortSignal
): Promise<NewsResponse> {

  request.subscribers += 1;

  return new Promise((resolve, reject) => {

    let finished = false;

    function cleanup() {

      if (finished) return;

      finished = true;

      signal?.removeEventListener(
        "abort",
        handleAbort
      );

      request.subscribers -= 1;

    }

    function handleAbort() {

      cleanup();

      reject(
        new DOMException(
          "Request cancelled",
          "AbortError"
        )
      );

      // Cancel the underlying request only
      // when no consumers still need it.

      queueMicrotask(() => {

        if (request.subscribers === 0) {

          request.controller.abort();

        }

      });

    }

    if (signal?.aborted) {

      handleAbort();

      return;

    }

    signal?.addEventListener(
      "abort",
      handleAbort,
      { once: true }
    );

    request.promise.then(

      data => {

        if (finished) return;

        cleanup();

        resolve(data);

      },

      error => {

        if (finished) return;

        cleanup();

        reject(error);

      }

    );

  });

}

// ==========================================
// GET CACHED NEWS
// ==========================================

export async function getCachedNewsArticles(
  query: NewsQuery,
  signal?: AbortSignal
): Promise<NewsResponse> {

  if (signal?.aborted) {

    throw new DOMException(
      "Request cancelled",
      "AbortError"
    );

  }

  cleanCache();

  const key = getCacheKey(query);

  const existing = cache.get(key);

  // Return cached data

  if (existing) {

    return existing.data;

  }

  // Reuse an existing in-flight request

  const pending = pendingRequests.get(key);

  if (pending && !pending.controller.signal.aborted) {

    return subscribe(pending, signal);

  }

  // Create a new shared request

  const controller = new AbortController();

  const request: PendingRequest = {

    controller,

    subscribers: 0,

    promise: getNewsArticles(
      query,
      controller.signal
    ).then(data => {

      if (!controller.signal.aborted) {

        saveCache(query, data);

      }

      return data;

    }).finally(() => {

      if (pendingRequests.get(key) === request) {

        pendingRequests.delete(key);

      }

    }),

  };

  pendingRequests.set(key, request);

  return subscribe(request, signal);

}

// ==========================================
// REFRESH NEWS
// ==========================================

export async function refreshCachedNews(
  query: Omit<NewsQuery, "page">,
  signal?: AbortSignal
): Promise<NewsResponse> {

  const data = await refreshNewsArticles(
    query,
    signal
  );

  // Invalidate old pagination data for
  // this newspaper and publication date.

  for (const key of cache.keys()) {

    const [source, date] = JSON.parse(key);

    if (
      source === query.source &&
      date === query.date
    ) {

      cache.delete(key);

    }

  }

  for (const [key, request] of pendingRequests) {

    const [source, date] = JSON.parse(key);

    if (
      source === query.source &&
      date === query.date
    ) {

      request.controller.abort();

      pendingRequests.delete(key);

    }

  }

  saveCache(query, data);

  return data;

}

// ==========================================
// CLEAR FRONTEND CACHE
// ==========================================

export function clearNewsCache(): void {

  cache.clear();

  for (const request of pendingRequests.values()) {

    request.controller.abort();

  }

  pendingRequests.clear();

}
