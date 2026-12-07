import { type Request, type Response } from "express";
import {
  type RowDataPacket,
  type ResultSetHeader,
} from "mysql2";

import bcrypt from "bcryptjs";

import pool from "../config/database.js";

import {
  passwordResetConfig,
} from "../config/passwordResetConfig.js";

import {
  generateOTP,
  hashOTP,
  verifyOTP,
  generateResetToken,
  hashResetToken,
} from "../utils/generateOTP.js";

import {
  validatePassword,
} from "../utils/passwordValidator.js";

import {
  sendPasswordResetOTP,
} from "../services/emailService.js";

// ==========================================
// DATABASE INTERFACES
// ==========================================

interface PrincipalRow extends RowDataPacket {
  id: number;
  email: string;
}

interface ResetRequestRow extends RowDataPacket {
  id: number;
  otp_hash: string;
  attempts: number;
  otp_valid: number;
  cooldown_active: number;
  reset_token_hash: string | null;
}

// ==========================================
// GENERIC RESPONSE
// ==========================================

const recoveryResponse = {
  success: true,
  message:
    "If an eligible account exists, a verification code will be sent to the registered email.",
};

function normalizeEmail(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toLowerCase()
    : "";
}

function isValidEmail(email: string): boolean {
  return (
    email.length <= 255 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

// ==========================================
// 1. FORGOT PASSWORD
// ==========================================

export const forgotPassword = async (
  req: Request,
  res: Response
) => {
  const email = normalizeEmail(req.body?.email);

  if (!isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid email address.",
    });
  }

  const connection = await pool.getConnection();

  let delivery: {
    id: number;
    email: string;
    otp: string;
  } | null = null;

  try {
    await connection.beginTransaction();

    // Only Principal accounts are eligible
    const [users] =
      await connection.execute<PrincipalRow[]>(
        `
        SELECT users.id, users.email
        FROM users
        INNER JOIN roles
          ON users.role_id = roles.id
        WHERE users.email = ?
          AND roles.role_name = 'principal'
        LIMIT 1
        FOR UPDATE
        `,
        [email]
      );

    if (users.length === 0) {
      await connection.rollback();

      return res.status(200).json(
        recoveryResponse
      );
    }

    const user = users[0];

    // Check resend cooldown
    const [previousRequests] =
      await connection.execute<ResetRequestRow[]>(
        `
        SELECT id,
          (
            TIMESTAMPDIFF(
              SECOND,
              created_at,
              NOW()
            ) < ?
          ) AS cooldown_active
        FROM password_reset_requests
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 1
        `,
        [
          passwordResetConfig.otpResendSeconds,
          user.id,
        ]
      );

    if (
      previousRequests.length > 0 &&
      previousRequests[0].cooldown_active
    ) {
      await connection.rollback();

      return res.status(200).json(
        recoveryResponse
      );
    }

    const otp = generateOTP();

    const otpHash = hashOTP(
      otp,
      user.id
    );

    // Invalidate all previous recovery requests
    await connection.execute(
      `
      UPDATE password_reset_requests
      SET used_at = NOW()
      WHERE user_id = ?
        AND used_at IS NULL
      `,
      [user.id]
    );

    // Store the protected OTP
    const [result] =
      await connection.execute<ResultSetHeader>(
        `
        INSERT INTO password_reset_requests (
          user_id,
          otp_hash,
          otp_expires_at,
          attempts
        )
        VALUES (
          ?,
          ?,
          TIMESTAMPADD(MINUTE, ?, NOW()),
          0
        )
        `,
        [
          user.id,
          otpHash,
          passwordResetConfig.otpExpiryMinutes,
        ]
      );

    await connection.commit();

    delivery = {
      id: result.insertId,
      email: user.email,
      otp,
    };

  } catch (error) {
    await connection.rollback();

    console.error(
      "Password recovery request failed:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to process request.",
    });

  } finally {
    connection.release();
  }

  // Send email outside the database transaction
  if (delivery) {
    try {
      await sendPasswordResetOTP(
        delivery.email,
        delivery.otp,
        passwordResetConfig.otpExpiryMinutes
      );

    } catch (error) {
      console.error(
        "Password recovery email failed:",
        error
      );

      // Invalidate the OTP if delivery fails
      try {
        await pool.execute(
          `
          UPDATE password_reset_requests
          SET used_at = NOW()
          WHERE id = ?
            AND used_at IS NULL
          `,
          [delivery.id]
        );

      } catch (cleanupError) {
        console.error(
          "Recovery cleanup failed:",
          cleanupError
        );
      }
    }
  }

  return res.status(200).json(
    recoveryResponse
  );
};

// ==========================================
// 2. VERIFY OTP
// ==========================================

export const verifyPasswordOTP = async (
  req: Request,
  res: Response
) => {
  const email = normalizeEmail(req.body?.email);
  const otp = req.body?.otp;

  if (
    !isValidEmail(email) ||
    typeof otp !== "string" ||
    !/^\d{6}$/.test(otp)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid email and OTP.",
    });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [users] =
      await connection.execute<PrincipalRow[]>(
        `
        SELECT users.id, users.email
        FROM users
        INNER JOIN roles
          ON users.role_id = roles.id
        WHERE users.email = ?
          AND roles.role_name = 'principal'
        LIMIT 1
        FOR UPDATE
        `,
        [email]
      );

    if (users.length === 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    const user = users[0];

    const [requests] =
      await connection.execute<ResetRequestRow[]>(
        `
        SELECT
          id,
          otp_hash,
          attempts,
          reset_token_hash,
          (otp_expires_at > NOW()) AS otp_valid
        FROM password_reset_requests
        WHERE user_id = ?
          AND used_at IS NULL
        ORDER BY id DESC
        LIMIT 1
        FOR UPDATE
        `,
        [user.id]
      );

    const request = requests[0];

    if (
      !request ||
      !request.otp_valid ||
      request.reset_token_hash ||
      request.attempts >=
        passwordResetConfig.otpMaxAttempts
    ) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message:
          "Invalid or expired OTP. Request a new code.",
      });
    }

    const isOTPValid = verifyOTP(
      otp,
      request.otp_hash,
      user.id
    );

    if (!isOTPValid) {
      await connection.execute(
        `
        UPDATE password_reset_requests
        SET attempts = attempts + 1
        WHERE id = ?
        `,
        [request.id]
      );

      // Commit failed attempts so they are recorded
      await connection.commit();

      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    // Generate a single-use reset token
    const resetToken = generateResetToken();

    const resetTokenHash =
      hashResetToken(resetToken);

    await connection.execute(
      `
      UPDATE password_reset_requests
      SET
        reset_token_hash = ?,
        reset_token_expires_at =
          TIMESTAMPADD(MINUTE, ?, NOW()),
        otp_expires_at = NOW()
      WHERE id = ?
      `,
      [
        resetTokenHash,
        passwordResetConfig.resetTokenExpiryMinutes,
        request.id,
      ]
    );

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      resetToken,
    });

  } catch (error) {
    await connection.rollback();

    console.error(
      "OTP verification failed:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to verify OTP.",
    });

  } finally {
    connection.release();
  }
};

// ==========================================
// 3. RESET PASSWORD
// ==========================================

export const resetPassword = async (
  req: Request,
  res: Response
) => {
  const email = normalizeEmail(req.body?.email);

  const {
    resetToken,
    newPassword,
    confirmPassword,
  } = req.body ?? {};

  if (
    !isValidEmail(email) ||
    typeof resetToken !== "string" ||
    !/^[a-f0-9]{64}$/.test(resetToken)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid password reset request.",
    });
  }

  const validation =
    validatePassword(newPassword);

  if (!validation.isValid) {
    return res.status(400).json({
      success: false,
      message: "Password requirements not met.",
      errors: validation.errors,
    });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({
      success: false,
      message: "Passwords do not match.",
    });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [users] =
      await connection.execute<PrincipalRow[]>(
        `
        SELECT users.id, users.email
        FROM users
        INNER JOIN roles
          ON users.role_id = roles.id
        WHERE users.email = ?
          AND roles.role_name = 'principal'
        LIMIT 1
        FOR UPDATE
        `,
        [email]
      );

    if (users.length === 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token.",
      });
    }

    const user = users[0];

    const tokenHash =
      hashResetToken(resetToken);

    const [requests] =
      await connection.execute<RowDataPacket[]>(
        `
        SELECT id
        FROM password_reset_requests
        WHERE user_id = ?
          AND reset_token_hash = ?
          AND reset_token_expires_at > NOW()
          AND used_at IS NULL
        LIMIT 1
        FOR UPDATE
        `,
        [user.id, tokenHash]
      );

    if (requests.length === 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token.",
      });
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    // Update password and token version
    await connection.execute(
      `
      UPDATE users
      SET
        password = ?,
        token_version = token_version + 1
      WHERE id = ?
      `,
      [hashedPassword, user.id]
    );

    // Invalidate all remaining reset requests
    await connection.execute(
      `
      UPDATE password_reset_requests
      SET
        used_at = NOW(),
        reset_token_hash = NULL
      WHERE user_id = ?
        AND used_at IS NULL
      `,
      [user.id]
    );

    await connection.commit();

    return res.status(200).json({
      success: true,
      message:
        "Password reset successfully. Login with your new password.",
    });

  } catch (error) {
    await connection.rollback();

    console.error(
      "Password reset failed:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to reset password.",
    });

  } finally {
    connection.release();
  }
};