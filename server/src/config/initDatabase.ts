import pool from "./database.js";
import { type RowDataPacket } from "mysql2";

async function initDatabase() {
  const connection = await pool.getConnection();

  try {
    // ==========================================
    // 1. ROLES TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        role_name VARCHAR(50) NOT NULL UNIQUE
      )
    `);

    // ==========================================
    // 2. USERS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL UNIQUE,
        email VARCHAR(255) UNIQUE DEFAULT NULL,
        password VARCHAR(255) NOT NULL,
        role_id INT NOT NULL,
        token_version INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        deactivated_at DATETIME DEFAULT NULL,
        deactivated_by INT DEFAULT NULL,
        deactivation_reason VARCHAR(500) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (role_id) REFERENCES roles(id)
      )
    `);

    // ==========================================
    // 3. MIGRATE EXISTING USERS TABLE
    // ==========================================

    const [emailColumns] =
      await connection.query<RowDataPacket[]>(`
        SHOW COLUMNS FROM users LIKE 'email'
      `);

    if (emailColumns.length === 0) {
      await connection.query(`
        ALTER TABLE users
        ADD COLUMN email VARCHAR(255)
        UNIQUE DEFAULT NULL
      `);

      console.log("Email column added to users table.");
    }

    const [tokenVersionColumns] =
      await connection.query<RowDataPacket[]>(`
        SHOW COLUMNS FROM users LIKE 'token_version'
      `);

    if (tokenVersionColumns.length === 0) {
      await connection.query(`
        ALTER TABLE users
        ADD COLUMN token_version INT NOT NULL DEFAULT 0
      `);

      console.log("Token version column added to users table.");
    }

    // ==========================================
// STAFF ACCOUNT STATUS MIGRATION
// ==========================================

const accountStatusColumns = [

  {
    name: "is_active",
    definition:
      "TINYINT(1) NOT NULL DEFAULT 1",
  },

  {
    name: "deactivated_at",
    definition:
      "DATETIME DEFAULT NULL",
  },

  {
    name: "deactivated_by",
    definition:
      "INT DEFAULT NULL",
  },

  {
    name: "deactivation_reason",
    definition:
      "VARCHAR(500) DEFAULT NULL",
  },

];

for (const column of accountStatusColumns) {

  const [existingColumns] =
    await connection.query<RowDataPacket[]>(

      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?",

      [column.name]

    );

  if (existingColumns.length === 0) {

    await connection.query(`

      ALTER TABLE users

      ADD COLUMN ${column.name}
      ${column.definition}

    `);

    console.log(
      `${column.name} column added successfully.`
    );

  }

}

console.log(
  "Account status migration completed."
);

    // ==========================================
    // 4. PASSWORD RESET REQUESTS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS password_reset_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,

        user_id INT NOT NULL,

        otp_hash VARCHAR(255) NOT NULL,

        otp_expires_at DATETIME NOT NULL,

        attempts INT NOT NULL DEFAULT 0,

        reset_token_hash VARCHAR(255) DEFAULT NULL,

        reset_token_expires_at DATETIME DEFAULT NULL,

        used_at DATETIME DEFAULT NULL,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id)
          REFERENCES users(id)
          ON DELETE CASCADE,

        INDEX idx_reset_user (user_id, created_at)
      )
    `);

    // ==========================================
    // 5. CLASSES TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        class_name VARCHAR(50) NOT NULL,
        section VARCHAR(20) NOT NULL,
        UNIQUE KEY unique_class_section (
          class_name,
          section
        )
      )
    `);

    // ==========================================
    // 6. STUDENTS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS students (
        id INT AUTO_INCREMENT PRIMARY KEY,
        admission_number VARCHAR(50) NOT NULL UNIQUE,
        full_name VARCHAR(150) NOT NULL,
        gender VARCHAR(20),
        date_of_birth DATE,
        class_id INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (class_id) REFERENCES classes(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS student_imports (
        file_hash BINARY(32) PRIMARY KEY,
        student_count INT NOT NULL,
        imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const studentProfileColumns = [
      ["father_name", "VARCHAR(150)"],
      ["mother_name", "VARCHAR(150)"],
      ["parent_phone", "VARCHAR(20)"],
      ["alternate_phone", "VARCHAR(20)"],
      ["address", "TEXT"],
      ["district", "VARCHAR(100)"],
      ["pin_code", "VARCHAR(6)"],
    ];
    const [profileColumns] = await connection.query<RowDataPacket[]>("SHOW COLUMNS FROM students");
    const existingColumns = new Set(profileColumns.map(column => column.Field));
    for (const [name, definition] of studentProfileColumns) {
      if (!existingColumns.has(name)) {
        try {
          await connection.query("ALTER TABLE students ADD COLUMN " + name + " " + definition);
        } catch (error) {
          if (!(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_FIELDNAME")) throw error;
        }
      }
    }

    const studentIndexes = [
      ["idx_students_class_gender_id", "class_id, gender, id"],
      ["idx_students_gender_id", "gender, id"],
      ["idx_students_name_id", "full_name, id"],
    ];
    const [indexRows] = await connection.query<RowDataPacket[]>("SHOW INDEX FROM students");
    const existingIndexes = new Set(indexRows.map(index => index.Key_name));
    for (const [name, columns] of studentIndexes) {
      if (!existingIndexes.has(name)) {
        try {
          await connection.query("ALTER TABLE students ADD INDEX " + name + " (" + columns + ")");
        } catch (error) {
          if (!(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_KEYNAME")) throw error;
        }
      }
    }

    // ==========================================
    // 7. STAFF TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS staff (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_number VARCHAR(50) NOT NULL UNIQUE,
        full_name VARCHAR(150) NOT NULL,
        designation VARCHAR(100),
        user_id INT UNIQUE,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // ==========================================
// STAFF ID SEQUENCE TABLE
// ==========================================

await connection.query(`
  CREATE TABLE IF NOT EXISTS id_sequences (
    sequence_name VARCHAR(50) PRIMARY KEY,
    last_number INT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ON UPDATE CURRENT_TIMESTAMP
  )
`);

// Initialize staff sequence from existing records

await connection.query(`
  INSERT INTO id_sequences (
    sequence_name,
    last_number
  )
  SELECT
    'staff',
    COALESCE(
      MAX(
        CAST(
          SUBSTRING(employee_number, 4)
          AS UNSIGNED
        )
      ),
      0
    )
  FROM staff
  WHERE employee_number REGEXP '^EMP[0-9]+$'
  ON DUPLICATE KEY UPDATE
    last_number = GREATEST(
      last_number,
      VALUES(last_number)
    )
`);

console.log("Staff ID sequence initialized successfully.");

    // ==========================================
    // 8. SUBJECTS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS subjects (
        id INT AUTO_INCREMENT PRIMARY KEY,
        subject_name VARCHAR(100) NOT NULL UNIQUE
      )
    `);

    // ==========================================
    // 9. STUDENT ATTENDANCE TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        attendance_date DATE NOT NULL,
        status ENUM('present', 'absent', 'leave') NOT NULL,
        FOREIGN KEY (student_id) REFERENCES students(id),
        UNIQUE KEY unique_student_date (
          student_id,
          attendance_date
        )
      )
    `);

    // ==========================================
    // 10. EXAMINATIONS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS examinations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        exam_name VARCHAR(100) NOT NULL,
        exam_date DATE
      )
    `);

    // ==========================================
    // 11. MARKS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS marks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        subject_id INT NOT NULL,
        examination_id INT NOT NULL,
        marks_obtained DECIMAL(6,2) NOT NULL,
        maximum_marks DECIMAL(6,2) NOT NULL,

        FOREIGN KEY (student_id)
          REFERENCES students(id),

        FOREIGN KEY (subject_id)
          REFERENCES subjects(id),

        FOREIGN KEY (examination_id)
          REFERENCES examinations(id),

        UNIQUE KEY unique_student_subject_exam (
          student_id,
          subject_id,
          examination_id
        )
      )
    `);

    // ==========================================
    // 12. FEES TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS fees (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        total_amount DECIMAL(10,2) NOT NULL,
        paid_amount DECIMAL(10,2) DEFAULT 0,
        FOREIGN KEY (student_id) REFERENCES students(id)
      )
    `);

    // ==========================================
    // 13. ANNOUNCEMENTS TABLE
    // ==========================================

    await connection.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);


    await connection.query(`
      CREATE TABLE IF NOT EXISTS staff_updates (
        id INT AUTO_INCREMENT PRIMARY KEY,
        author_id INT NOT NULL,
        recipient_id INT DEFAULT NULL,
        category VARCHAR(16) NOT NULL,
        title VARCHAR(200) NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX staff_updates_recipient (recipient_id, id),
        FOREIGN KEY (author_id) REFERENCES users(id),
        FOREIGN KEY (recipient_id) REFERENCES users(id)
      )
    `);

    // ==========================================
    // 14. INSERT DEFAULT ROLES
    // ==========================================

    await connection.query(`
      INSERT IGNORE INTO roles (role_name)
      VALUES ('principal'), ('staff')
    `);

    console.log(
      "School database tables initialized successfully!"
    );

  } catch (error) {
    console.error(
      "Database initialization failed:",
      error
    );

    throw error;

  } finally {
    connection.release();
  }
}

export default initDatabase;