
import type { Response } from "express";
import type { RowDataPacket } from "mysql2";

import pool from "../config/database.js";

import type {
    StaffRequest
} from "../middleware/staffAccessMiddleware.js";

import {
    hasClassAccess
} from "../middleware/staffAccessMiddleware.js";


// 1. Get assigned classes

export const getAssignedClasses = async (
    req: StaffRequest,
    res: Response
) => {
    try {
        const staffId = req.staffId!;

        const [classes] =
            await pool.query<RowDataPacket[]>(
                `SELECT
                    c.id,
                    c.class_name AS className,
                    c.section,
                    COUNT(s.id) AS totalStudents

                 FROM staff_classes sc

                 INNER JOIN classes c
                    ON sc.class_id = c.id

                 LEFT JOIN students s
                    ON s.class_id = c.id

                 WHERE sc.staff_id = ?

                 GROUP BY
                    c.id,
                    c.class_name,
                    c.section

                 ORDER BY c.id ASC`,
                [staffId]
            );

        return res.status(200).json({
            success: true,
            totalClasses: classes.length,
            classes
        });

    } catch (error) {
        console.error(
            "Get assigned classes error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve assigned classes."
        });
    }
};


// 2. Get students from assigned class

export const getClassStudents = async (
    req: StaffRequest,
    res: Response
) => {
    try {
        const staffId = req.staffId!;
        const classId = Number(req.params.id);

        // Validate class ID
        if (
            !Number.isSafeInteger(classId) ||
            classId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid class ID."
            });
        }

        // Verify class authorization
        const allowed = await hasClassAccess(
            staffId,
            classId
        );

        if (!allowed) {
            return res.status(403).json({
                success: false,
                message:
                    "You are not authorized to access this class."
            });
        }

        // Retrieve class details
        const [classes] =
            await pool.query<RowDataPacket[]>(
                `SELECT
                    id,
                    class_name AS className,
                    section
                 FROM classes
                 WHERE id = ?`,
                [classId]
            );

        if (classes.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        // Retrieve students, enforcing assignment in query
        const [students] =
            await pool.query<RowDataPacket[]>(
                `SELECT
                    s.id,
                    s.admission_number AS admissionNumber,
                    s.full_name AS fullName,
                    s.gender,
                    s.class_id AS classId

                 FROM students s

                 INNER JOIN staff_classes sc
                    ON sc.class_id = s.class_id

                 WHERE s.class_id = ?
                 AND sc.staff_id = ?

                 ORDER BY s.full_name ASC, s.id ASC`,
                [classId, staffId]
            );

        return res.status(200).json({
            success: true,
            class: classes[0],
            totalStudents: students.length,
            students
        });

    } catch (error) {
        console.error(
            "Get class students error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve students."
        });
    }
};
type AttendanceStatus = "present" | "absent" | "leave";

interface AttendanceRecord {
    studentId: number;
    status: AttendanceStatus;
}

const isValidAttendanceDate = (
    value: unknown
): value is string => {

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        return false;
    }

    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());

    return value >= "1000-01-01" && value <= today;
};


// 5. Update existing attendance

export const updateAttendance = async (
    req: StaffRequest,
    res: Response
) => {
    const staffId = req.staffId;

    const {
        classId,
        attendanceDate,
        attendance
    } = req.body ?? {};

    // Validate staff
    if (!staffId) {
        return res.status(403).json({
            success: false,
            message: "Staff profile not found."
        });
    }

    // Validate class ID
    if (
        !Number.isSafeInteger(classId) ||
        classId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid class ID."
        });
    }

    // Validate date
    if (!isValidAttendanceDate(attendanceDate)) {
        return res.status(400).json({
            success: false,
            message: "Invalid attendance date."
        });
    }

    // Validate attendance array
    if (
        !Array.isArray(attendance) ||
        attendance.length === 0 ||
        attendance.length > 1000
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide between 1 and 1000 attendance records."
        });
    }

    const validStatuses: AttendanceStatus[] = [
        "present",
        "absent",
        "leave"
    ];

    const studentIds = new Set<number>();

    // Validate every record
    for (const record of attendance) {
        if (
            !record ||
            typeof record !== "object" ||
            !Number.isSafeInteger(record.studentId) ||
            record.studentId <= 0 ||
            !validStatuses.includes(record.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance record."
            });
        }

        if (studentIds.has(record.studentId)) {
            return res.status(400).json({
                success: false,
                message: "Duplicate student ID."
            });
        }

        studentIds.add(record.studentId);
    }

    const records: AttendanceRecord[] = attendance;

    let connection;

    try {
        connection = await pool.getConnection();

        await connection.query("BEGIN PESSIMISTIC");

        // Verify class assignment
        const [assignments] =
            await connection.query<RowDataPacket[]>(
                `SELECT id
                 FROM staff_classes
                 WHERE staff_id = ?
                 AND class_id = ?
                 FOR UPDATE`,
                [staffId, classId]
            );

        if (assignments.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "You are not authorized to update this class."
            });
        }

        // Retrieve existing attendance
        const [existingRecords] =
            await connection.query<RowDataPacket[]>(
                `SELECT
                    id,
                    student_id AS studentId,
                    status
                 FROM attendance
                 WHERE class_id = ?
                 AND attendance_date = ?
                 ORDER BY student_id
                 FOR UPDATE`,
                [classId, attendanceDate]
            );

        if (existingRecords.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Attendance not found. Submit attendance first."
            });
        }

        const existingStudentIds = new Set(
            existingRecords.map(
                record => Number(record.studentId)
            )
        );

        // Verify complete attendance records
        if (records.length !== existingRecords.length) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Provide all existing attendance records."
            });
        }

        // Verify student IDs
        for (const record of records) {
            if (!existingStudentIds.has(record.studentId)) {
                await connection.rollback();

                return res.status(400).json({
                    success: false,
                    message: `Attendance not found for student ${record.studentId}.`
                });
            }
        }

        // Store original attendance statuses
        const previousStatuses = new Map(
            existingRecords.map(record => [
                Number(record.studentId),
                record.status
            ])
        );

        let updatedRecords = 0;

        // Update changed records only
        for (const record of records) {

            if (
                previousStatuses.get(record.studentId)
                === record.status
            ) {
                continue;
            }

            await connection.query(
                `UPDATE attendance
                 SET status = ?,
                     marked_by = ?,
                     updated_at = CURRENT_TIMESTAMP

                 WHERE student_id = ?
                 AND class_id = ?
                 AND attendance_date = ?`,
                [
                    record.status,
                    staffId,
                    record.studentId,
                    classId,
                    attendanceDate
                ]
            );

            updatedRecords++;
        }

        await connection.commit();

        const present = records.filter(
            record => record.status === "present"
        ).length;

        const absent = records.filter(
            record => record.status === "absent"
        ).length;

        const leave = records.filter(
            record => record.status === "leave"
        ).length;

        return res.status(200).json({
            success: true,
            message: updatedRecords > 0
                ? "Attendance updated successfully."
                : "No attendance changes found.",
            updatedRecords,
            summary: {
                classId,
                attendanceDate,
                totalStudents: records.length,
                present,
                absent,
                leave,
                attendancePercentage: Number(
                    ((present / records.length) * 100)
                        .toFixed(2)
                )
            }
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Rollback error:",
                    rollbackError
                );
            }
        }

        console.error("Update attendance error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update attendance."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// 3. Submit bulk attendance

export const submitAttendance = async (
    req: StaffRequest,
    res: Response
) => {
    const staffId = req.staffId;

    const {
        classId,
        attendanceDate,
        attendance
    } = req.body ?? {};

    if (!staffId) {
        return res.status(403).json({
            success: false,
            message: "Staff profile not found."
        });
    }

    if (
        !Number.isSafeInteger(classId) ||
        classId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid class ID."
        });
    }

    if (!isValidAttendanceDate(attendanceDate)) {
        return res.status(400).json({
            success: false,
            message: "Invalid or future attendance date."
        });
    }

    if (
        !Array.isArray(attendance) ||
        attendance.length === 0 ||
        attendance.length > 1000
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide between 1 and 1000 attendance records."
        });
    }

    const validStatuses: AttendanceStatus[] = [
        "present",
        "absent",
        "leave"
    ];

    const studentIds = new Set<number>();

    for (const record of attendance) {
        if (
            !record ||
            typeof record !== "object" ||
            !Number.isSafeInteger(record.studentId) ||
            record.studentId <= 0 ||
            !validStatuses.includes(record.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID or attendance status."
            });
        }

        if (studentIds.has(record.studentId)) {
            return res.status(400).json({
                success: false,
                message: "Duplicate student ID."
            });
        }

        studentIds.add(record.studentId);
    }

    const records: AttendanceRecord[] = attendance;

    let connection;

    try {
        connection = await pool.getConnection();

        await connection.query("BEGIN PESSIMISTIC");

        // Verify staff-class assignment

        const [assignments] =
            await connection.query<RowDataPacket[]>(
                `SELECT id
                 FROM staff_classes
                 WHERE staff_id = ?
                 AND class_id = ?
                 FOR UPDATE`,
                [staffId, classId]
            );

        if (assignments.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "You are not authorized to access this class."
            });
        }

        // Retrieve students

        const [students] =
            await connection.query<RowDataPacket[]>(
                `SELECT id
                 FROM students
                 WHERE class_id = ?
                 ORDER BY id
                 FOR UPDATE`,
                [classId]
            );

        if (students.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "No students found in this class."
            });
        }

        const allowedStudentIds = new Set(
            students.map(student => Number(student.id))
        );

        // Verify student-class membership

        for (const record of records) {
            if (!allowedStudentIds.has(record.studentId)) {
                await connection.rollback();

                return res.status(400).json({
                    success: false,
                    message: `Student ${record.studentId} does not belong to this class.`
                });
            }
        }

        // Require attendance for all students

        if (records.length !== students.length) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Mark attendance for every student."
            });
        }

        // Check duplicate attendance

        const [existingAttendance] =
            await connection.query<RowDataPacket[]>(
                `SELECT id
                 FROM attendance
                 WHERE class_id = ?
                 AND attendance_date = ?
                 LIMIT 1
                 FOR UPDATE`,
                [classId, attendanceDate]
            );

        if (existingAttendance.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Attendance already exists for this date."
            });
        }

        // Prepare bulk insert

        const placeholders = records
            .map(() => "(?, ?, ?, ?, ?)")
            .join(", ");

        const values = records.flatMap(record => [
            record.studentId,
            classId,
            staffId,
            attendanceDate,
            record.status
        ]);

        await connection.query(
            `INSERT INTO attendance (
                student_id,
                class_id,
                marked_by,
                attendance_date,
                status
            )
            VALUES ${placeholders}`,
            values
        );

        await connection.commit();

        // Calculate attendance summary

        const present = records.filter(
            record => record.status === "present"
        ).length;

        const absent = records.filter(
            record => record.status === "absent"
        ).length;

        const leave = records.filter(
            record => record.status === "leave"
        ).length;

        return res.status(201).json({
            success: true,
            message: "Attendance submitted successfully.",
            summary: {
                classId,
                attendanceDate,
                totalStudents: records.length,
                present,
                absent,
                leave,
                attendancePercentage: Number(
                    ((present / records.length) * 100)
                        .toFixed(2)
                )
            }
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Rollback error:", rollbackError);
            }
        }

        console.error("Submit attendance error:", error);

        const dbError = error as { code?: string };

        if (dbError.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Attendance already exists for one or more students."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to submit attendance."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// 4. Retrieve attendance by class and date

export const getAttendance = async (
    req: StaffRequest,
    res: Response
) => {
    try {
        const staffId = req.staffId!;
        const classId = Number(req.query.classId);
        const attendanceDate = req.query.date;

        // Validate class ID
        if (
            typeof req.query.classId !== "string" ||
            !Number.isSafeInteger(classId) ||
            classId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid class ID."
            });
        }

        // Validate date
        if (!isValidAttendanceDate(attendanceDate)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance date."
            });
        }

        // Verify class permission
        const allowed = await hasClassAccess(
            staffId,
            classId
        );

        if (!allowed) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to access this class."
            });
        }

        // Retrieve existing attendance
        const [records] =
            await pool.query<RowDataPacket[]>(
                `SELECT
                    a.id,
                    a.student_id AS studentId,
                    s.admission_number AS admissionNumber,
                    s.full_name AS fullName,
                    a.status,
                    DATE_FORMAT(
                        a.attendance_date,
                        '%Y-%m-%d'
                    ) AS attendanceDate,
                    a.marked_by AS markedBy,
                    st.full_name AS markedByName,
                    a.updated_at AS updatedAt

                 FROM attendance a

                 INNER JOIN students s
                    ON a.student_id = s.id

                 INNER JOIN staff st
                    ON a.marked_by = st.id

                 INNER JOIN staff_classes sc
                    ON sc.class_id = a.class_id

                 WHERE a.class_id = ?
                 AND a.attendance_date = ?
                 AND sc.staff_id = ?

                 ORDER BY s.full_name ASC`,
                [classId, attendanceDate, staffId]
            );

        const present = records.filter(
            record => record.status === "present"
        ).length;

        const absent = records.filter(
            record => record.status === "absent"
        ).length;

        const leave = records.filter(
            record => record.status === "leave"
        ).length;

        return res.status(200).json({
            success: true,
            attendanceExists: records.length > 0,
            classId,
            attendanceDate,
            summary: {
                totalStudents: records.length,
                present,
                absent,
                leave,
                attendancePercentage:
                    records.length > 0
                        ? Number(
                            ((present / records.length) * 100)
                                .toFixed(2)
                        )
                        : 0
            },
            attendance: records
        });

    } catch (error) {
        console.error("Get attendance error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve attendance."
        });
    }
};
