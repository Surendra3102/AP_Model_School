import { updateStaff, deactivateStaff, restoreStaff } from "../controllers/staffController.js";
import {
  generateEmployeeId,
} from "../utils/generateEmployeeId.js";
import { getPaginatedStaff } from "../controllers/staffPaginationController.js";
import {
  validatePassword,
} from "../utils/passwordValidator.js";
import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import pool from "../config/database.js";

import {
  authenticateToken,
  authorizeRole,
  type AuthRequest
} from "../middleware/authMiddleware.js";

const router = Router();


// GET: PRINCIPAL DASHBOARD

router.get(
  "/dashboard",
  authenticateToken,
  authorizeRole("principal"),
  (req: AuthRequest, res: Response) => {
    res.json({
      success: true,
      message: "Welcome to Principal Dashboard!",
      user: req.user,
      dashboard: {
        totalStudents: 382,
        totalStaff: 24,
        attendancePercentage: 85,
        pendingFees: 45000
      }
    });
  }
);


// POST: CREATE STAFF ACCOUNT

router.post(
  "/staff",
  authenticateToken,
  authorizeRole("principal"),
  async (req: AuthRequest, res: Response) => {

    const {
      fullName,
      designation,
      email,
      phoneNumber,
      qualification,
      specialization,
      university,
      graduationYear,
      experienceYears,
      username,
      password
    } = req.body ?? {};


    // VALIDATE REQUIRED FIELDS

    const requiredFields = [
  {
    value: fullName,
    name: "Full name",
    max: 150,
  },
  {
    value: designation,
    name: "Designation",
    max: 100,
  },
  {
    value: email,
    name: "Email",
    max: 255,
  },
  {
    value: phoneNumber,
    name: "Phone number",
    max: 20,
  },
  {
    value: qualification,
    name: "Qualification",
    max: 100,
  },
  {
    value: username,
    name: "Username",
    max: 100,
  },
];

    for (const field of requiredFields) {

      if (
        typeof field.value !== "string" ||
        !field.value.trim() ||
        field.value.trim().length > field.max
      ) {
        return res.status(400).json({
          success: false,
          message: `Enter a valid ${field.name.toLowerCase()}.`
        });
      }

    }


    // NORMALIZE INPUT VALUES

    const cleanEmail = email.trim().toLowerCase();

    const cleanUsername = username.trim();

    


    // VALIDATE EMAIL

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }


    // VALIDATE PHONE NUMBER

    const phonePattern = /^(?:\+91)?[6-9]\d{9}$/;

    if (!phonePattern.test(phoneNumber.trim())) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid Indian mobile number."
      });
    }

    // VALIDATE STRONG PASSWORD

    const passwordValidation =
      validatePassword(password);

    if (!passwordValidation.isValid) {

      return res.status(400).json({
        success: false,

        message:
          passwordValidation.errors.join(" "),

        errors:
          passwordValidation.errors,
      });

    }


    // VALIDATE OPTIONAL TEXT FIELDS

    const optionalFields = [
      { value: specialization, max: 100 },
      { value: university, max: 200 }
    ];

    for (const field of optionalFields) {

      if (
        field.value != null &&
        (
          typeof field.value !== "string" ||
          field.value.trim().length > field.max
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid educational information."
        });
      }

    }


    // CONVERT OPTIONAL NUMERIC FIELDS

    const parseOptionalInteger = (
      value: unknown
    ): number | null => {

      if (
        value === undefined ||
        value === null ||
        (
          typeof value === "string" &&
          value.trim() === ""
        )
      ) {
        return null;
      }

      if (
        typeof value !== "number" &&
        typeof value !== "string"
      ) {
        return NaN;
      }

      if (
        typeof value === "string" &&
        !/^\d+$/.test(value.trim())
      ) {
        return NaN;
      }

      return Number(value);

    };

    const parsedGraduationYear =
      parseOptionalInteger(graduationYear);

    const parsedExperienceYears =
      parseOptionalInteger(experienceYears);

    const currentYear = new Date().getFullYear();


    // VALIDATE GRADUATION YEAR

    if (
      parsedGraduationYear !== null &&
      (
        !Number.isInteger(parsedGraduationYear) ||
        parsedGraduationYear < 1950 ||
        parsedGraduationYear > currentYear
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid graduation year."
      });
    }


    // VALIDATE EXPERIENCE

    if (
      parsedExperienceYears !== null &&
      (
        !Number.isInteger(parsedExperienceYears) ||
        parsedExperienceYears < 0 ||
        parsedExperienceYears > 60
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Experience must be between 0 and 60 years."
      });
    }


    // DATABASE TRANSACTION

    let connection:
      Awaited<ReturnType<typeof pool.getConnection>>
      | undefined;

    try {

      // Hash password before opening transaction

      const hashedPassword =
        await bcrypt.hash(password, 12);

      connection = await pool.getConnection();

      await connection.query("BEGIN PESSIMISTIC");


      // FIND STAFF ROLE

      const [roleRows] =
        await connection.query<RowDataPacket[]>(
          "SELECT id FROM roles WHERE role_name = ?",
          ["staff"]
        );

      if (roleRows.length === 0) {

        await connection.rollback();

        return res.status(500).json({
          success: false,
          message: "Staff role not found."
        });

      }

      const roleId = roleRows[0].id;


      // CHECK DUPLICATE USERNAME

      const [existingUsername] =
        await connection.query<RowDataPacket[]>(
          "SELECT id FROM users WHERE username = ?",
          [cleanUsername]
        );

      if (existingUsername.length > 0) {

        await connection.rollback();

        return res.status(409).json({
          success: false,
          message: "Username already exists."
        });

      }


      // CHECK DUPLICATE EMAIL

      const [existingEmail] =
        await connection.query<RowDataPacket[]>(
          "SELECT id FROM users WHERE email = ?",
          [cleanEmail]
        );

      if (existingEmail.length > 0) {

        await connection.rollback();

        return res.status(409).json({
          success: false,
          message: "Email address already exists."
        });

      }


      

      // GENERATE UNIQUE EMPLOYEE NUMBER

      const cleanEmployeeNumber =
        await generateEmployeeId(connection);

      
      // CREATE USER LOGIN ACCOUNT

      const [userResult] =
        await connection.execute<ResultSetHeader>(`

          INSERT INTO users (

            username,
            password,
            role_id,
            email

          )

          VALUES (?, ?, ?, ?)

        `, [

          cleanUsername,
          hashedPassword,
          roleId,
          cleanEmail

        ]);

      const userId = userResult.insertId;


      // CREATE STAFF PROFILE

      const [staffResult] =
        await connection.execute<ResultSetHeader>(`

          INSERT INTO staff (

            employee_number,
            full_name,
            designation,
            user_id,
            phone_number,
            qualification,
            specialization,
            university,
            graduation_year,
            experience_years

          )

          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

        `, [

          cleanEmployeeNumber,
          fullName.trim(),
          designation.trim(),
          userId,
          phoneNumber.trim(),
          qualification.trim(),
          specialization?.trim() || null,
          university?.trim() || null,
          parsedGraduationYear,
          parsedExperienceYears

        ]);

      const staffId = staffResult.insertId;


      // SAVE TRANSACTION

      await connection.commit();


      // SUCCESS RESPONSE

      return res.status(201).json({

        success: true,

        message: "Staff account created successfully.",

        staff: {

          id: staffId,
          userId,

          employeeNumber: cleanEmployeeNumber,

          fullName: fullName.trim(),

          designation: designation.trim(),

          email: cleanEmail,

          emailVerified: false,

          phoneNumber: phoneNumber.trim(),

          qualification: qualification.trim(),

          specialization:
            specialization?.trim() || null,

          university:
            university?.trim() || null,

          graduationYear: parsedGraduationYear,

          experienceYears: parsedExperienceYears,

          username: cleanUsername

        }

      });

    } catch (error) {

  // ROLLBACK TRANSACTION

  if (connection) {
    await connection.rollback().catch(() => {});
  }

  console.error(
    "Create staff error:",
    error instanceof Error
      ? error.name
      : "Unknown error"
  );

  // HANDLE DUPLICATE ENTRY

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  ) {
    return res.status(409).json({
      success: false,
      message:
        "Username, email or employee number already exists."
    });
  }

  // HANDLE TRANSACTION CONFLICTS

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (
      error.code === "ER_LOCK_DEADLOCK" ||
      error.code === "ER_LOCK_WAIT_TIMEOUT"
    )
  ) {
    return res.status(503).json({
      success: false,
      message:
        "Staff creation is temporarily busy. Please try again."
    });
  }

  // HANDLE OTHER SERVER ERRORS

  return res.status(500).json({
    success: false,
    message: "Unable to create staff account."
  });

} finally {

  // RELEASE DATABASE CONNECTION

  connection?.release();

}

  }
);


// GET: RETRIEVE ALL STAFF ACCOUNTS

router.get(
  "/staff",
  authenticateToken,
  authorizeRole("principal"),
  async (_req: AuthRequest, res: Response) => {

    try {

      const [staffRows] =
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
            u.is_active AS isActive,
            u.deactivated_at AS deactivatedAt,
            u.deactivated_by AS deactivatedBy,
            u.deactivation_reason AS deactivationReason,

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

          ORDER BY u.created_at DESC, s.id DESC

        `);

      return res.status(200).json({

        success: true,

        count: staffRows.length,

        staff: staffRows

      });

    } catch (error) {

      console.error(
        "Get staff error:",
        error instanceof Error
          ? error.name
          : "Unknown error"
      );

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve staff accounts."
      });

    }

  }
);
router.get(
  "/staff/paginated",
  authenticateToken,
  authorizeRole("principal"),
  getPaginatedStaff
);
router.put("/staff/:id", authenticateToken, authorizeRole("principal"), updateStaff);
router.patch("/staff/:id/deactivate", authenticateToken, authorizeRole("principal"), deactivateStaff);
router.patch(
  "/staff/:id/restore",
  authenticateToken,
  authorizeRole("principal"),
  restoreStaff
);

export default router;
