import dotenv from "dotenv";
import { type ResultSetHeader } from "mysql2";

import pool from "../config/database.js";

dotenv.config();

async function configurePrincipalEmail() {
  try {
    const email = process.env.PRINCIPAL_EMAIL
      ?.trim()
      .toLowerCase();

    if (!email) {
      throw new Error(
        "PRINCIPAL_EMAIL is missing from .env"
      );
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      email.length > 255 ||
      !emailPattern.test(email)
    ) {
      throw new Error("Invalid Principal email address");
    }

    const [result] =
      await pool.execute<ResultSetHeader>(
        `
        UPDATE users
        INNER JOIN roles
          ON users.role_id = roles.id
        SET users.email = ?
        WHERE users.username = ?
          AND roles.role_name = ?
        `,
        [email, "principal", "principal"]
      );

    if (result.affectedRows === 0) {
      throw new Error("Principal account not found");
    }

    console.log(
      "Principal recovery email configured successfully!"
    );

  } catch (error) {
    console.error(
      "Principal email configuration failed:",
      error
    );

    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

configurePrincipalEmail();