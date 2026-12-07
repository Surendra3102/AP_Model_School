
import {
  newsConfig,
  newsSources,
} from "../config/newsConfig.js";

import type {
  NewsArticle,
  NewsDataArticle,
  NewsDataResponse,
  NewsQuery,
  NewsResponse,
  NewsSource,
} from "../types/news.types.js";

// ==========================================
// CUSTOM ERROR
// ==========================================

export class NewsServiceError extends Error {

  constructor(
    message: string,
    public readonly statusCode: number = 500
  ) {
    super(message);
    this.name = "NewsServiceError";
  }

}

// ==========================================
// VALIDATE DATE
// ==========================================

function validateDate(date: string): void {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new NewsServiceError(
      "Date must be in YYYY-MM-DD format.",
      400
    );
  }

  const parsed = new Date(
    `${date}T00:00:00Z`
  );

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new NewsServiceError(
      "Invalid publication date.",
      400
    );
  }

}

// ==========================================
// CONVERT IST DATE INTO UTC RANGE
// ==========================================

function getDateRange(date: string) {

  validateDate(date);

  const start = new Date(
    `${date}T00:00:00+05:30`
  );

  const end = new Date(
    start.getTime() + 86400000 - 1000
  );

  return {
    fromDate: start
      .toISOString()
      .slice(0, 19)
      .replace("T", " "),

    toDate: end
      .toISOString()
      .slice(0, 19)
      .replace("T", " "),
  };

}

// ==========================================
// GET PUBLICATION DATE IN IST
// ==========================================

function getIndianDate(value: string): string {

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: newsConfig.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const getPart = (type: string) =>
    parts.find(part => part.type === type)?.value;

  return [
    getPart("year"),
    getPart("month"),
    getPart("day"),
  ].join("-");

}

// ==========================================
// REMOVE UNAVAILABLE PAID CONTENT
// ==========================================

function cleanContent(
  value: string | null | undefined
): string | null {

  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim();

  if (
    !text ||
    /^ONLY AVAILABLE IN/i.test(text)
  ) {
    return null;
  }

  return text;

}

// ==========================================
// VALIDATE URL
// ==========================================

function safeUrl(
  value: string | null | undefined
): string | null {

  if (!value) return null;

  try {

    const url = new URL(value);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    return url.href;

  } catch {
    return null;
  }

}

// ==========================================
// NORMALIZE ARTICLE
// ==========================================

function normalizeArticle(
  article: NewsDataArticle,
  source: NewsSource
): NewsArticle | null {

  const config = newsSources[source];

  const articleUrl = safeUrl(article.url);

  if (
    !articleUrl ||
    !article.id ||
    !article.title?.trim()
  ) {
    return null;
  }

  const hostname = new URL(articleUrl).hostname;

  const matchesDomain =
    hostname === config.domain ||
    hostname.endsWith(`.${config.domain}`);

  if (!matchesDomain) {
    return null;
  }

  const content = cleanContent(article.content);

  const description = cleanContent(
    article.meta_description
  );

  return {
    id: `${source}:${article.id}`,

    title: article.title.trim(),

    description,

    content,

    source,

    sourceName: config.name,

    categories: article.category ?? [],

    language: config.language,

    articleUrl,

    imageUrl: safeUrl(
      article.media?.image_url
    ),

    publishedAt: article.published_at,

    keywords: article.keyword ?? [],

    // Content availability alone does not
    // establish permission for AI processing.
    canSummarize: false,
  };

}

// ==========================================
// FETCH REAL NEWS
// ==========================================

export async function fetchNews(
  query: NewsQuery
): Promise<NewsResponse> {

  if (
    !Object.prototype.hasOwnProperty.call(
        newsSources,
        query.source
    )
  ) {
    throw new NewsServiceError(
      "Invalid newspaper source.",
      400
    );
  }

  const source = newsSources[query.source];

  const apiKey = process.env.NEWSDATA_API_KEY;

  if (!apiKey) {
    throw new NewsServiceError(
      "News API is not configured.",
      503
    );
  }

  const apiUrl =
    process.env.NEWSDATA_API_URL ||
    "https://newsdata.io/api/2/news";

  const { fromDate, toDate } =
    getDateRange(query.date);

  if (
    query.page &&
    query.page.length > 200
  ) {
    throw new NewsServiceError(
      "Invalid pagination cursor.",
      400
    );
  }

  const params = new URLSearchParams({
    apikey: apiKey,

    source_url: source.domain,

    from_date: fromDate,

    to_date: toDate,

    timezone: newsConfig.timezone,

    size: String(newsConfig.pageSize),
  });

  if (query.page) {
    params.set("page", query.page);
  }

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    newsConfig.requestTimeout
  );

  try {

    const response = await fetch(
      `${apiUrl}?${params.toString()}`,
      {
        method: "GET",
        signal: controller.signal,

        headers: {
          Accept: "application/json",
        },
      }
    );

    if (response.status === 429) {
      throw new NewsServiceError(
        "News API request limit reached.",
        429
      );
    }

    if (!response.ok) {
      throw new NewsServiceError(
        `News provider returned HTTP ${response.status}.`,
        502
      );
    }

    const data =
      await response.json() as NewsDataResponse;

    if (
      data.status !== "success" ||
      !Array.isArray(data.results)
    ) {
      throw new NewsServiceError(
        "Invalid response from news provider.",
        502
      );
    }

    const articles = new Map<
      string,
      NewsArticle
    >();

    for (const item of data.results) {

      // Ensure articles belong to selected date.

      if (
        getIndianDate(item.published_at) !==
        query.date
      ) {
        continue;
      }

      const article = normalizeArticle(
        item,
        query.source
      );

      if (!article) continue;

      articles.set(article.id, article);

    }

    const sortedArticles = Array.from(
      articles.values()
    ).sort(
      (a, b) =>
        Date.parse(b.publishedAt) -
        Date.parse(a.publishedAt)
    );

    return {
      success: true,

      source: query.source,

      date: query.date,

      totalResults: data.total_results ?? 0,

      articles: sortedArticles,

      nextPage: data.next_page ?? null,

      fetchedAt: new Date().toISOString(),
    };

  } catch (error) {

    if (error instanceof NewsServiceError) {
      throw error;
    }

    if (controller.signal.aborted) {
      throw new NewsServiceError(
        "News provider request timed out.",
        504
      );
    }

    throw new NewsServiceError(
      "Unable to connect to news provider.",
      502
    );

  } finally {

    clearTimeout(timeout);

  }

}
