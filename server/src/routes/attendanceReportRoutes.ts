import { Router } from "express";

import {
    authenticateToken,
    authorizeRole
} from "../middleware/authMiddleware.js";

import {
    getDailyAttendanceSummary,
    getClassWiseAttendance,
    getMonthlyAttendance,
    getStudentAttendanceHistory
} from "../controllers/attendanceReportController.js";

const router = Router();

// Principal-only access

router.use(
    authenticateToken,
    authorizeRole("principal")
);

// Daily attendance

router.get(
    "/daily",
    getDailyAttendanceSummary
);

// Class-wise attendance

router.get(
    "/class-wise",
    getClassWiseAttendance
);

// Monthly attendance

router.get(
    "/monthly",
    getMonthlyAttendance
);

// Individual student attendance history

router.get(
    "/student/:studentId",
    getStudentAttendanceHistory
);

export default router;