
import type { Response } from "express";

import type {
  AuthRequest
} from "../middleware/authMiddleware.js";

import {
  newsSources
} from "../config/newsConfig.js";

import {
  getCachedNews,
  getNewsCacheStatistics,
} from "../services/newsCacheService.js";

import {
  NewsServiceError
} from "../services/newsService.js";

import type {
  NewsQuery,
  NewsSource,
} from "../types/news.types.js";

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
// VALIDATE REQUEST
// ==========================================

function validateNewsQuery(
  input: Record<string, unknown>
): NewsQuery {

  const source = input.source ?? "eenadu";

  const date = input.date ?? getTodayInIndia();

  const page = input.page;

  // Validate newspaper source

  if (
    typeof source !== "string" ||
    !Object.prototype.hasOwnProperty.call(
      newsSources,
      source
    )
  ) {
    throw new NewsServiceError(
      "Invalid newspaper source.",
      400
    );
  }

  // Validate date format

  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    throw new NewsServiceError(
      "Date must be in YYYY-MM-DD format.",
      400
    );
  }

  const parsedDate = new Date(
    `${date}T00:00:00Z`
  );

  if (
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new NewsServiceError(
      "Invalid publication date.",
      400
    );
  }

  // Reject future dates

  if (date > getTodayInIndia()) {

    throw new NewsServiceError(
      "Future dates are not allowed.",
      400
    );

  }

  // Validate pagination cursor

  if (
    page !== undefined &&
    (
      typeof page !== "string" ||
      page.length === 0 ||
      page.length > 200
    )
  ) {
    throw new NewsServiceError(
      "Invalid pagination cursor.",
      400
    );
  }

  return {
    source: source as NewsSource,
    date,
    ...(typeof page === "string"
      ? { page }
      : {}),
  };

}

// ==========================================
// ERROR HANDLER
// ==========================================

function handleNewsError(
  error: unknown,
  res: Response
) {

  if (error instanceof NewsServiceError) {

    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });

  }

  console.error("Unexpected news controller error.");

  return res.status(500).json({
    success: false,
    message: "Unable to process news request.",
  });

}

// ==========================================
// GET NEWSPAPER SOURCES
// ==========================================

export function getNewsSources(
  req: AuthRequest,
  res: Response
) {

  return res.status(200).json({
    success: true,
    sources: Object.values(newsSources),
    today: getTodayInIndia(),
  });

}

// ==========================================
// GET NEWS ARTICLES
// ==========================================

export async function getNewsArticles(
  req: AuthRequest,
  res: Response
) {

  try {

    const query = validateNewsQuery(
      req.query
    );

    const result = await getCachedNews(query);

    return res.status(200).json(result);

  } catch (error) {

    return handleNewsError(error, res);

  }

}

// ==========================================
// REFRESH NEWS
// ==========================================

export async function refreshNews(
  req: AuthRequest,
  res: Response
) {

  try {

    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {

      throw new NewsServiceError(
        "Invalid request body.",
        400
      );

    }

    const query = validateNewsQuery(req.body);

    // Refresh only the first page.

    if (query.page !== undefined) {

      throw new NewsServiceError(
        "Only the first page can be refreshed.",
        400
      );

    }

    const result = await getCachedNews(
      query,
      true
    );

    return res.status(200).json(result);

  } catch (error) {

    return handleNewsError(error, res);

  }

}

// ==========================================
// CACHE STATISTICS
// ==========================================

export function getCacheStats(
  req: AuthRequest,
  res: Response
) {

  return res.status(200).json({
    success: true,
    statistics: getNewsCacheStatistics(),
  });

}
