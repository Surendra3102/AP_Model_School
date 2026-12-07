
import {
  rateLimit,
  ipKeyGenerator,
} from "express-rate-limit";

import type {
  AuthRequest
} from "./authMiddleware.js";

// ==========================================
// USER-BASED RATE LIMIT KEY
// ==========================================

function getUserKey(req: AuthRequest): string {

  if (req.user?.id) {

    return `user:${req.user.id}`;

  }

  return `ip:${ipKeyGenerator(
    req.ip || "unknown"
  )}`;

}

// ==========================================
// GENERAL NEWS REQUEST LIMIT
// ==========================================

export const newsRateLimiter = rateLimit({

  windowMs: 60 * 1000,

  limit: 30,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  keyGenerator: getUserKey,

  message: {
    success: false,
    message:
      "Too many news requests. Try again shortly.",
  },

});

// ==========================================
// MANUAL REFRESH LIMIT
// ==========================================

export const newsRefreshRateLimiter = rateLimit({

  windowMs: 60 * 1000,

  limit: 2,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  keyGenerator: getUserKey,

  message: {
    success: false,
    message:
      "Too many refresh requests. Wait one minute.",
  },

});
