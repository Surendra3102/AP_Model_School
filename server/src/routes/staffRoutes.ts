
import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";

import pool from "../config/database.js";

import {
  authenticateToken,
  authorizeRole,
  type AuthRequest
} from "../middleware/authMiddleware.js";

const router = Router();


// GET: LOGGED-IN STAFF PROFILE

router.get(
  "/profile",
  authenticateToken,
  authorizeRole("staff"),
  async (req: AuthRequest, res: Response) => {

    try {

      // VERIFY AUTHENTICATED USER

      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication required."
        });
      }

      const userId = req.user.id;


      // RETRIEVE STAFF PROFILE

      const [rows] =
        await pool.query<RowDataPacket[]>(`

          SELECT

            s.id,

            s.user_id AS userId,

            s.employee_number AS employeeNumber,

            s.full_name AS fullName,

            s.designation,

            u.username,

            u.email,

            u.email_verified_at AS emailVerifiedAt,

            s.phone_number AS phoneNumber,

            s.qualification,

            s.specialization,

            s.university,

            s.graduation_year AS graduationYear,

            s.experience_years AS experienceYears,

            u.created_at AS createdAt

          FROM staff s

          INNER JOIN users u
            ON s.user_id = u.id

          WHERE u.id = ?

        `, [userId]);


      // CHECK STAFF PROFILE EXISTS

      if (rows.length === 0) {

        return res.status(404).json({

          success: false,

          message: "Staff profile not found."

        });

      }


      // SUCCESS RESPONSE

      return res.status(200).json({

        success: true,

        message: "Staff profile retrieved successfully.",

        staff: rows[0]

      });

    } catch (error) {

      console.error(
        "Staff profile error:",
        error instanceof Error
          ? error.name
          : "Unknown error"
      );

      return res.status(500).json({

        success: false,

        message: "Unable to retrieve staff profile."

      });

    }

  }
);

export default router;
