
import type { Response, NextFunction } from "express";
import type { RowDataPacket } from "mysql2";

import type { AuthRequest } from "./authMiddleware.js";
import pool from "../config/database.js";

// Extend authenticated request
export interface StaffRequest extends AuthRequest {
    staffId?: number;
}

// Find staff ID from authenticated user ID
export const resolveStaff = async (
    req: StaffRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const [staff] = await pool.query<RowDataPacket[]>(
            `SELECT id
             FROM staff
             WHERE user_id = ?`,
            [req.user.id]
        );

        if (staff.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Staff profile not found."
            });
        }

        req.staffId = staff[0].id;

        next();

    } catch (error) {
        console.error("Resolve staff error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify staff profile."
        });
    }
};

// Check whether staff has access to a class
export const hasClassAccess = async (
    staffId: number,
    classId: number
): Promise<boolean> => {

    const [assignments] =
        await pool.query<RowDataPacket[]>(
            `SELECT id
             FROM staff_classes
             WHERE staff_id = ?
             AND class_id = ?
             LIMIT 1`,
            [staffId, classId]
        );

    return assignments.length > 0;
};
