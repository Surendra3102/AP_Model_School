
import { Router } from "express";

import {
    authenticateToken,
    authorizeRole
} from "../middleware/authMiddleware.js";

import {
    resolveStaff
} from "../middleware/staffAccessMiddleware.js";

import {
    getAssignedClasses,
    getClassStudents,
    submitAttendance,
    getAttendance,
    updateAttendance
} from "../controllers/attendanceController.js";

const router = Router();

// Retrieve assigned classes
router.get(
    "/classes",
    authenticateToken,
    authorizeRole("staff"),
    resolveStaff,
    getAssignedClasses
);

// Retrieve class students
router.get(
    "/classes/:id/students",
    authenticateToken,
    authorizeRole("staff"),
    resolveStaff,
    getClassStudents
);

// Submit new attendance
router.post(
    "/attendance",
    authenticateToken,
    authorizeRole("staff"),
    resolveStaff,
    submitAttendance
);

// Retrieve existing attendance
router.get(
    "/attendance",
    authenticateToken,
    authorizeRole("staff"),
    resolveStaff,
    getAttendance
);

// Update existing attendance
router.put(
    "/attendance",
    authenticateToken,
    authorizeRole("staff"),
    resolveStaff,
    updateAttendance
);

export default router;
