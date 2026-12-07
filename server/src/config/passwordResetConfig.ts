import dotenv from "dotenv";

dotenv.config();

function readPositiveInteger(
  name: string,
  defaultValue: number,
  maximum: number
): number {
  const value = Number(
    process.env[name] ?? defaultValue
  );

  if (
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > maximum
  ) {
    throw new Error(
      `Invalid configuration: ${name}`
    );
  }

  return value;
}

export const passwordResetConfig = {
  otpExpiryMinutes: readPositiveInteger(
    "OTP_EXPIRY_MINUTES",
    5,
    30
  ),

  otpMaxAttempts: readPositiveInteger(
    "OTP_MAX_ATTEMPTS",
    5,
    10
  ),

  otpResendSeconds: readPositiveInteger(
    "OTP_RESEND_SECONDS",
    60,
    600
  ),

  resetTokenExpiryMinutes: readPositiveInteger(
    "RESET_TOKEN_EXPIRY_MINUTES",
    10,
    30
  ),

  minimumPasswordLength: 12,

  maximumPasswordBytes: 72,
};

export function getOTPSecret(): string {
  const secret = process.env.OTP_SECRET;

  if (
    !secret ||
    !/^[a-fA-F0-9]{64}$/.test(secret)
  ) {
    throw new Error(
      "OTP_SECRET must be a 64-character hexadecimal secret"
    );
  }

  return secret;
}