import {
  passwordResetConfig,
} from "../config/passwordResetConfig.js";

interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
}

export function validatePassword(
  password: unknown
): PasswordValidationResult {

  const errors: string[] = [];

  if (typeof password !== "string") {
    return {
      isValid: false,
      errors: ["Password must be a string."],
    };
  }

  if (
    password.length <
    passwordResetConfig.minimumPasswordLength
  ) {
    errors.push(
      "Password must contain at least 12 characters."
    );
  }

  if (
    Buffer.byteLength(password, "utf8") >
    passwordResetConfig.maximumPasswordBytes
  ) {
    errors.push(
      "Password must not exceed 72 bytes."
    );
  }

  if (!/[A-Z]/.test(password)) {
    errors.push(
      "Password must contain an uppercase letter."
    );
  }

  if (!/[a-z]/.test(password)) {
    errors.push(
      "Password must contain a lowercase letter."
    );
  }

  if (!/[0-9]/.test(password)) {
    errors.push(
      "Password must contain a number."
    );
  }

  if (!/[^A-Za-z0-9\s]/.test(password)) {
    errors.push(
      "Password must contain a special character."
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}