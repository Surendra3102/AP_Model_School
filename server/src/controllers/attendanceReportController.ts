
import type { Request, Response } from "express";
import type { RowDataPacket } from "mysql2";

import pool from "../config/database.js";

// Validate attendance report date

const isValidReportDate = (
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

// Attendance statistics interface

interface AttendanceStats {
    totalStudents: number;
    present: number;
    absent: number;
    leave: number;
    unmarked: number;
    attendancePercentage: number;
}

// Create empty statistics

const createEmptyStats = (): AttendanceStats => ({
    totalStudents: 0,
    present: 0,
    absent: 0,
    leave: 0,
    unmarked: 0,
    attendancePercentage: 0
});

// Calculate attendance percentage

const calculatePercentage = (
    present: number,
    total: number
): number => {

    return total > 0
        ? Number(((present / total) * 100).toFixed(2))
        : 0;
};

// 1. Get daily attendance summary

export const getDailyAttendanceSummary = async (
    req: Request,
    res: Response
) => {

    try {

        const attendanceDate = req.query.date;
        const classId = req.query.classId;

        // Validate date

        if (!isValidReportDate(attendanceDate)) {
            return res.status(400).json({
                success: false,
                message: "Valid attendance date is required."
            });
        }

        const values: (string | number)[] = [
            attendanceDate
        ];

        let whereClause = "";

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

            const [classes] =
                await pool.query<RowDataPacket[]>(
                    `SELECT id
                     FROM classes
                     WHERE id = ?`,
                    [id]
                );

            if (classes.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Class not found."
                });
            }

            whereClause = "WHERE s.class_id = ?";
            values.push(id);
        }

        // Retrieve gender-wise attendance statistics

        const [records] =
            await pool.query<RowDataPacket[]>(
                `SELECT

                    CASE
                        WHEN LOWER(TRIM(s.gender)) = 'male'
                            THEN 'boys'

                        WHEN LOWER(TRIM(s.gender)) = 'female'
                            THEN 'girls'

                        ELSE 'other'
                    END AS genderGroup,

                    COUNT(s.id) AS totalStudents,

                    SUM(
                        CASE WHEN a.status = 'present'
                        THEN 1 ELSE 0 END
                    ) AS present,

                    SUM(
                        CASE WHEN a.status = 'absent'
                        THEN 1 ELSE 0 END
                    ) AS absent,

                    SUM(
                        CASE WHEN a.status = 'leave'
                        THEN 1 ELSE 0 END
                    ) AS \`leave\`,

                    SUM(
                        CASE WHEN a.id IS NULL
                        THEN 1 ELSE 0 END
                    ) AS unmarked

                 FROM students s

                 LEFT JOIN attendance a
                    ON s.id = a.student_id
                    AND a.attendance_date = ?
                    AND a.class_id = s.class_id

                 ${whereClause}

                 GROUP BY genderGroup`,

                values
            );

        // Initialize gender statistics

        const genderWise = {
            boys: createEmptyStats(),
            girls: createEmptyStats(),
            other: createEmptyStats()
        };

        const overall = createEmptyStats();

        // Process database records

        for (const record of records) {

            const group = record.genderGroup as
                keyof typeof genderWise;

            const stats: AttendanceStats = {

                totalStudents:
                    Number(record.totalStudents),

                present:
                    Number(record.present),

                absent:
                    Number(record.absent),

                leave:
                    Number(record.leave),

                unmarked:
                    Number(record.unmarked),

                attendancePercentage: 0
            };

            stats.attendancePercentage =
                calculatePercentage(
                    stats.present,
                    stats.totalStudents
                );

            genderWise[group] = stats;

            // Calculate overall statistics

            overall.totalStudents += stats.totalStudents;
            overall.present += stats.present;
            overall.absent += stats.absent;
            overall.leave += stats.leave;
            overall.unmarked += stats.unmarked;
        }

        overall.attendancePercentage =
            calculatePercentage(
                overall.present,
                overall.totalStudents
            );

        const markedStudents =
            overall.present +
            overall.absent +
            overall.leave;

        const markingPercentage =
            calculatePercentage(
                markedStudents,
                overall.totalStudents
            );

        return res.status(200).json({

            success: true,

            attendanceDate,

            classId:
                classId === undefined
                    ? null
                    : Number(classId),

            overall,

            genderWise,

            attendanceCompletion: {
                markedStudents,
                unmarkedStudents: overall.unmarked,
                markingPercentage
            }
        });

    } catch (error) {

        console.error(
            "Daily attendance summary error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve attendance summary."
        });
    }
};



// 2. Get class-wise attendance reports

export const getClassWiseAttendance = async (
    req: Request,
    res: Response
) => {

    try {

        const attendanceDate = req.query.date;

        // Validate attendance date

        if (!isValidReportDate(attendanceDate)) {

            return res.status(400).json({
                success: false,
                message: "Valid attendance date is required."
            });
        }

        // Retrieve class-wise and gender-wise statistics

        const [records] =
            await pool.query<RowDataPacket[]>(
                `SELECT

                    c.id AS classId,
                    c.class_name AS className,
                    c.section,

                    CASE
                        WHEN LOWER(TRIM(s.gender)) = 'male'
                            THEN 'boys'

                        WHEN LOWER(TRIM(s.gender)) = 'female'
                            THEN 'girls'

                        ELSE 'other'
                    END AS genderGroup,

                    COUNT(s.id) AS totalStudents,

                    SUM(
                        CASE WHEN a.status = 'present'
                        THEN 1 ELSE 0 END
                    ) AS present,

                    SUM(
                        CASE WHEN a.status = 'absent'
                        THEN 1 ELSE 0 END
                    ) AS absent,

                    SUM(
                        CASE WHEN a.status = 'leave'
                        THEN 1 ELSE 0 END
                    ) AS \`leave\`,

                    SUM(
                        CASE
                            WHEN s.id IS NOT NULL
                            AND a.id IS NULL
                            THEN 1 ELSE 0
                        END
                    ) AS unmarked

                 FROM classes c

                 LEFT JOIN students s
                    ON s.class_id = c.id

                 LEFT JOIN attendance a
                    ON a.student_id = s.id
                    AND a.class_id = c.id
                    AND a.attendance_date = ?

                 GROUP BY
                    c.id,
                    c.class_name,
                    c.section,
                    genderGroup

                 ORDER BY c.id ASC`,

                [attendanceDate]
            );

        // Define class report structure

        interface ClassReport {
            classId: number;
            className: string;
            section: string;

            overall: AttendanceStats;

            genderWise: {
                boys: AttendanceStats;
                girls: AttendanceStats;
                other: AttendanceStats;
            };

            attendanceCompletion: {
                markedStudents: number;
                unmarkedStudents: number;
                markingPercentage: number;
            };
        }

        // Group database records by class

        const classMap =
            new Map<number, ClassReport>();

        for (const record of records) {

            const classId = Number(record.classId);

            // Initialize class if it does not exist

            if (!classMap.has(classId)) {

                classMap.set(classId, {

                    classId,

                    className: record.className,

                    section: record.section,

                    overall: createEmptyStats(),

                    genderWise: {
                        boys: createEmptyStats(),
                        girls: createEmptyStats(),
                        other: createEmptyStats()
                    },

                    attendanceCompletion: {
                        markedStudents: 0,
                        unmarkedStudents: 0,
                        markingPercentage: 0
                    }
                });
            }

            const classReport = classMap.get(classId)!;

            const genderGroup = record.genderGroup as
                keyof ClassReport["genderWise"];

            // Convert database values to numbers

            const stats: AttendanceStats = {

                totalStudents:
                    Number(record.totalStudents),

                present:
                    Number(record.present),

                absent:
                    Number(record.absent),

                leave:
                    Number(record.leave),

                unmarked:
                    Number(record.unmarked),

                attendancePercentage: 0
            };

            // Calculate gender-wise percentage

            stats.attendancePercentage =
                calculatePercentage(
                    stats.present,
                    stats.totalStudents
                );

            classReport.genderWise[genderGroup] = stats;

            // Add gender statistics to class totals

            classReport.overall.totalStudents +=
                stats.totalStudents;

            classReport.overall.present +=
                stats.present;

            classReport.overall.absent +=
                stats.absent;

            classReport.overall.leave +=
                stats.leave;

            classReport.overall.unmarked +=
                stats.unmarked;
        }

        // Convert Map into an array

        const classReports =
            Array.from(classMap.values());

        // Calculate percentages for every class

        for (const report of classReports) {

            const overall = report.overall;

            overall.attendancePercentage =
                calculatePercentage(
                    overall.present,
                    overall.totalStudents
                );

            const markedStudents =
                overall.present +
                overall.absent +
                overall.leave;

            report.attendanceCompletion = {

                markedStudents,

                unmarkedStudents:
                    overall.unmarked,

                markingPercentage:
                    calculatePercentage(
                        markedStudents,
                        overall.totalStudents
                    )
            };
        }

        // Return class-wise reports

        return res.status(200).json({

            success: true,

            attendanceDate,

            totalClasses: classReports.length,

            classes: classReports
        });

    } catch (error) {

        console.error(
            "Class-wise attendance report error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve class-wise attendance reports."
        });
    }
};


// ========================================
// MONTHLY ATTENDANCE REPORTS
// ========================================

interface MonthlyStats {
    totalRecords: number;
    present: number;
    absent: number;
    leave: number;
    attendancePercentage: number;
}

interface MonthlyGenderStats {
    boys: MonthlyStats;
    girls: MonthlyStats;
    other: MonthlyStats;
}

interface DailyTrend {
    date: string;
    overall: MonthlyStats;
    genderWise: MonthlyGenderStats;
}

// Initialize monthly statistics

const createMonthlyStats = (): MonthlyStats => ({
    totalRecords: 0,
    present: 0,
    absent: 0,
    leave: 0,
    attendancePercentage: 0
});

// Initialize gender statistics

const createMonthlyGenderStats =
    (): MonthlyGenderStats => ({

        boys: createMonthlyStats(),
        girls: createMonthlyStats(),
        other: createMonthlyStats()
    });

// Add statistics together

const addMonthlyStats = (
    target: MonthlyStats,
    source: MonthlyStats
) => {

    target.totalRecords += source.totalRecords;
    target.present += source.present;
    target.absent += source.absent;
    target.leave += source.leave;

    target.attendancePercentage =
        calculatePercentage(
            target.present,
            target.totalRecords
        );
};

// Monthly attendance controller

export const getMonthlyAttendance = async (
    req: Request,
    res: Response
) => {

    try {

        const month = Number(req.query.month);
        const year = Number(req.query.year);

        const classId = req.query.classId;

        // Get current Indian date

        const today = new Date(
            Date.now() + 330 * 60 * 1000
        ).toISOString().slice(0, 10);

        const currentYear = Number(today.slice(0, 4));
        const currentMonth = Number(today.slice(5, 7));

        // Validate month

        if (
            typeof req.query.month !== "string" ||
            !Number.isInteger(month) ||
            month < 1 ||
            month > 12
        ) {

            return res.status(400).json({
                success: false,
                message: "Month must be between 1 and 12."
            });
        }

        // Validate year

        if (
            typeof req.query.year !== "string" ||
            !Number.isInteger(year) ||
            year < 2000 ||
            year > currentYear
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid year."
            });
        }

        // Prevent future months

        if (
            year === currentYear &&
            month > currentMonth
        ) {

            return res.status(400).json({
                success: false,
                message: "Future months are not allowed."
            });
        }

        // Validate optional class filter

        let selectedClassId: number | null = null;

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

            const [classes] =
                await pool.query<RowDataPacket[]>(
                    `SELECT id
                     FROM classes
                     WHERE id = ?`,
                    [id]
                );

            if (classes.length === 0) {

                return res.status(404).json({
                    success: false,
                    message: "Class not found."
                });
            }

            selectedClassId = id;
        }

        // Generate month start and end dates

        const startDate =
            `${year}-${String(month).padStart(2, "0")}-01`;

        const nextMonthDate = new Date(
            Date.UTC(year, month, 1)
        ).toISOString().slice(0, 10);

        const values: (string | number)[] = [
            startDate,
            nextMonthDate,
            today
        ];

        let classCondition = "";

        if (selectedClassId !== null) {

            classCondition = "AND a.class_id = ?";

            values.push(selectedClassId);
        }

        // Retrieve monthly attendance records

        const [records] =
            await pool.query<RowDataPacket[]>(
                `SELECT

                    DATE_FORMAT(
                        a.attendance_date,
                        '%Y-%m-%d'
                    ) AS date,

                    CASE
                        WHEN LOWER(TRIM(s.gender)) = 'male'
                            THEN 'boys'

                        WHEN LOWER(TRIM(s.gender)) = 'female'
                            THEN 'girls'

                        ELSE 'other'
                    END AS genderGroup,

                    COUNT(a.id) AS totalRecords,

                    SUM(
                        CASE WHEN a.status = 'present'
                        THEN 1 ELSE 0 END
                    ) AS present,

                    SUM(
                        CASE WHEN a.status = 'absent'
                        THEN 1 ELSE 0 END
                    ) AS absent,

                    SUM(
                        CASE WHEN a.status = 'leave'
                        THEN 1 ELSE 0 END
                    ) AS \`leave\`

                 FROM attendance a

                 INNER JOIN students s
                    ON a.student_id = s.id

                 WHERE a.attendance_date >= ?
                 AND a.attendance_date < ?
                 AND a.attendance_date <= ?

                 ${classCondition}

                 GROUP BY
                    a.attendance_date,
                    genderGroup

                 ORDER BY a.attendance_date ASC`,

                values
            );

        // Initialize monthly statistics

        const overall = createMonthlyStats();

        const genderWise =
            createMonthlyGenderStats();

        const dailyMap =
            new Map<string, DailyTrend>();

        // Process attendance records

        for (const record of records) {

            const date = String(record.date);

            const genderGroup =
                record.genderGroup as
                keyof MonthlyGenderStats;

            const stats: MonthlyStats = {

                totalRecords:
                    Number(record.totalRecords),

                present:
                    Number(record.present),

                absent:
                    Number(record.absent),

                leave:
                    Number(record.leave),

                attendancePercentage: 0
            };

            stats.attendancePercentage =
                calculatePercentage(
                    stats.present,
                    stats.totalRecords
                );

            // Initialize daily trend

            if (!dailyMap.has(date)) {

                dailyMap.set(date, {

                    date,

                    overall: createMonthlyStats(),

                    genderWise:
                        createMonthlyGenderStats()
                });
            }

            const daily = dailyMap.get(date)!;

            // Add daily statistics

            addMonthlyStats(
                daily.overall,
                stats
            );

            addMonthlyStats(
                daily.genderWise[genderGroup],
                stats
            );

            // Add monthly statistics

            addMonthlyStats(
                overall,
                stats
            );

            addMonthlyStats(
                genderWise[genderGroup],
                stats
            );
        }

        // Convert daily Map into array

        const dailyTrends =
            Array.from(dailyMap.values());

        // Highest and lowest attendance days

        let highestAttendanceDay: DailyTrend | null =
            null;

        let lowestAttendanceDay: DailyTrend | null =
            null;

        for (const day of dailyTrends) {

            if (
                highestAttendanceDay === null ||
                day.overall.attendancePercentage >
                highestAttendanceDay.overall.attendancePercentage
            ) {

                highestAttendanceDay = day;
            }

            if (
                lowestAttendanceDay === null ||
                day.overall.attendancePercentage <
                lowestAttendanceDay.overall.attendancePercentage
            ) {

                lowestAttendanceDay = day;
            }
        }

        // Retrieve current student enrollment

        const enrollmentValues: number[] = [];

        let enrollmentCondition = "";

        if (selectedClassId !== null) {

            enrollmentCondition =
                "WHERE class_id = ?";

            enrollmentValues.push(selectedClassId);
        }

        const [enrollment] =
            await pool.query<RowDataPacket[]>(
                `SELECT

                    COUNT(id) AS totalStudents,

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
                    ), 0) AS totalGirls

                 FROM students

                 ${enrollmentCondition}`,

                enrollmentValues
            );

        const totalStudents =
            Number(enrollment[0].totalStudents);

        const totalBoys =
            Number(enrollment[0].totalBoys);

        const totalGirls =
            Number(enrollment[0].totalGirls);

        // Return monthly attendance report

        return res.status(200).json({

            success: true,

            month,

            year,

            classId: selectedClassId,

            currentEnrollment: {

                totalStudents,

                totalBoys,

                totalGirls,

                totalOther:
                    totalStudents -
                    totalBoys -
                    totalGirls
            },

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
            "Monthly attendance report error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve monthly attendance reports."
        });
    }
};

// ========================================
// INDIVIDUAL STUDENT ATTENDANCE HISTORY
// ========================================

export const getStudentAttendanceHistory = async (
    req: Request,
    res: Response
) => {

    try {

        const studentId = Number(req.params.studentId);
        const month = Number(req.query.month);
        const year = Number(req.query.year);

        // 1. Get current Indian date

        const today = new Date(
            Date.now() + 330 * 60 * 1000
        ).toISOString().slice(0, 10);

        const currentYear = Number(today.slice(0, 4));
        const currentMonth = Number(today.slice(5, 7));

        // 2. Validate student ID

        if (
            !Number.isSafeInteger(studentId) ||
            studentId <= 0
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        // 3. Validate month

        if (
            typeof req.query.month !== "string" ||
            !Number.isInteger(month) ||
            month < 1 ||
            month > 12
        ) {

            return res.status(400).json({
                success: false,
                message: "Month must be between 1 and 12."
            });
        }

        // 4. Validate year

        if (
            typeof req.query.year !== "string" ||
            !Number.isInteger(year) ||
            year < 2000 ||
            year > currentYear
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid year."
            });
        }

        // Prevent future months

        if (
            year === currentYear &&
            month > currentMonth
        ) {

            return res.status(400).json({
                success: false,
                message: "Future months are not allowed."
            });
        }

        // 5. Retrieve student information

        const [students] =
            await pool.query<RowDataPacket[]>(
                `SELECT

                    s.id,
                    s.admission_number AS admissionNumber,
                    s.full_name AS fullName,
                    s.gender,
                    s.class_id AS classId,
                    c.class_name AS className,
                    c.section

                 FROM students s

                 LEFT JOIN classes c
                    ON s.class_id = c.id

                 WHERE s.id = ?`,

                [studentId]
            );

        // Check student existence

        if (students.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        const student = students[0];

        // 6. Generate monthly date range

        const startDate =
            `${year}-${String(month).padStart(2, "0")}-01`;

        const nextMonthDate = new Date(
            Date.UTC(year, month, 1)
        ).toISOString().slice(0, 10);

        // 7. Retrieve attendance history

        const [records] =
            await pool.query<RowDataPacket[]>(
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

                 LEFT JOIN classes c
                    ON a.class_id = c.id

                 WHERE a.student_id = ?

                 AND a.attendance_date >= ?

                 AND a.attendance_date < ?

                 AND a.attendance_date <= ?

                 ORDER BY a.attendance_date DESC`,

                [
                    studentId,
                    startDate,
                    nextMonthDate,
                    today
                ]
            );

        // 8. Initialize statistics

        const overall = createMonthlyStats();

        overall.totalRecords = records.length;

        // 9. Calculate attendance statistics

        for (const record of records) {

            switch (record.status) {

                case "present":
                    overall.present++;
                    break;

                case "absent":
                    overall.absent++;
                    break;

                case "leave":
                    overall.leave++;
                    break;
            }
        }

        // 10. Calculate attendance percentage

        overall.attendancePercentage =
            calculatePercentage(
                overall.present,
                overall.totalRecords
            );

        // 11. Return response

        return res.status(200).json({

            success: true,

            month,

            year,

            student,

            recordedAttendanceDays: records.length,

            overall,

            attendance: records
        });

    } catch (error) {

        console.error(
            "Student attendance history error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to retrieve student attendance history."
        });
    }
};