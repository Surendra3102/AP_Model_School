
import { apiRequest } from "./api";

import type {
  NewsQuery,
  NewsResponse,
  NewsSourcesResponse,
} from "../types/news.types";

// ==========================================
// GET AVAILABLE NEWSPAPERS
// ==========================================

export function getNewsSources(
  signal?: AbortSignal
): Promise<NewsSourcesResponse> {

  return apiRequest<NewsSourcesResponse>(
    "/news/sources",
    {
      method: "GET",
      signal,
    }
  );

}

// ==========================================
// GET NEWS ARTICLES
// ==========================================

export function getNewsArticles(
  query: NewsQuery,
  signal?: AbortSignal
): Promise<NewsResponse> {

  const params = new URLSearchParams({
    source: query.source,
    date: query.date,
  });

  if (query.page) {

    params.set("page", query.page);

  }

  return apiRequest<NewsResponse>(
    `/news/articles?${params.toString()}`,
    {
      method: "GET",
      signal,
    }
  );

}

// ==========================================
// REFRESH NEWS ARTICLES
// ==========================================

export function refreshNewsArticles(
  query: Omit<NewsQuery, "page">,
  signal?: AbortSignal
): Promise<NewsResponse> {

  return apiRequest<NewsResponse>(
    "/news/refresh",
    {
      method: "POST",

      body: JSON.stringify({
        source: query.source,
        date: query.date,
      }),

      signal,
    }
  );

}
