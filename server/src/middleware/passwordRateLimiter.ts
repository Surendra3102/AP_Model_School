import { rateLimit } from "express-rate-limit";

// ==========================================
// FORGOT PASSWORD RATE LIMITER
// ==========================================

export const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 5,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many password recovery requests. Please try again later.",
  },
});

// ==========================================
// OTP VERIFICATION RATE LIMITER
// ==========================================

export const verifyOTPLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 15,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many verification requests. Please try again later.",
  },
});

// ==========================================
// RESET PASSWORD RATE LIMITER
// ==========================================

export const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 5,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many password reset requests. Please try again later.",
  },
});