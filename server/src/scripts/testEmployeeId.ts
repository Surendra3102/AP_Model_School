import assert from "node:assert/strict";

import pool from "../config/database.js";

import {
  formatEmployeeId,
  generateEmployeeId,
} from "../utils/generateEmployeeId.js";

import type { RowDataPacket } from "mysql2";

async function testEmployeeId() {

  try {

    // FORMAT TESTS

    assert.equal(
      formatEmployeeId(1),
      "EMP001"
    );

    assert.equal(
      formatEmployeeId(6),
      "EMP006"
    );

    assert.equal(
      formatEmployeeId(10),
      "EMP010"
    );

    assert.equal(
      formatEmployeeId(100),
      "EMP100"
    );

    assert.equal(
      formatEmployeeId(1000),
      "EMP1000"
    );

    console.log("PASS: Employee ID formatting");

    // INVALID NUMBER TESTS

    assert.throws(() => formatEmployeeId(-1));
    assert.throws(() => formatEmployeeId(0));
    assert.throws(() => formatEmployeeId(1.5));

    console.log("PASS: Invalid sequence numbers rejected");

    // DATABASE TRANSACTION TEST

    const connection = await pool.getConnection();

    try {

      await connection.query("BEGIN PESSIMISTIC");

      const [rows] =
        await connection.query<RowDataPacket[]>(`
          SELECT last_number
          FROM id_sequences
          WHERE sequence_name = 'staff'
          FOR UPDATE
        `);

      assert.equal(rows.length, 1);

      const previousNumber =
        Number(rows[0].last_number);

      const firstId =
        await generateEmployeeId(connection);

      const secondId =
        await generateEmployeeId(connection);

      assert.equal(
        firstId,
        formatEmployeeId(previousNumber + 1)
      );

      assert.equal(
        secondId,
        formatEmployeeId(previousNumber + 2)
      );

      assert.notEqual(firstId, secondId);

      console.log(
        "PASS: First generated ID:",
        firstId
      );

      console.log(
        "PASS: Second generated ID:",
        secondId
      );

      console.log(
        "PASS: Sequential employee ID generation"
      );

      // Undo test sequence increments

      await connection.rollback();

      const [afterRows] =
        await connection.query<RowDataPacket[]>(`
          SELECT last_number
          FROM id_sequences
          WHERE sequence_name = 'staff'
        `);

      assert.equal(
        Number(afterRows[0].last_number),
        previousNumber
      );

      console.log(
        "PASS: Transaction rollback"
      );

    } catch (error) {

      await connection.rollback().catch(() => {});

      throw error;

    } finally {

      connection.release();

    }

    console.log(
      "\nAll employee ID tests passed!"
    );

  } catch (error) {

    console.error("Employee ID test failed:", error);

    process.exitCode = 1;

  } finally {

    await pool.end();

  }

}

void testEmployeeId();