
import type { Response } from "express";
import type { RowDataPacket } from "mysql2";

import pool from "../config/database.js";

import {
    hasClassAccess,
    type StaffRequest
} from "../middleware/staffAccessMiddleware.js";

// ========================================
// TYPES AND INTERFACES
// ========================================

type AttendanceStatus = "present" | "absent" | "leave";

type GenderGroup = "boys" | "girls" | "other";

interface AttendanceStats {
    totalStudents: number;
    present: number;
    absent: number;
    leave: number;
    unmarked: number;
    attendancePercentage: number;
}

interface MonthlyStats {
    totalRecords: number;
    present: number;
    absent: number;
    leave: number;
    attendancePercentage: number;
}

interface GenderWise<T> {
    boys: T;
    girls: T;
    other: T;
}

interface AttendanceRow extends RowDataPacket {
    studentId: number;
    gender: string | null;
    status: AttendanceStatus | null;
}

interface MonthlyAttendanceRow extends RowDataPacket {
    attendanceDate: string;
    gender: string | null;
    present: number;
    absent: number;
    leave: number;
}

interface DailyTrend {
    date: string;
    overall: MonthlyStats;
    genderWise: GenderWise<MonthlyStats>;
}

interface StudentHistoryRow extends RowDataPacket {
    id: number;
    admissionNumber: string;
    fullName: string;
    gender: string | null;
    classId: number;
    className: string;
    section: string;
}

interface StudentAttendanceRecord extends RowDataPacket {
    id: number;
    attendanceDate: string;
    status: AttendanceStatus;
    classId: number;
    className: string;
    section: string;
}

// ========================================
// COMMON HELPER FUNCTIONS
// ========================================

// Get current date in IST

const getToday = (): string => {
    return new Date(
        Date.now() + 330 * 60 * 1000
    ).toISOString().slice(0, 10);
};

// Calculate percentage

const calculatePercentage = (
    value: number,
    total: number
): number => {
    if (total === 0) return 0;

    return Number(
        ((value / total) * 100).toFixed(2)
    );
};

// Validate positive integer IDs

const parsePositiveId = (
    value: unknown
): number | null => {
    if (
        typeof value !== "string" ||
        !/^\d+$/.test(value)
    ) {
        return null;
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return null;
    }

    return id;
};

// Validate date

const isValidDate = (value: string): boolean => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value &&
        value >= "1000-01-01" &&
        value <= getToday()
    );
};

// Validate month and year

const parseMonthYear = (
    rawMonth: unknown,
    rawYear: unknown
) => {
    if (
        typeof rawMonth !== "string" ||
        typeof rawYear !== "string" ||
        !/^\d{1,2}$/.test(rawMonth) ||
        !/^\d{4}$/.test(rawYear)
    ) {
        return null;
    }

    const month = Number(rawMonth);
    const year = Number(rawYear);

    const today = getToday();

    const currentYear = Number(today.slice(0, 4));
    const currentMonth = Number(today.slice(5, 7));

    if (
        month < 1 ||
        month > 12 ||
        year < 2000 ||
        year > currentYear ||
        (
            year === currentYear &&
            month > currentMonth
        )
    ) {
        return null;
    }

    const startDate =
        `${year}-${String(month).padStart(2, "0")}-01`;

    const nextMonthDate =
        new Date(Date.UTC(year, month, 1))
            .toISOString()
            .slice(0, 10);

    return {
        month,
        year,
        today,
        startDate,
        nextMonthDate
    };
};

// Identify gender group

const getGenderGroup = (
    gender: string | null
): GenderGroup => {
    const value = String(gender ?? "")
        .trim()
        .toLowerCase();

    if (value === "male") return "boys";

    if (value === "female") return "girls";

    return "other";
};

// Get authorized class details

const getAuthorizedClass = async (
    staffId: number,
    classId: number
) => {
    const [classes] =
        await pool.query<RowDataPacket[]>(
            `SELECT
                c.id,
                c.class_name AS className,
                c.section
             FROM classes c
             INNER JOIN staff_classes sc
                ON sc.class_id = c.id
             WHERE c.id = ?
               AND sc.staff_id = ?
             LIMIT 1`,
            [classId, staffId]
        );

    return classes[0] ?? null;
};

// ========================================
// DAILY ATTENDANCE HELPER FUNCTIONS
// ========================================

const createStats = (): AttendanceStats => ({
    totalStudents: 0,
    present: 0,
    absent: 0,
    leave: 0,
    unmarked: 0,
    attendancePercentage: 0
});

const createDailyGenderStats =
    (): GenderWise<AttendanceStats> => ({
        boys: createStats(),
        girls: createStats(),
        other: createStats()
    });

const addAttendance = (
    stats: AttendanceStats,
    status: AttendanceStatus | null
): void => {
    stats.totalStudents++;

    switch (status) {
        case "present":
            stats.present++;
            break;

        case "absent":
            stats.absent++;
            break;

        case "leave":
            stats.leave++;
            break;

        default:
            stats.unmarked++;
    }
};

const finalizeStats = (
    stats: AttendanceStats
): void => {
    stats.attendancePercentage =
        calculatePercentage(
            stats.present,
            stats.totalStudents
        );
};

// ========================================
// MONTHLY ATTENDANCE HELPER FUNCTIONS
// ========================================

const createMonthlyStats = (): MonthlyStats => ({
    totalRecords: 0,
    present: 0,
    absent: 0,
    leave: 0,
    attendancePercentage: 0
});

const createMonthlyGenderStats =
    (): GenderWise<MonthlyStats> => ({
        boys: createMonthlyStats(),
        girls: createMonthlyStats(),
        other: createMonthlyStats()
    });

const addMonthlyStats = (
    stats: MonthlyStats,
    present: number,
    absent: number,
    leave: number
): void => {
    stats.present += present;
    stats.absent += absent;
    stats.leave += leave;

    stats.totalRecords +=
        present + absent + leave;
};

const finalizeMonthlyStats = (
    stats: MonthlyStats
): void => {
    stats.attendancePercentage =
        calculatePercentage(
            stats.present,
            stats.totalRecords
        );
};

const finalizeMonthlyGenderStats = (
    genderWise: GenderWise<MonthlyStats>
): void => {
    finalizeMonthlyStats(genderWise.boys);
    finalizeMonthlyStats(genderWise.girls);
    finalizeMonthlyStats(genderWise.other);
};

// ========================================
// 1. STAFF DAILY ATTENDANCE REPORT
// ========================================

export const getStaffDailyAttendanceReport =
    async (
        req: StaffRequest,
        res: Response
    ) => {
        try {
            // Verify staff profile

            if (!req.staffId) {
                return res.status(403).json({
                    success: false,
                    message: "Staff profile not verified."
                });
            }

            const staffId = req.staffId;

            // Validate class ID

            const classId =
                parsePositiveId(req.query.classId);

            if (classId === null) {
                return res.status(400).json({
                    success: false,
                    message: "A valid class ID is required."
                });
            }

            // Validate attendance date

            const attendanceDate =
                req.query.date === undefined
                    ? getToday()
                    : req.query.date;

            if (
                typeof attendanceDate !== "string" ||
                !isValidDate(attendanceDate)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid attendance date."
                });
            }

            // Verify class access

            const allowed = await hasClassAccess(
                staffId,
                classId
            );

            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You do not have access to this class."
                });
            }

            // Fetch class details

            const classDetails =
                await getAuthorizedClass(
                    staffId,
                    classId
                );

            if (!classDetails) {
                return res.status(403).json({
                    success: false,
                    message: "Class access is unavailable."
                });
            }

            // Fetch student attendance

            const [rows] =
                await pool.query<AttendanceRow[]>(
                    `SELECT
                        s.id AS studentId,
                        s.gender,
                        a.status

                     FROM students s

                     LEFT JOIN attendance a
                        ON a.student_id = s.id
                        AND a.attendance_date = ?
                        AND a.class_id = s.class_id

                     WHERE s.class_id = ?

                     AND EXISTS (
                        SELECT 1
                        FROM staff_classes sc
                        WHERE sc.class_id = s.class_id
                          AND sc.staff_id = ?
                     )`,
                    [
                        attendanceDate,
                        classId,
                        staffId
                    ]
                );

            // Initialize statistics

            const overall = createStats();

            const genderWise =
                createDailyGenderStats();

            // Process attendance records

            for (const row of rows) {
                addAttendance(
                    overall,
                    row.status
                );

                const group =
                    getGenderGroup(row.gender);

                addAttendance(
                    genderWise[group],
                    row.status
                );
            }

            // Calculate percentages

            finalizeStats(overall);

            finalizeStats(genderWise.boys);
            finalizeStats(genderWise.girls);
            finalizeStats(genderWise.other);

            // Attendance marking completion

            const markedStudents =
                overall.present +
                overall.absent +
                overall.leave;

            const attendanceCompletion = {
                markedStudents,

                unmarkedStudents:
                    overall.unmarked,

                markingPercentage:
                    calculatePercentage(
                        markedStudents,
                        overall.totalStudents
                    )
            };

            // Recheck class access

            if (
                !(await hasClassAccess(
                    staffId,
                    classId
                ))
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Class access is unavailable."
                });
            }

            // Send response

            return res.status(200).json({
                success: true,

                message:
                    "Staff daily attendance report retrieved successfully.",

                attendanceDate,
                classId,

                class: classDetails,

                overall,
                genderWise,
                attendanceCompletion
            });

        } catch (error) {
            console.error(
                "Staff daily attendance report error:",
                error
            );

            return res.status(500).json({
                success: false,
                message:
                    "Unable to retrieve daily attendance report."
            });
        }
    };

// ========================================
// 2. STAFF MONTHLY ATTENDANCE REPORT
// ========================================

export const getStaffMonthlyAttendanceReport =
    async (
        req: StaffRequest,
        res: Response
    ) => {
        try {
            // Verify staff profile

            if (!req.staffId) {
                return res.status(403).json({
                    success: false,
                    message: "Staff profile not verified."
                });
            }

            const staffId = req.staffId;

            // Validate class ID

            const classId =
                parsePositiveId(req.query.classId);

            if (classId === null) {
                return res.status(400).json({
                    success: false,
                    message: "A valid class ID is required."
                });
            }

            // Validate month and year

            const period = parseMonthYear(
                req.query.month,
                req.query.year
            );

            if (!period) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid month or year."
                });
            }

            const {
                month,
                year,
                today,
                startDate,
                nextMonthDate
            } = period;

            // Verify class access

            const allowed = await hasClassAccess(
                staffId,
                classId
            );

            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You do not have access to this class."
                });
            }

            // Fetch class details

            const classDetails =
                await getAuthorizedClass(
                    staffId,
                    classId
                );

            if (!classDetails) {
                return res.status(403).json({
                    success: false,
                    message: "Class access is unavailable."
                });
            }

            // Fetch current student enrollment

            const [enrollmentRows] =
                await pool.query<RowDataPacket[]>(
                    `SELECT

                        COUNT(*) AS totalStudents,

                        COALESCE(SUM(
                            CASE
                                WHEN LOWER(TRIM(s.gender))
                                    = 'male'
                                THEN 1 ELSE 0
                            END
                        ), 0) AS totalBoys,

                        COALESCE(SUM(
                            CASE
                                WHEN LOWER(TRIM(s.gender))
                                    = 'female'
                                THEN 1 ELSE 0
                            END
                        ), 0) AS totalGirls,

                        COALESCE(SUM(
                            CASE
                                WHEN LOWER(TRIM(
                                    COALESCE(s.gender, '')
                                )) NOT IN ('male', 'female')
                                THEN 1 ELSE 0
                            END
                        ), 0) AS totalOther

                     FROM students s

                     WHERE s.class_id = ?

                     AND EXISTS (
                        SELECT 1
                        FROM staff_classes sc
                        WHERE sc.class_id = s.class_id
                          AND sc.staff_id = ?
                     )`,
                    [classId, staffId]
                );

            const enrollment = enrollmentRows[0];

            const currentEnrollment = {
                totalStudents:
                    Number(enrollment.totalStudents),

                totalBoys:
                    Number(enrollment.totalBoys),

                totalGirls:
                    Number(enrollment.totalGirls),

                totalOther:
                    Number(enrollment.totalOther)
            };

            // Fetch monthly attendance records

            const [rows] =
                await pool.query<MonthlyAttendanceRow[]>(
                    `SELECT

                        DATE_FORMAT(
                            a.attendance_date,
                            '%Y-%m-%d'
                        ) AS attendanceDate,

                        LOWER(TRIM(
                            COALESCE(s.gender, '')
                        )) AS gender,

                        SUM(
                            CASE
                                WHEN a.status = 'present'
                                THEN 1 ELSE 0
                            END
                        ) AS present,

                        SUM(
                            CASE
                                WHEN a.status = 'absent'
                                THEN 1 ELSE 0
                            END
                        ) AS absent,

                        SUM(
                            CASE
                                WHEN a.status = 'leave'
                                THEN 1 ELSE 0
                            END
                        ) AS leave

                     FROM attendance a

                     INNER JOIN students s
                        ON s.id = a.student_id

                     WHERE a.class_id = ?

                       AND a.attendance_date >= ?

                       AND a.attendance_date < ?

                       AND a.attendance_date <= ?

                       AND a.status IN (
                            'present',
                            'absent',
                            'leave'
                       )

                       AND EXISTS (
                            SELECT 1
                            FROM staff_classes sc
                            WHERE sc.class_id = a.class_id
                              AND sc.staff_id = ?
                       )

                     GROUP BY
                        a.attendance_date,
                        LOWER(TRIM(
                            COALESCE(s.gender, '')
                        ))

                     ORDER BY a.attendance_date ASC`,
                    [
                        classId,
                        startDate,
                        nextMonthDate,
                        today,
                        staffId
                    ]
                );

            // Initialize monthly statistics

            const overall =
                createMonthlyStats();

            const genderWise =
                createMonthlyGenderStats();

            const dailyMap =
                new Map<string, DailyTrend>();

            // Process monthly attendance

            for (const row of rows) {
                const present = Number(row.present);
                const absent = Number(row.absent);
                const leave = Number(row.leave);

                const group =
                    getGenderGroup(row.gender);

                // Overall monthly statistics

                addMonthlyStats(
                    overall,
                    present,
                    absent,
                    leave
                );

                // Gender-wise monthly statistics

                addMonthlyStats(
                    genderWise[group],
                    present,
                    absent,
                    leave
                );

                // Initialize daily trend

                let daily =
                    dailyMap.get(row.attendanceDate);

                if (!daily) {
                    daily = {
                        date: row.attendanceDate,

                        overall:
                            createMonthlyStats(),

                        genderWise:
                            createMonthlyGenderStats()
                    };

                    dailyMap.set(
                        row.attendanceDate,
                        daily
                    );
                }

                // Daily overall statistics

                addMonthlyStats(
                    daily.overall,
                    present,
                    absent,
                    leave
                );

                // Daily gender-wise statistics

                addMonthlyStats(
                    daily.genderWise[group],
                    present,
                    absent,
                    leave
                );
            }

            // Calculate monthly percentages

            finalizeMonthlyStats(overall);

            finalizeMonthlyGenderStats(
                genderWise
            );

            // Convert Map into array

            const dailyTrends =
                Array.from(dailyMap.values())
                    .sort((a, b) =>
                        a.date.localeCompare(b.date)
                    );

            // Calculate daily percentages

            for (const daily of dailyTrends) {
                finalizeMonthlyStats(
                    daily.overall
                );

                finalizeMonthlyGenderStats(
                    daily.genderWise
                );
            }

            // Highest and lowest attendance days

            let highestAttendanceDay:
                DailyTrend | null = null;

            let lowestAttendanceDay:
                DailyTrend | null = null;

            for (const daily of dailyTrends) {
                if (
                    highestAttendanceDay === null ||
                    daily.overall.attendancePercentage >
                    highestAttendanceDay.overall.attendancePercentage
                ) {
                    highestAttendanceDay = daily;
                }

                if (
                    lowestAttendanceDay === null ||
                    daily.overall.attendancePercentage <
                    lowestAttendanceDay.overall.attendancePercentage
                ) {
                    lowestAttendanceDay = daily;
                }
            }

            // Recheck class access

            if (
                !(await hasClassAccess(
                    staffId,
                    classId
                ))
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Class access is unavailable."
                });
            }

            // Send response

            return res.status(200).json({
                success: true,

                message:
                    "Staff monthly attendance report retrieved successfully.",

                month,
                year,
                classId,

                class: classDetails,

                currentEnrollment,

                recordedAttendanceDays:
                    dailyTrends.length,

                overall,
                genderWise,

                highestAttendanceDay,
                lowestAttendanceDay,
                dailyTrends
            });

        } catch (error) {
            console.error(
                "Staff monthly attendance report error:",
                error
            );

            return res.status(500).json({
                success: false,
                message:
                    "Unable to retrieve monthly attendance report."
            });
        }
    };

// ========================================
// 3. STAFF STUDENT ATTENDANCE HISTORY
// ========================================

export const getStaffStudentAttendanceHistory =
    async (
        req: StaffRequest,
        res: Response
    ) => {
        try {
            // Verify staff profile

            if (!req.staffId) {
                return res.status(403).json({
                    success: false,
                    message: "Staff profile not verified."
                });
            }

            const staffId = req.staffId;

            // Validate student ID

            const studentId =
                parsePositiveId(req.params.studentId);

            if (studentId === null) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid student ID."
                });
            }

            // Validate class ID

            const classId =
                parsePositiveId(req.query.classId);

            if (classId === null) {
                return res.status(400).json({
                    success: false,
                    message: "A valid class ID is required."
                });
            }

            // Validate month and year

            const period = parseMonthYear(
                req.query.month,
                req.query.year
            );

            if (!period) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid month or year."
                });
            }

            const {
                month,
                year,
                today,
                startDate,
                nextMonthDate
            } = period;

            // Verify class access

            const allowed = await hasClassAccess(
                staffId,
                classId
            );

            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You do not have access to this class."
                });
            }

            // Verify student access

            const [students] =
                await pool.query<StudentHistoryRow[]>(
                    `SELECT

                        s.id,

                        s.admission_number
                            AS admissionNumber,

                        s.full_name AS fullName,

                        s.gender,

                        s.class_id AS classId,

                        c.class_name AS className,

                        c.section

                     FROM students s

                     INNER JOIN classes c
                        ON c.id = s.class_id

                     WHERE s.id = ?

                       AND s.class_id = ?

                       AND EXISTS (
                            SELECT 1
                            FROM staff_classes sc
                            WHERE sc.class_id = s.class_id
                              AND sc.staff_id = ?
                       )

                     LIMIT 1`,
                    [
                        studentId,
                        classId,
                        staffId
                    ]
                );

            if (students.length === 0) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Student not found in the assigned class."
                });
            }

            const student = students[0];

            // Fetch student attendance history

            const [attendance] =
                await pool.query<StudentAttendanceRecord[]>(
                    `SELECT

                        a.id,

                        DATE_FORMAT(
                            a.attendance_date,
                            '%Y-%m-%d'
                        ) AS attendanceDate,

                        a.status,

                        a.class_id AS classId,

                        c.class_name AS className,

                        c.section

                     FROM attendance a

                     INNER JOIN classes c
                        ON c.id = a.class_id

                     INNER JOIN students s
                        ON s.id = a.student_id

                     WHERE a.student_id = ?

                       AND a.class_id = ?

                       AND s.class_id = a.class_id

                       AND a.attendance_date >= ?

                       AND a.attendance_date < ?

                       AND a.attendance_date <= ?

                       AND a.status IN (
                            'present',
                            'absent',
                            'leave'
                       )

                       AND EXISTS (
                            SELECT 1
                            FROM staff_classes sc
                            WHERE sc.class_id = a.class_id
                              AND sc.staff_id = ?
                       )

                     ORDER BY a.attendance_date DESC`,
                    [
                        studentId,
                        classId,
                        startDate,
                        nextMonthDate,
                        today,
                        staffId
                    ]
                );

            // Calculate attendance statistics

            const overall =
                createMonthlyStats();

            for (const record of attendance) {
                addMonthlyStats(
                    overall,

                    record.status === "present"
                        ? 1 : 0,

                    record.status === "absent"
                        ? 1 : 0,

                    record.status === "leave"
                        ? 1 : 0
                );
            }

            finalizeMonthlyStats(overall);

            // Recheck student and class access

            const [accessRows] =
                await pool.query<RowDataPacket[]>(
                    `SELECT s.id

                     FROM students s

                     INNER JOIN staff_classes sc
                        ON sc.class_id = s.class_id

                     WHERE s.id = ?

                       AND s.class_id = ?

                       AND sc.staff_id = ?

                     LIMIT 1`,
                    [
                        studentId,
                        classId,
                        staffId
                    ]
                );

            if (accessRows.length === 0) {
                return res.status(403).json({
                    success: false,
                    message:
                        "Student access is unavailable."
                });
            }

            // Calculate recorded attendance days

            const recordedAttendanceDays =
                new Set(
                    attendance.map(
                        record => record.attendanceDate
                    )
                ).size;

            // Send response

            return res.status(200).json({
                success: true,

                message:
                    "Student attendance history retrieved successfully.",

                month,
                year,
                classId,

                student,

                recordedAttendanceDays,

                overall,

                attendance
            });

        } catch (error) {
            console.error(
                "Staff student attendance history error:",
                error
            );

            return res.status(500).json({
                success: false,
                message:
                    "Unable to retrieve student attendance history."
            });
        }
    };
