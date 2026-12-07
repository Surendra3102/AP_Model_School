import { type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { type RowDataPacket } from "mysql2";

import pool from "../config/database.js";
import generateToken from "../utils/generateToken.js";

// ==========================================
// USER DATABASE INTERFACE
// ==========================================

interface UserRow extends RowDataPacket {
  id: number;
  username: string;
  password: string;
  role: string;
  token_version: number;
  is_active: number;
}

// ==========================================
// LOGIN CONTROLLER
// ==========================================

export const login = async (
  req: Request,
  res: Response
) => {
  try {
    const {
      username,
      password,
      role,
    } = req.body ?? {};

    // Validate input
    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string" ||
      !username.trim() ||
      !password ||
      !role.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Username, password and role are required",
      });
    }

    // Find user, role and token version
    const [rows] =
      await pool.execute<UserRow[]>(
        `
        SELECT
          users.id,
          users.username,
          users.password,
          users.token_version,
          users.is_active,
          roles.role_name AS role
        FROM users
        INNER JOIN roles
          ON users.role_id = roles.id
        WHERE users.username = ?
        LIMIT 1
        `,
        [username.trim()]
      );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    const user = rows[0];

    // Check selected role
    if (
      user.role !== role.trim().toLowerCase()
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized for this role",
      });
    }

    // Verify password
    const isPasswordValid =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    // ==========================================
// CHECK ACCOUNT STATUS
// ==========================================

if (user.is_active !== 1) {

  return res.status(403).json({

    success: false,

    message:
      "Your account has been deactivated. Please contact the Principal.",

    code: "ACCOUNT_DEACTIVATED",

  });

}

    // Generate JWT with token version
    const token = generateToken({
      id: user.id,
      username: user.username,
      role: user.role,
      tokenVersion: user.token_version,
    });

    // Preserve existing response structure
    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};