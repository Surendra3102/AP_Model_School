
import { Router, Request, Response } from "express";
import pool from "../config/database.js";

const router = Router();

router.get("/health", async (req: Request, res: Response) => {
  try {
    const [rows] = await pool.query(
      "SELECT VERSION() AS databaseVersion"
    );

    res.json({
      success: true,
      message: "Backend and database connected successfully",
      database: rows
    });

  } catch (error) {
    console.error("Database connection error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed"
    });
  }
});

export default router;
