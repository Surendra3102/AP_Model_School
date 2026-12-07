import { Router } from "express";

import {
  login,
} from "../controllers/authController.js";

import {
  forgotPassword,
  verifyPasswordOTP,
  resetPassword,
} from "../controllers/passwordController.js";

import {
  forgotPasswordLimiter,
  verifyOTPLimiter,
  resetPasswordLimiter,
} from "../middleware/passwordRateLimiter.js";

const router = Router();

// ==========================================
// EXISTING LOGIN
// ==========================================

router.post("/login", login);

// ==========================================
// PRINCIPAL PASSWORD RECOVERY
// ==========================================

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  forgotPassword
);

router.post(
  "/verify-otp",
  verifyOTPLimiter,
  verifyPasswordOTP
);

router.post(
  "/reset-password",
  resetPasswordLimiter,
  resetPassword
);

export default router;