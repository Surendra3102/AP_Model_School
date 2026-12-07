import { Router } from "express";

import {
    assignClass,
    getAssignments,
    removeAssignment
} from "../controllers/staffClassController.js";

import {
    authenticateToken,
    authorizeRole
} from "../middleware/authMiddleware.js";

const router = Router();

// Protect all assignment routes
router.use(
    authenticateToken,
    authorizeRole("principal")
);

// Assign class
router.post("/", assignClass);

// Get assignments
router.get("/", getAssignments);

// Remove assignment
router.delete("/:id", removeAssignment);

export default router;