import type { Request, Response } from "express";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import pool from "../config/database.js";

const assignmentSelectQuery = `
    SELECT
        sc.id,
        sc.staff_id AS staffId,
        s.employee_number AS employeeNumber,
        s.full_name AS staffName,
        s.designation,
        sc.class_id AS classId,
        c.class_name AS className,
        c.section,
        sc.assigned_at AS assignedAt
    FROM staff_classes sc
    INNER JOIN staff s
        ON sc.staff_id = s.id
    INNER JOIN classes c
        ON sc.class_id = c.id
`;

// 1. Assign class to staff
export const assignClass = async (
    req: Request,
    res: Response
) => {
    try {
        const { staffId, classId } = req.body ?? {};

        // Validate IDs
        if (
            !Number.isSafeInteger(staffId) ||
            staffId <= 0 ||
            !Number.isSafeInteger(classId) ||
            classId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid staff ID and class ID are required."
            });
        }

        // Check whether staff exists
        const [staff] = await pool.query<RowDataPacket[]>(
            `SELECT s.id, u.is_active AS isActive FROM staff s INNER JOIN users u ON s.user_id = u.id WHERE s.id = ?`,
            [staffId]
        );

        if (staff.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Staff member not found."
            });
        }

        if (staff[0].isActive !== 1) {
            return res.status(409).json({ success: false, message: "Cannot assign a class to an inactive staff member." });
        }

        // Check whether class exists
        const [classes] = await pool.query<RowDataPacket[]>(
            "SELECT id FROM classes WHERE id = ?",
            [classId]
        );

        if (classes.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        // Check existing assignment
        const [existingAssignment] =
            await pool.query<RowDataPacket[]>(
                `SELECT id
                 FROM staff_classes
                 WHERE staff_id = ?
                 AND class_id = ?`,
                [staffId, classId]
            );

        if (existingAssignment.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This class is already assigned to the staff member."
            });
        }

        // Create assignment
        const [result] = await pool.query<ResultSetHeader>(
            `INSERT INTO staff_classes
                (staff_id, class_id)
             VALUES (?, ?)`,
            [staffId, classId]
        );

        // Retrieve complete assignment details
        const [assignment] =
            await pool.query<RowDataPacket[]>(
                `${assignmentSelectQuery}
                 WHERE sc.id = ?`,
                [result.insertId]
            );

        return res.status(201).json({
            success: true,
            message: "Class assigned successfully.",
            assignment: assignment[0]
        });

    } catch (error) {
        console.error("Assign class error:", error);

        const dbError = error as { code?: string };

        if (dbError.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Class assignment already exists."
            });
        }

        if (dbError.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(409).json({
                success: false,
                message: "Staff or class no longer exists."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to assign class."
        });
    }
};


// 2. Get all staff-class assignments
export const getAssignments = async (
    req: Request,
    res: Response
) => {
    try {
        const { staffId, classId } = req.query;

        const conditions: string[] = [];
        const values: number[] = [];

        // Optional staff filter
        if (staffId !== undefined) {

            const id = Number(staffId);

            if (
                typeof staffId !== "string" ||
                !Number.isSafeInteger(id) ||
                id <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid staff ID."
                });
            }

            conditions.push("sc.staff_id = ?");
            values.push(id);
        }

        // Optional class filter
        if (classId !== undefined) {

            const id = Number(classId);

            if (
                typeof classId !== "string" ||
                !Number.isSafeInteger(id) ||
                id <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid class ID."
                });
            }

            conditions.push("sc.class_id = ?");
            values.push(id);
        }

        const whereClause =
            conditions.length > 0
                ? `WHERE ${conditions.join(" AND ")}`
                : "";

        const [assignments] =
            await pool.query<RowDataPacket[]>(
                `${assignmentSelectQuery}
                 ${whereClause}
                 ORDER BY s.full_name ASC, c.id ASC`,
                values
            );

        return res.status(200).json({
            success: true,
            totalAssignments: assignments.length,
            assignments
        });

    } catch (error) {
        console.error("Get assignments error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve class assignments."
        });
    }
};


// 3. Remove class assignment
export const removeAssignment = async (
    req: Request,
    res: Response
) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid assignment ID."
            });
        }

        const [result] = await pool.query<ResultSetHeader>(
            "DELETE FROM staff_classes WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Class assignment not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Class assignment removed successfully."
        });

    } catch (error) {
        console.error("Remove assignment error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to remove class assignment."
        });
    }
};