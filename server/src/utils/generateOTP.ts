import {
  randomInt,
  randomBytes,
  createHmac,
  createHash,
  timingSafeEqual,
} from "node:crypto";

import {
  getOTPSecret,
  passwordResetConfig,
} from "../config/passwordResetConfig.js";

// ==========================================
// GENERATE SIX-DIGIT OTP
// ==========================================

export function generateOTP(): string {
  return randomInt(100000, 1000000)
    .toString();
}

// ==========================================
// HASH OTP
// ==========================================

export function hashOTP(
  otp: string,
  userId: number
): string {

  if (!/^\d{6}$/.test(otp)) {
    throw new Error("Invalid OTP format");
  }

  return createHmac(
    "sha256",
    Buffer.from(getOTPSecret(), "hex")
  )
    .update(`password-reset:${userId}:${otp}`)
    .digest("hex");
}

// ==========================================
// VERIFY OTP HASH
// ==========================================

export function verifyOTP(
  enteredOTP: string,
  storedHash: string,
  userId: number
): boolean {

  if (!/^\d{6}$/.test(enteredOTP)) {
    return false;
  }

  if (!/^[a-fA-F0-9]{64}$/.test(storedHash)) {
    return false;
  }

  const enteredHash = hashOTP(
    enteredOTP,
    userId
  );

  const enteredBuffer = Buffer.from(
    enteredHash,
    "hex"
  );

  const storedBuffer = Buffer.from(
    storedHash,
    "hex"
  );

  if (
    enteredBuffer.length !==
    storedBuffer.length
  ) {
    return false;
  }

  return timingSafeEqual(
    enteredBuffer,
    storedBuffer
  );
}

// ==========================================
// GENERATE OTP EXPIRATION
// ==========================================

export function getOTPExpiry(): Date {
  return new Date(
    Date.now() +
    passwordResetConfig.otpExpiryMinutes *
    60 *
    1000
  );
}

// ==========================================
// GENERATE SECURE RESET TOKEN
// ==========================================

export function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}

// ==========================================
// HASH RESET TOKEN
// ==========================================

export function hashResetToken(
  token: string
): string {

  return createHash("sha256")
    .update(token)
    .digest("hex");
}

// ==========================================
// RESET TOKEN EXPIRATION
// ==========================================

export function getResetTokenExpiry(): Date {
  return new Date(
    Date.now() +
    passwordResetConfig.resetTokenExpiryMinutes *
    60 *
    1000
  );
}