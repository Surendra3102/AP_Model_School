import {
  type Request,
  type Response,
  type NextFunction,
} from "express";

import jwt from "jsonwebtoken";
import { type RowDataPacket } from "mysql2";

import pool from "../config/database.js";

// ==========================================
// AUTHENTICATED REQUEST INTERFACE
// ==========================================

export interface AuthRequest extends Request {
  user?: {
    id: number;
    username: string;
    role: string;
  };
}

// ==========================================
// DATABASE USER INTERFACE
// ==========================================

interface AuthUserRow extends RowDataPacket {
  id: number;
  username: string;
  role: string;
  token_version: number;
  is_active: number;
}

// ==========================================
// JWT AUTHENTICATION MIDDLEWARE
// ==========================================

export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {

  const authHeader = req.headers.authorization;

  // Check Authorization header
  if (
    !authHeader ||
    !authHeader.startsWith("Bearer ")
  ) {
    return res.status(401).json({
      success: false,
      message:
        "Access denied. Token is required.",
    });
  }

  // Extract token
  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Invalid authorization format.",
    });
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    console.error("JWT_SECRET is missing");

    return res.status(500).json({
      success: false,
      message: "Authentication configuration error.",
    });
  }

  // Verify JWT signature and expiration
  let decoded: string | jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    });

  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }

  // Validate JWT payload
  if (
    typeof decoded === "string" ||
    typeof decoded.id !== "number" ||
    !Number.isSafeInteger(decoded.id) ||
    decoded.id <= 0 ||
    typeof decoded.username !== "string" ||
    typeof decoded.role !== "string" ||
    typeof decoded.tokenVersion !== "number" ||
    !Number.isSafeInteger(decoded.tokenVersion) ||
    decoded.tokenVersion < 0
  ) {
    return res.status(401).json({
      success: false,
      message:
        "Invalid session. Please login again.",
    });
  }

  try {

    // Retrieve current user details
    const [rows] =
      await pool.execute<AuthUserRow[]>(
        `
        SELECT
          users.id,
          users.username,
          users.token_version,
          users.is_active,
          roles.role_name AS role
        FROM users
        INNER JOIN roles
          ON users.role_id = roles.id
        WHERE users.id = ?
        LIMIT 1
        `,
        [decoded.id]
      );

    // Check whether user still exists
    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    const user = rows[0];

    // ==========================================
// BLOCK DEACTIVATED ACCOUNTS
// ==========================================

if (user.is_active !== 1) {

  return res.status(401).json({

    success: false,

    message:
      "Your account has been deactivated. Please contact the Principal.",

    code: "ACCOUNT_DEACTIVATED",

  });

}

    // Check token version
    if (
      user.token_version !== decoded.tokenVersion
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Session expired. Please login again.",
      });
    }

    // Check whether account details changed
    if (
      user.role !== decoded.role ||
      user.username !== decoded.username
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Account details changed. Please login again.",
      });
    }

    // Attach current database user information
    req.user = {
      id: user.id,
      username: user.username,
      role: user.role,
    };

  } catch (error) {
    console.error(
      "Authentication database error:",
      error
    );

    return res.status(503).json({
      success: false,
      message:
        "Authentication service temporarily unavailable.",
    });
  }

  next();
};

// ==========================================
// ROLE AUTHORIZATION MIDDLEWARE
// ==========================================

export const authorizeRole = (
  ...allowedRoles: string[]
) => {

  return (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) => {

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to access this resource.",
      });
    }

    next();
  };
};