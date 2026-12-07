
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import pool from "../config/database.js";

dotenv.config();

async function createPrincipal() {
  try {
    const username = "principal";
    const password = process.env.INITIAL_PRINCIPAL_PASSWORD;

    if (!password || password.length < 12) {
      throw new Error(
        "Set INITIAL_PRINCIPAL_PASSWORD to a value of at least 12 characters"
      );
    }

    const [roles]: any = await pool.execute(
      "SELECT id FROM roles WHERE role_name = ?",
      ["principal"]
    );

    if (roles.length === 0) {
      throw new Error("Principal role not found");
    }

    const [existingUsers]: any = await pool.execute(
      "SELECT id FROM users WHERE username = ?",
      [username]
    );

    if (existingUsers.length > 0) {
      console.log("Principal account already exists.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await pool.execute(
      "INSERT INTO users (username, password, role_id) VALUES (?, ?, ?)",
      [username, hashedPassword, roles[0].id]
    );

    console.log("Principal account created successfully!");
    console.log("Username: principal");

  } catch (error) {
    console.error("Principal setup failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createPrincipal();
