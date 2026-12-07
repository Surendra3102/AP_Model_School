
import type { Request, Response } from "express";

import type {
  RowDataPacket,
  ResultSetHeader
} from "mysql2";

import pool from "../config/database.js";


// CREATE CLASS

export const createClass = async (
  req: Request,
  res: Response
) => {
  try {
    const { className, section } = req.body;

    if (
      typeof className !== "string" ||
      typeof section !== "string" ||
      !className.trim() ||
      !section.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Class name and section are required."
      });
    }

    const name = className.trim();
    const sectionName = section.trim().toUpperCase();

    if (name.length > 50 || sectionName.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Class name or section is too long."
      });
    }

    // Check duplicate class

    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM classes
       WHERE class_name = ? AND section = ?`,
      [name, sectionName]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Class and section already exist."
      });
    }

    // Insert new class

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO classes (class_name, section)
       VALUES (?, ?)`,
      [name, sectionName]
    );

    return res.status(201).json({
      success: true,
      message: "Class created successfully.",
      class: {
        id: result.insertId,
        className: name,
        section: sectionName
      }
    });

  } catch (error) {
    console.error("Create class error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create class."
    });
  }
};


// GET ALL CLASSES

export const getClasses = async (
  req: Request,
  res: Response
) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
        id,
        class_name AS className,
        section
       FROM classes
       ORDER BY id ASC`
    );

    return res.status(200).json({
      success: true,
      totalClasses: rows.length,
      classes: rows
    });

  } catch (error) {
    console.error("Get classes error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve classes."
    });
  }
};


// GET SINGLE CLASS

export const getClassById = async (
  req: Request,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid class ID."
      });
    }

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
        id,
        class_name AS className,
        section
       FROM classes
       WHERE id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Class not found."
      });
    }

    return res.status(200).json({
      success: true,
      class: rows[0]
    });

  } catch (error) {
    console.error("Get class error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve class."
    });
  }
};


// UPDATE CLASS

export const updateClass = async (
  req: Request,
  res: Response
) => {
  try {
    const id = Number(req.params.id);
    const { className, section } = req.body;

    // Validate ID

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid class ID."
      });
    }

    // Validate input

    if (
      typeof className !== "string" ||
      typeof section !== "string" ||
      !className.trim() ||
      !section.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Class name and section are required."
      });
    }

    const name = className.trim();
    const sectionName = section.trim().toUpperCase();

    if (name.length > 50 || sectionName.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Class name or section is too long."
      });
    }

    // Check whether class exists

    const [existingClass] =
      await pool.query<RowDataPacket[]>(
        "SELECT id FROM classes WHERE id = ?",
        [id]
      );

    if (existingClass.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Class not found."
      });
    }

    // Check duplicate class and section

    const [duplicate] =
      await pool.query<RowDataPacket[]>(
        `SELECT id FROM classes
         WHERE class_name = ?
         AND section = ?
         AND id != ?`,
        [name, sectionName, id]
      );

    if (duplicate.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Class and section already exist."
      });
    }

    // Update class

    await pool.query<ResultSetHeader>(
      `UPDATE classes
       SET class_name = ?, section = ?
       WHERE id = ?`,
      [name, sectionName, id]
    );

    return res.status(200).json({
      success: true,
      message: "Class updated successfully.",
      class: {
        id,
        className: name,
        section: sectionName
      }
    });

  } catch (error) {
    console.error("Update class error:", error);

    if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Class and section already exist."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update class."
    });
  }
};



// DELETE CLASS

export const deleteClass = async (
  req: Request,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    // Validate ID

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid class ID."
      });
    }

    // Check whether class exists

    const [existingClass] =
      await pool.query<RowDataPacket[]>(
        "SELECT id FROM classes WHERE id = ?",
        [id]
      );

    if (existingClass.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Class not found."
      });
    }

    // Check assigned students

    const [students] =
      await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS totalStudents
         FROM students
         WHERE class_id = ?`,
        [id]
      );

    if (Number(students[0].totalStudents) > 0) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete class because students are assigned to it."
      });
    }

    // Delete class

    const [result] =
      await pool.query<ResultSetHeader>(
        "DELETE FROM classes WHERE id = ?",
        [id]
      );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Class not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Class deleted successfully."
    });

  } catch (error) {
    console.error("Delete class error:", error);

    if (
      (error as { code?: string }).code ===
      "ER_ROW_IS_REFERENCED_2"
    ) {
      return res.status(409).json({
        success: false,
        message: "Class is referenced by other records."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to delete class."
    });
  }
};
