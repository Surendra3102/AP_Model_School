
import type { Request, Response } from "express";

import type {
  RowDataPacket,
  ResultSetHeader
} from "mysql2";

import pool from "../config/database.js";

import { createHash, randomUUID } from "node:crypto";
import { schoolDate, studentFields, studentGroups, validateStudent, type StudentValues } from "../utils/studentForm.js";
import { csvType, excelType, maxImportRows, readStudentImport, StudentImportError } from "../utils/studentImport.js";

// COMMON STUDENT SELECT QUERY

const studentSelectQuery = `
  SELECT
    s.id,
    s.admission_number AS admissionNumber,
    s.full_name AS fullName,
    s.gender,
    DATE_FORMAT(s.date_of_birth, '%Y-%m-%d') AS dateOfBirth,
    s.class_id AS classId,
    c.class_name AS className,
    c.section,
    s.father_name AS fatherName,
    s.mother_name AS motherName,
    s.parent_phone AS parentPhone,
    s.alternate_phone AS alternatePhone,
    s.address,
    s.district,
    s.pin_code AS pinCode,
    s.created_at AS createdAt
  FROM students s
  LEFT JOIN classes c ON s.class_id = c.id
`;


type StudentConnection = Awaited<ReturnType<typeof pool.getConnection>>;

const studentColumns = [
  "full_name", "gender", "date_of_birth", "class_id", "father_name",
  "mother_name", "parent_phone", "alternate_phone", "address", "district", "pin_code"
];

function studentParameters(student: StudentValues) {
  return [
    student.fullName, student.gender, student.dateOfBirth, Number(student.classId),
    student.fatherName, student.motherName, student.parentPhone, student.alternatePhone,
    student.address, student.district, student.pinCode
  ];
}

async function insertStudents(connection: StudentConnection, students: StudentValues[]) {
  const admissionNumbers = students.map(() => "TEMP-" + randomUUID());
  const placeholders = students.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
  const [insert] = await connection.execute<ResultSetHeader>(
    "INSERT INTO students (admission_number, " + studentColumns.join(", ") + ") VALUES " + placeholders,
    students.flatMap((student, index) => [admissionNumbers[index], ...studentParameters(student)])
  );
  // Match the rows by temporary admission number. Generated IDs can have gaps.
  const [update] = await connection.execute<ResultSetHeader>(
    "UPDATE students SET admission_number = CONCAT('ADM', LPAD(id, GREATEST(6, LENGTH(id)), '0')) " +
      "WHERE admission_number IN (" + admissionNumbers.map(() => "?").join(", ") + ")",
    admissionNumbers
  );
  if (insert.affectedRows !== students.length || update.affectedRows !== students.length) {
    throw new Error("Student insert did not affect the expected number of rows.");
  }
  return insert.insertId;
}

async function findClasses(connection: StudentConnection, students: StudentValues[]) {
  const ids = [...new Set(students.map(student => Number(student.classId)))];
  const [rows] = await connection.query<RowDataPacket[]>("SELECT id FROM classes WHERE id IN (?)", [ids]);
  return new Set(rows.map(row => Number(row.id)));
}

export async function createStudent(req: Request, res: Response) {
  const validated = validateStudent(req.body);
  if (!validated.values) return res.status(400).json({ success: false, message: validated.error });
  const values = validated.values;

  let connection: StudentConnection | undefined;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const classes = await findClasses(connection, [values]);
    if (!classes.has(Number(values.classId))) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Selected class does not exist." });
    }
    const id = await insertStudents(connection, [values]);
    const [students] = await connection.query<RowDataPacket[]>(studentSelectQuery + " WHERE s.id = ?", [id]);
    await connection.commit();
    return res.status(201).json({ success: true, message: "Student registered successfully.", student: students[0] });
  } catch (error) {
    await connection?.rollback().catch(() => {});
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "Admission number conflict. Please contact the administrator." });
    }
    console.error("Student registration failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(500).json({ success: false, message: "Unable to register student." });
  } finally {
    connection?.release();
  }
}

export function getStudentForm(_req: Request, res: Response) {
  const fields = studentFields.map(field => field.type === "date" ? { ...field, max: schoolDate() } : field);
  res.json({ fields, groups: studentGroups, maxImportRows });
}

export async function importStudents(req: Request, res: Response) {
  const type = req.is(csvType) ? csvType : req.is(excelType) ? excelType : null;
  if (!type || !Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ success: false, message: "Choose a CSV or XLSX file." });
  }

  let rows: Awaited<ReturnType<typeof readStudentImport>>;
  try {
    rows = await readStudentImport(req.body, type);
  } catch (error) {
    const message = error instanceof StudentImportError ? error.message : "Could not read the spreadsheet. Check its format and try again.";
    return res.status(400).json({ success: false, message });
  }

  const errors: { row: number; message: string }[] = [];
  const students: { row: number; values: StudentValues }[] = [];
  for (const row of rows) {
    const validated = validateStudent(row.values);
    const error = row.error ?? validated.error;
    if (error || !validated.values) {
      errors.push({ row: row.number, message: error ?? "Invalid student record." });
    } else {
      students.push({ row: row.number, values: validated.values });
    }
  }
  const respondWithErrors = () => res.status(422).json({
    success: false, message: "Correct the highlighted rows and upload the file again. No students were imported.",
    errors: errors.sort((a, b) => a.row - b.row),
  });
  if (errors.length) return respondWithErrors();

  const values = students.map(student => student.values);
  const fileHash = createHash("sha256").update(type).update(req.body).digest();
  let connection: StudentConnection | undefined;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    await connection.execute(
      "INSERT INTO student_imports (file_hash, student_count) VALUES (?, ?)",
      [fileHash, values.length]
    );
    const classes = await findClasses(connection, values);
    for (const student of students) {
      if (!classes.has(Number(student.values.classId))) {
        errors.push({ row: student.row, message: "Selected class ID does not exist." });
      }
    }
    if (errors.length) {
      await connection.rollback();
      return respondWithErrors();
    }
    await insertStudents(connection, values);
    await connection.commit();
    return res.status(201).json({
      success: true, imported: values.length, message: "Imported " + values.length + " student records.",
    });
  } catch (error) {
    await connection?.rollback().catch(() => {});
    if (connection && error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      try {
        const [imports] = await connection.execute<RowDataPacket[]>(
          "SELECT student_count FROM student_imports WHERE file_hash = ?", [fileHash]
        );
        if (imports[0]) {
          return res.json({
            success: true, imported: 0, alreadyImported: true,
            message: "This file already imported " + imports[0].student_count + " student records.",
          });
        }
        return res.status(409).json({ success: false, message: "Admission number conflict. No students were imported." });
      } catch (lookupError) {
        console.error("Student import lookup failed", lookupError instanceof Error ? lookupError.name : "Unknown error");
      }
    }
    console.error("Student import failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(500).json({ success: false, message: "Unable to import students." });
  } finally {
    connection?.release();
  }
}

// GET ALL STUDENTS


export const getStudents = async (
  req: Request,
  res: Response
) => {

  try {

    // 1. Read query parameters

    const {
      search = "",
      classId,
      gender,
      page = "1",
      limit = "10",
      sort = "newest"
    } = req.query;


    // 2. Validate query parameters

    if (
      typeof search !== "string" ||
      typeof page !== "string" ||
      typeof limit !== "string" ||
      typeof sort !== "string" ||
      (classId !== undefined && typeof classId !== "string") ||
      (gender !== undefined && typeof gender !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters."
      });
    }


    // 3. Convert pagination values

    const currentPage = Number(page);
    const pageSize = Number(limit);

    if (
      !Number.isSafeInteger(currentPage) ||
      currentPage < 1 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid page or limit. Maximum limit is 100."
      });
    }

    const offset = (currentPage - 1) * pageSize;

    if (!Number.isSafeInteger(offset)) {
      return res.status(400).json({
        success: false,
        message: "Page number is too large."
      });
    }


    // 4. Prepare dynamic SQL conditions

    const conditions: string[] = [];

    const values: (string | number)[] = [];


    // 5. Search by student name or admission number

    if (search.trim()) {

      const keyword = search.trim();

      if (keyword.length > 150) {
        return res.status(400).json({
          success: false,
          message: "Search keyword is too long."
        });
      }

      conditions.push(`
        (
          s.full_name LIKE ?
          OR s.admission_number LIKE ?
        )
      `);

      values.push(
        `%${keyword}%`,
        `%${keyword}%`
      );
    }


    // 6. Filter by class

    if (classId !== undefined && classId !== "") {

      const selectedClass = Number(classId);

      if (
        !Number.isSafeInteger(selectedClass) ||
        selectedClass <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid class ID."
        });
      }

      conditions.push("s.class_id = ?");

      values.push(selectedClass);
    }


    // 7. Filter by gender

    if (gender) {

      const allowedGenders = [
        "Male",
        "Female",
        "Other"
      ];

      if (!allowedGenders.includes(gender)) {
        return res.status(400).json({
          success: false,
          message: "Invalid gender filter."
        });
      }

      conditions.push("s.gender = ?");

      values.push(gender);
    }


    // 8. Construct WHERE clause

    const whereClause =
      conditions.length > 0
        ? `WHERE ${conditions.join(" AND ")}`
        : "";


    // 9. Define allowed sorting options

    const sortOptions: Record<string, string> = {
      newest: "s.id DESC",
      oldest: "s.id ASC",
      name_asc: "s.full_name ASC, s.id ASC",
      name_desc: "s.full_name DESC, s.id DESC",
      admission_asc: "s.admission_number ASC, s.id ASC",
      admission_desc: "s.admission_number DESC, s.id DESC"
    };

    if (!Object.hasOwnProperty.call(sortOptions, sort)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sorting option."
      });
    }

    const orderBy = sortOptions[sort];


    // 10. Count matching students

    const [countRows] =
      await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS total
         FROM students s
         ${whereClause}`,
        values
      );

    const totalStudents = Number(countRows[0].total);

    const totalPages = Math.ceil(
      totalStudents / pageSize
    );


    // 11. Retrieve paginated student records

    let students: RowDataPacket[] = [];
    if (offset < totalStudents) {
      // Page through the student index before loading profiles and class details.
      const pageQuery = studentSelectQuery.replace(
        "FROM students s",
        `FROM (
          SELECT s.id FROM students s
          ${whereClause}
          ORDER BY ${orderBy}
          LIMIT ? OFFSET ?
        ) page_ids
        JOIN students s ON s.id = page_ids.id`
      );
      [students] = await pool.query<RowDataPacket[]>(
        `${pageQuery} ORDER BY ${orderBy}`,
        [...values, pageSize, offset]
      );
    }


    // 12. Send response

    return res.status(200).json({

      success: true,

      totalStudents,

      students,

      pagination: {
        currentPage,
        pageSize,
        totalPages,
        totalRecords: totalStudents,
        hasNextPage: currentPage < totalPages,
        hasPreviousPage: currentPage > 1
      }

    });

  } catch (error) {

    console.error("Get students error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve students."
    });

  }

};



// GET SINGLE STUDENT

export const getStudentById = async (
  req: Request,
  res: Response
) => {

  try {

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID."
      });
    }


    const [rows] = await pool.query<RowDataPacket[]>(
      `${studentSelectQuery}
       WHERE s.id = ?`,
      [id]
    );


    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found."
      });
    }


    return res.status(200).json({
      success: true,
      student: rows[0]
    });

  } catch (error) {

    console.error("Get student error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve student."
    });
  }
};


// UPDATE STUDENT


export const updateStudent = async (
    req: Request,
    res: Response
) => {

    try {

        const studentId = Number(req.params.id);

        if (
            !Number.isSafeInteger(studentId) ||
            studentId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        const validated = validateStudent(req.body);
        if (!validated.values) {
            return res.status(400).json({ success: false, message: validated.error });
        }
        const values = validated.values;

        // ==================================
        // CHECK STUDENT EXISTS
        // ==================================

        const [students] =
            await pool.query<RowDataPacket[]>(`
                SELECT id
                FROM students
                WHERE id = ?
            `, [studentId]);

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        // ==================================
        // CHECK CLASS EXISTS
        // ==================================

        const [classes] =
            await pool.query<RowDataPacket[]>(`
                SELECT id
                FROM classes
                WHERE id = ?
            `, [Number(values.classId)]);

        if (classes.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Selected class does not exist."
            });
        }

        // ==================================
        // UPDATE STUDENT
        // ==================================

        const [result] =
            await pool.execute<ResultSetHeader>(`

                UPDATE students

                SET
                    full_name = ?,
                    gender = ?,
                    date_of_birth = ?,
                    class_id = ?,
                    father_name = ?,
                    mother_name = ?,
                    parent_phone = ?,
                    alternate_phone = ?,
                    address = ?,
                    district = ?,
                    pin_code = ?

                WHERE id = ?

            `, [...studentParameters(values), studentId]);

        if (result.affectedRows === 0) {

            const [existing] =
                await pool.query<RowDataPacket[]>(
                    "SELECT id FROM students WHERE id = ?",
                    [studentId]
                );

            if (existing.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Student not found."
                });
            }
        }

        // ==================================
        // RETRIEVE UPDATED STUDENT
        // ==================================

        const [updatedStudents] = await pool.query<RowDataPacket[]>(
            studentSelectQuery + " WHERE s.id = ?", [studentId]
        );

        return res.status(200).json({
            success: true,
            message: "Student updated successfully.",
            student: updatedStudents[0]
        });

    } catch (error) {

        console.error(
            "Student update error:",
            error instanceof Error ? error.name : "Unknown error"
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update student."
        });
    }
};




// DELETE STUDENT

export const deleteStudent = async (
  req: Request,
  res: Response
) => {

  try {

    const id = Number(req.params.id);


    // Validate student ID

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID."
      });
    }


    // Check whether student exists

    const [existingStudent] =
      await pool.query<RowDataPacket[]>(
        "SELECT id FROM students WHERE id = ?",
        [id]
      );

    if (existingStudent.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found."
      });
    }


    // Identify declared foreign-key dependencies

    const [references] =
      await pool.query<RowDataPacket[]>(
        `SELECT
           TABLE_SCHEMA AS tableSchema,
           TABLE_NAME AS tableName,
           COLUMN_NAME AS columnName,
           REFERENCED_COLUMN_NAME AS referencedColumn,
           CONSTRAINT_NAME AS constraintName
         FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
         WHERE REFERENCED_TABLE_SCHEMA = DATABASE()
           AND REFERENCED_TABLE_NAME = 'students'`
      );


    // Safely quote database identifiers

    const quoteIdentifier = (value: string) =>
      "`" + value.replace(/`/g, "``") + "`";


    // Check related records

    for (const reference of references) {

      // Block deletion if an unexpected relationship exists

      if (reference.referencedColumn !== "id") {
        return res.status(409).json({
          success: false,
          message: "Student relationship requires manual review."
        });
      }

      const table =
        quoteIdentifier(reference.tableSchema) + "." +
        quoteIdentifier(reference.tableName);

      const column =
        quoteIdentifier(reference.columnName);

      const [relatedRows] =
        await pool.query<RowDataPacket[]>(
          `SELECT 1 FROM ${table}
           WHERE ${column} = ?
           LIMIT 1`,
          [id]
        );

      if (relatedRows.length > 0) {
        return res.status(409).json({
          success: false,
          message:
            `Cannot delete student because related records exist in ${reference.tableName}.`
        });
      }
    }


    // Delete student

    const [result] =
      await pool.query<ResultSetHeader>(
        "DELETE FROM students WHERE id = ?",
        [id]
      );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found."
      });
    }


    return res.status(200).json({
      success: true,
      message: "Student deleted successfully."
    });

  } catch (error) {

    console.error("Delete student error:", error);

    const dbError = error as { code?: string };

    if (dbError.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        success: false,
        message: "Student has related records and cannot be deleted."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to delete student."
    });
  }
};
