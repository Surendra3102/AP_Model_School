
import { Router } from "express";

import {
    authenticateToken,
    authorizeRole
} from "../middleware/authMiddleware.js";

import {
    resolveStaff
} from "../middleware/staffAccessMiddleware.js";

import {
    getStaffDailyAttendanceReport,
    getStaffMonthlyAttendanceReport,
    getStaffStudentAttendanceHistory
} from "../controllers/staffAttendanceReportController.js";

const router = Router();

// ========================================
// AUTHENTICATION AND AUTHORIZATION
// ========================================

router.use(authenticateToken);

router.use(authorizeRole("staff"));

router.use(resolveStaff);

// ========================================
// DAILY ATTENDANCE REPORT
// ========================================

router.get(
    "/daily",
    getStaffDailyAttendanceReport
);

// ========================================
// MONTHLY ATTENDANCE REPORT
// ========================================

router.get(
    "/monthly",
    getStaffMonthlyAttendanceReport
);

// ========================================
// STUDENT ATTENDANCE HISTORY
// ========================================

router.get(
    "/student/:studentId",
    getStaffStudentAttendanceHistory
);

export default router;
