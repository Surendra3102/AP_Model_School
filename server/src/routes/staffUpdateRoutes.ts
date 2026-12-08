import { Router, type Response } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import pool from "../config/database.js";
import { authenticateToken, authorizeRole, type AuthRequest } from "../middleware/authMiddleware.js";

const router = Router();
const categories = new Set(["exam", "subject", "personal", "general"]);
const activeStaff = `
  FROM staff s
  JOIN users u ON u.id = s.user_id
  JOIN roles r ON r.id = u.role_id
  WHERE r.role_name = 'staff' AND u.is_active = 1
`;

function updateError(res: Response, error: unknown) {
  console.error("Staff updates failed:", error instanceof Error ? error.name : "Unknown error");
  return res.status(500).json({ success: false, message: "Unable to complete the staff updates request." });
}

router.get("/principal/staff-updates", authenticateToken, authorizeRole("principal"), async (_req, res) => {
  try {
    const [[recipients], [updates]] = await Promise.all([
      pool.query<RowDataPacket[]>(`
        SELECT u.id, s.full_name AS fullName, s.employee_number AS employeeNumber
        ${activeStaff} ORDER BY s.full_name, s.employee_number
      `),
      pool.query<RowDataPacket[]>(`
        SELECT a.id, a.category, a.title, a.message, a.created_at AS createdAt,
          a.recipient_id AS recipientId, s.full_name AS recipientName,
          s.employee_number AS employeeNumber
        FROM staff_updates a
        LEFT JOIN staff s ON s.user_id = a.recipient_id
        ORDER BY a.id DESC LIMIT 50
      `)
    ]);
    return res.set("Cache-Control", "no-store").json({ success: true, recipients, updates });
  } catch (error) {
    return updateError(res, error);
  }
});

router.post("/principal/staff-updates", authenticateToken, authorizeRole("principal"), async (req: AuthRequest, res) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Authentication required." });
  const { category, title, message, recipientId } = req.body ?? {};
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  const cleanMessage = typeof message === "string" ? message.trim() : "";
  if (typeof category !== "string" || !categories.has(category) ||
      !cleanTitle || cleanTitle.length > 200 || !cleanMessage || cleanMessage.length > 4000 ||
      (recipientId !== null && (!Number.isSafeInteger(recipientId) || recipientId <= 0)) ||
      (category === "personal" && recipientId === null)) {
    return res.status(400).json({ success: false, message: "Choose a valid category and recipient, and enter a title and message. Personal messages require one staff member." });
  }

  try {
    const [result] = recipientId === null
      ? await pool.execute<ResultSetHeader>(
          "INSERT INTO staff_updates (author_id, category, title, message) VALUES (?, ?, ?, ?)",
          [req.user.id, category, cleanTitle, cleanMessage]
        )
      : await pool.execute<ResultSetHeader>(
          `INSERT INTO staff_updates (author_id, category, title, message, recipient_id)
           SELECT ?, ?, ?, ?, u.id ${activeStaff} AND u.id = ?`,
          [req.user.id, category, cleanTitle, cleanMessage, recipientId]
        );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "This staff member is no longer available. Choose an active staff member." });
    }
    return res.status(201).json({ success: true, message: "Update posted." });
  } catch (error) {
    return updateError(res, error);
  }
});

router.get("/staff/updates", authenticateToken, authorizeRole("staff"), async (req: AuthRequest, res) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const [updates] = await pool.execute<RowDataPacket[]>(`
      SELECT id, category, title, message, created_at AS createdAt,
        recipient_id IS NOT NULL AS isDirect
      FROM staff_updates
      WHERE recipient_id IS NULL OR recipient_id = ?
      ORDER BY id DESC LIMIT 50
    `, [req.user.id]);
    return res.set("Cache-Control", "no-store").json({ success: true, updates });
  } catch (error) {
    return updateError(res, error);
  }
});

export default router;
