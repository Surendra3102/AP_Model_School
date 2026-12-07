
import { Router } from "express";

import {
  authenticateToken,
  authorizeRole,
} from "../middleware/authMiddleware.js";

import {
  newsRateLimiter,
  newsRefreshRateLimiter,
} from "../middleware/newsRateLimiter.js";

import {
  getNewsSources,
  getNewsArticles,
  refreshNews,
  getCacheStats,
} from "../controllers/newsController.js";

const router = Router();

// ==========================================
// AUTHENTICATION AND AUTHORIZATION
// ==========================================

router.use(
  authenticateToken,
  authorizeRole("principal", "staff"),
  newsRateLimiter
);

// ==========================================
// NEWSPAPER SOURCES
// ==========================================

router.get(
  "/sources",
  getNewsSources
);

// ==========================================
// NEWS ARTICLES
// ==========================================

router.get(
  "/articles",
  getNewsArticles
);

// ==========================================
// REFRESH NEWS
// ==========================================

router.post(
  "/refresh",
  newsRefreshRateLimiter,
  refreshNews
);

// ==========================================
// CACHE STATISTICS - PRINCIPAL ONLY
// ==========================================

router.get(
  "/cache/stats",
  authorizeRole("principal"),
  getCacheStats
);

export default router;
