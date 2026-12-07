
import type { RowDataPacket } from "mysql2";

import pool from "../config/database.js";

import { getToday } from "./schoolDataService.js";

// ==========================================
// GET STAFF PROFILE
// ==========================================

export const getStaffProfile = async (
    userId: number
) => {

    const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT
            employee_number AS employeeNumber,
            full_name AS fullName,
            designation

        FROM staff

        WHERE user_id = ?

    `, [userId]);

    return rows[0] ?? null;
};

// ==========================================
// GET ASSIGNED CLASSES
// ==========================================

export const getStaffAssignedClasses = async (
    userId: number
) => {

    const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT
            c.id AS classId,
            c.class_name AS className,
            c.section,
            COUNT(s.id) AS totalStudents

        FROM staff st

        INNER JOIN staff_classes sc
            ON sc.staff_id = st.id

        INNER JOIN classes c
            ON c.id = sc.class_id

        LEFT JOIN students s
            ON s.class_id = c.id

        WHERE st.user_id = ?

        GROUP BY
            c.id,
            c.class_name,
            c.section

        ORDER BY c.id

    `, [userId]);

    return {
        totalAssignedClasses: rows.length,

        classes: rows.map(row => ({
            classId: row.classId,
            className: row.className,
            section: row.section,
            totalStudents: Number(row.totalStudents)
        }))
    };
};

// ==========================================
// GET ASSIGNED STUDENT STATISTICS
// ==========================================

export const getStaffStudentStatistics = async (
    userId: number
) => {

    const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT

            COUNT(s.id) AS totalStudents,

            COALESCE(SUM(
                CASE
                    WHEN LOWER(TRIM(s.gender)) = 'male'
                    THEN 1 ELSE 0
                END
            ), 0) AS totalBoys,

            COALESCE(SUM(
                CASE
                    WHEN LOWER(TRIM(s.gender)) = 'female'
                    THEN 1 ELSE 0
                END
            ), 0) AS totalGirls

        FROM staff st

        INNER JOIN staff_classes sc
            ON sc.staff_id = st.id

        INNER JOIN students s
            ON s.class_id = sc.class_id

        WHERE st.user_id = ?

    `, [userId]);

    const totalStudents = Number(rows[0].totalStudents);
    const totalBoys = Number(rows[0].totalBoys);
    const totalGirls = Number(rows[0].totalGirls);

    return {
        totalStudents,
        totalBoys,
        totalGirls,
        otherStudents:
            totalStudents - totalBoys - totalGirls
    };
};

// ==========================================
// GET ASSIGNED CLASS ATTENDANCE
// ==========================================

export const getStaffTodayAttendance = async (
    userId: number
) => {

    const today = getToday();

    const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT

            c.id AS classId,
            c.class_name AS className,
            c.section,

            COUNT(s.id) AS totalStudents,

            COALESCE(SUM(
                CASE WHEN a.status = 'present'
                THEN 1 ELSE 0 END
            ), 0) AS present,

            COALESCE(SUM(
                CASE WHEN a.status = 'absent'
                THEN 1 ELSE 0 END
            ), 0) AS absent,

            COALESCE(SUM(
                CASE WHEN a.status = 'leave'
                THEN 1 ELSE 0 END
            ), 0) AS \`leave\`,

            COALESCE(SUM(
                CASE
                    WHEN s.id IS NOT NULL
                    AND a.id IS NULL
                    THEN 1 ELSE 0
                END
            ), 0) AS unmarked

        FROM staff st

        INNER JOIN staff_classes sc
            ON sc.staff_id = st.id

        INNER JOIN classes c
            ON c.id = sc.class_id

        LEFT JOIN students s
            ON s.class_id = c.id

        LEFT JOIN attendance a
            ON a.student_id = s.id
            AND a.class_id = c.id
            AND a.attendance_date = ?

        WHERE st.user_id = ?

        GROUP BY
            c.id,
            c.class_name,
            c.section

        ORDER BY c.id

    `, [today, userId]);

    return {
        date: today,

        classes: rows.map(row => {

            const totalStudents =
                Number(row.totalStudents);

            const present = Number(row.present);
            const absent = Number(row.absent);
            const leave = Number(row.leave);
            const unmarked = Number(row.unmarked);

            const markedStudents =
                present + absent + leave;

            return {
                classId: row.classId,
                className: row.className,
                section: row.section,
                totalStudents,
                present,
                absent,
                leave,
                unmarked,
                markedStudents,

                attendancePercentage:
                    totalStudents > 0 && markedStudents > 0
                        ? Number(
                            ((present / totalStudents) * 100)
                                .toFixed(2)
                          )
                        : null,

                markingPercentage:
                    totalStudents > 0
                        ? Number(
                            ((markedStudents / totalStudents) * 100)
                                .toFixed(2)
                          )
                        : 0
            };
        })
    };
};
