import type {
  PoolConnection,
} from "mysql2/promise";

import type {
  RowDataPacket,
  ResultSetHeader,
} from "mysql2";

// ==========================================
// SEQUENCE DATABASE INTERFACE
// ==========================================

interface SequenceRow extends RowDataPacket {
  last_number: number;
}

// ==========================================
// FORMAT EMPLOYEE ID
// ==========================================

export function formatEmployeeId(
  number: number
): string {

  if (
    !Number.isSafeInteger(number) ||
    number <= 0 ||
    number > 4294967295
  ) {
    throw new Error("Invalid employee sequence number.");
  }

  return `EMP${String(number).padStart(3, "0")}`;
}

// ==========================================
// GENERATE NEXT EMPLOYEE ID
// ==========================================

export async function generateEmployeeId(
  connection: PoolConnection
): Promise<string> {

  // Increment the sequence atomically

  const [result] =
    await connection.execute<ResultSetHeader>(
      `
      UPDATE id_sequences
      SET last_number = last_number + 1
      WHERE sequence_name = ?
      `,
      ["staff"]
    );

  // Ensure the sequence exists

  if (result.affectedRows !== 1) {
    throw new Error(
      "Staff ID sequence is not initialized."
    );
  }

  // Retrieve the updated sequence

  const [rows] =
    await connection.execute<SequenceRow[]>(
      `
      SELECT last_number
      FROM id_sequences
      WHERE sequence_name = ?
      FOR UPDATE
      `,
      ["staff"]
    );

  if (rows.length !== 1) {
    throw new Error(
      "Unable to retrieve staff ID sequence."
    );
  }

  const nextNumber = rows[0].last_number;

  return formatEmployeeId(nextNumber);
}