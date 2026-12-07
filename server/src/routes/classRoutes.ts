
import { Router } from "express";

import {
  createClass,
  getClasses,
  getClassById,
  updateClass,
  deleteClass
} from "../controllers/classController.js";

import {
  authenticateToken,
  authorizeRole
} from "../middleware/authMiddleware.js";

const router = Router();

// Authentication and authorization

router.use(
  authenticateToken,
  authorizeRole("principal")
);

// CREATE

router.post("/", createClass);

// READ

router.get("/", getClasses);

router.get("/:id", getClassById);

// UPDATE

router.put("/:id", updateClass);

// DELETE

router.delete("/:id", deleteClass);

export default router;
