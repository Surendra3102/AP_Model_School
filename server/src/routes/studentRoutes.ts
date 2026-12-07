
import { raw, Router, type Request, type Response, type NextFunction } from "express";
import { csvType, excelType } from "../utils/studentImport.js";

import {
  createStudent,
  getStudentForm,
  importStudents,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent
} from "../controllers/studentController.js";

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

router.post("/", createStudent);

const parseImport = raw({ type: [csvType, excelType], limit: "1mb", inflate: false });
router.post("/import", (req: Request, res: Response, next: NextFunction) => {
  parseImport(req, res, error => {
    if (!error) return next();
    const tooLarge = error.status === 413;
    return res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge ? "The file exceeds the 1 MB upload limit." : "Unable to read the upload.",
    });
  });
}, importStudents);


// READ

router.get("/", getStudents);

router.get("/form", getStudentForm);
router.get("/:id", getStudentById);


// UPDATE

router.put("/:id", updateStudent);


// DELETE

router.delete("/:id", deleteStudent);


export default router;
