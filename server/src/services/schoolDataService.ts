
import type { RowDataPacket } from "mysql2";

import pool from "../config/database.js";

// ======================================
// INTERFACES
// ======================================

interface StudentStatistics extends RowDataPacket {
    totalStudents: number;
    totalBoys: number;
    totalGirls: number;
    otherStudents: number;
}

interface StaffStatistics extends RowDataPacket {
    totalStaff: number;
}

interface ClassStatistics extends RowDataPacket {
    classId: number;
    className: string;
    section: string;
    totalStudents: number;
}

interface AttendanceStatistics extends RowDataPacket {
    totalStudents: number;
    present: number;
    absent: number;
    leave: number;
    unmarked: number;
}

// ======================================
// GET CURRENT INDIAN DATE
// ======================================

export const getToday = (): string => {
    return new Date(
        Date.now() + 330 * 60 * 1000
    ).toISOString().slice(0, 10);
};

// ======================================
// STUDENT STATISTICS
// ======================================

export const getStudentStatistics = async () => {

    const [rows] = await pool.query<StudentStatistics[]>(`
        SELECT
            COUNT(*) AS totalStudents,

            COALESCE(SUM(
                CASE
                    WHEN LOWER(TRIM(gender)) = 'male'
                    THEN 1 ELSE 0
                END
            ), 0) AS totalBoys,

            COALESCE(SUM(
                CASE
                    WHEN LOWER(TRIM(gender)) = 'female'
                    THEN 1 ELSE 0
                END
            ), 0) AS totalGirls,

            COALESCE(SUM(
                CASE
                    WHEN gender IS NULL
                    OR LOWER(TRIM(gender))
                    NOT IN ('male', 'female')
                    THEN 1 ELSE 0
                END
            ), 0) AS otherStudents

        FROM students
    `);

    return {
        totalStudents: Number(rows[0].totalStudents),
        totalBoys: Number(rows[0].totalBoys),
        totalGirls: Number(rows[0].totalGirls),
        otherStudents: Number(rows[0].otherStudents)
    };
};

// ======================================
// STAFF STATISTICS
// ======================================

export const getStaffStatistics = async () => {

    const [rows] = await pool.query<StaffStatistics[]>(`
        SELECT COUNT(*) AS totalStaff
        FROM staff
    `);

    return {
        totalStaff: Number(rows[0].totalStaff)
    };
};

// ======================================
// CLASS STATISTICS
// ======================================

export const getClassStatistics = async () => {

    const [rows] = await pool.query<ClassStatistics[]>(`
        SELECT
            c.id AS classId,
            c.class_name AS className,
            c.section,
            COUNT(s.id) AS totalStudents

        FROM classes c

        LEFT JOIN students s
            ON s.class_id = c.id

        GROUP BY
            c.id,
            c.class_name,
            c.section

        ORDER BY c.id
    `);

    return {
        totalClasses: rows.length,

        classes: rows.map(row => ({
            classId: row.classId,
            className: row.className,
            section: row.section,
            totalStudents: Number(row.totalStudents)
        }))
    };
};

// ======================================
// TODAY'S ATTENDANCE
// ======================================

export const getTodayAttendance = async () => {

    const today = getToday();

    const [rows] = await pool.query<AttendanceStatistics[]>(`
        SELECT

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
                CASE WHEN a.id IS NULL
                THEN 1 ELSE 0 END
            ), 0) AS unmarked

        FROM students s

        LEFT JOIN attendance a
            ON a.student_id = s.id
            AND a.class_id = s.class_id
            AND a.attendance_date = ?

    `, [today]);

    const totalStudents = Number(rows[0].totalStudents);
    const present = Number(rows[0].present);
    const absent = Number(rows[0].absent);
    const leave = Number(rows[0].leave);
    const unmarked = Number(rows[0].unmarked);

    const markedStudents = present + absent + leave;

    const attendancePercentage =
        totalStudents > 0 && markedStudents > 0
            ? Number(
                ((present / totalStudents) * 100).toFixed(2)
              )
            : null;

    const markingPercentage =
        totalStudents > 0
            ? Number(
                ((markedStudents / totalStudents) * 100).toFixed(2)
              )
            : 0;

    return {
        date: today,
        totalStudents,
        present,
        absent,
        leave,
        unmarked,
        markedStudents,
        attendancePercentage,
        markingPercentage
    };
};
