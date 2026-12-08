import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import type { RowDataPacket } from 'mysql2';
import pool from '../config/database.js';
import type { AuthRequest } from '../middleware/authMiddleware.js';
import { validateStaffUpdate } from '../utils/staffValidator.js';

function parseId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
function handleError(error: unknown, res: Response) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  console.error('Staff operation failed:', code ?? 'Unknown error');
  if (code === 'ER_DUP_ENTRY') return res.status(409).json({success:false,message:'Email address already exists.'});
  if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') return res.status(503).json({success:false,message:'Account is temporarily busy. Please try again.'});
  return res.status(500).json({success:false,message:'Unable to complete staff operation.'});
}
const profileSelect = `SELECT s.id, s.user_id AS userId, s.employee_number AS employeeNumber,
 s.full_name AS fullName, s.designation, u.username, u.email, u.email_verified_at AS emailVerifiedAt,
 s.phone_number AS phoneNumber, s.qualification, s.specialization, s.university,
 s.graduation_year AS graduationYear, s.experience_years AS experienceYears, u.created_at AS createdAt,
 u.is_active AS isActive, u.deactivated_at AS deactivatedAt, u.deactivated_by AS deactivatedBy,
 u.deactivation_reason AS deactivationReason
 FROM staff s INNER JOIN users u ON s.user_id=u.id INNER JOIN roles r ON u.role_id=r.id
 WHERE s.id=? AND r.role_name='staff'`;

export async function updateStaff(req: AuthRequest, res: Response) {
  if (req.user?.role !== 'principal') return res.status(403).json({success:false,message:'Principal access is required.'});
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({success:false,message:'Invalid staff ID.'});
  const validation = validateStaffUpdate(req.body);
  if (!validation.isValid) return res.status(400).json({success:false,message:validation.errors.join(' '),errors:validation.errors});
  const d = validation.data;
  let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
  try {
    const hashedPassword = d.password === undefined ? undefined : await bcrypt.hash(d.password, 12);
    connection = await pool.getConnection();
    await connection.query('BEGIN PESSIMISTIC');
    const [rows] = await connection.query<RowDataPacket[]>(`${profileSelect} FOR UPDATE`,[id]);
    if (!rows.length) { await connection.rollback(); return res.status(404).json({success:false,message:'Staff account not found.'}); }
    const staff = rows[0];
    const [duplicates] = await connection.query<RowDataPacket[]>('SELECT id FROM users WHERE email=? AND id<>? LIMIT 1',[d.email,staff.userId]);
    if (duplicates.length) { await connection.rollback(); return res.status(409).json({success:false,message:'Email address already exists.'}); }
    if (staff.email !== d.email) await connection.execute('UPDATE users SET email=?, email_verified_at=NULL WHERE id=?',[d.email,staff.userId]);
    await connection.execute(`UPDATE staff SET full_name=?, designation=?, phone_number=?, qualification=?, specialization=?, university=?, graduation_year=?, experience_years=? WHERE id=?`,[d.fullName,d.designation,d.phoneNumber,d.qualification,d.specialization,d.university,d.graduationYear,d.experienceYears,id]);
    if (hashedPassword !== undefined) {
      await connection.execute(
        'UPDATE users SET password=?, token_version=token_version+1 WHERE id=?',
        [hashedPassword, staff.userId]
      );
      await connection.execute(
        'UPDATE password_reset_requests SET used_at=NOW(), reset_token_hash=NULL WHERE user_id=? AND used_at IS NULL',
        [staff.userId]
      );
    }
    const [updated] = await connection.query<RowDataPacket[]>(profileSelect,[id]);
    await connection.commit();
    return res.status(200).json({success:true,message:hashedPassword === undefined ? 'Staff information updated successfully.' : 'Staff information and password updated successfully.',staff:updated[0]});
  } catch (error) {
    if (connection) await connection.rollback().catch(()=>{});
    return handleError(error,res);
  } finally { connection?.release(); }
}

export async function deactivateStaff(req: AuthRequest, res: Response) {
  if (req.user?.role !== 'principal') return res.status(403).json({success:false,message:'Principal access is required.'});
  const principalId = req.user.id;
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({success:false,message:'Invalid staff ID.'});
  const reason = req.body?.reason;
  if (typeof reason !== 'string' || reason.trim().length < 5 || reason.trim().length > 500) return res.status(400).json({success:false,message:'Enter a deactivation reason between 5 and 500 characters.'});
  let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
  try {
    connection = await pool.getConnection();
    await connection.query('BEGIN PESSIMISTIC');
    const [rows] = await connection.query<RowDataPacket[]>(`${profileSelect} FOR UPDATE`,[id]);
    if (!rows.length) { await connection.rollback(); return res.status(404).json({success:false,message:'Staff account not found.'}); }
    const staff = rows[0];
    if (staff.isActive !== 1) { await connection.rollback(); return res.status(409).json({success:false,message:'This staff account is already deactivated.'}); }
    await connection.execute(`UPDATE users SET is_active=0, deactivated_at=CURRENT_TIMESTAMP, deactivated_by=?, deactivation_reason=?, token_version=token_version+1 WHERE id=?`,[principalId,reason.trim(),staff.userId]);
    await connection.commit();
    return res.status(200).json({success:true,message:'Staff account deactivated successfully.',staff:{id:staff.id,employeeNumber:staff.employeeNumber,fullName:staff.fullName,isActive:false}});
  } catch (error) {
    if (connection) await connection.rollback().catch(()=>{});
    return handleError(error,res);
  } finally { connection?.release(); }
}


export async function restoreStaff(
  req: AuthRequest,
  res: Response
) {
  // Verify Principal authorization
  if (req.user?.role !== "principal") {
    return res.status(403).json({
      success: false,
      message: "Principal access is required.",
    });
  }

  // Validate staff ID
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({
      success: false,
      message: "Invalid staff ID.",
    });
  }

  let connection:
    Awaited<ReturnType<typeof pool.getConnection>>
    | undefined;

  try {
    connection = await pool.getConnection();

    // Start pessimistic transaction
    await connection.query("BEGIN PESSIMISTIC");

    // Retrieve and lock staff account
    const [rows] =
      await connection.query<RowDataPacket[]>(
        `${profileSelect} FOR UPDATE`,
        [id]
      );

    // Check whether staff exists
    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Staff account not found.",
      });
    }

    const staff = rows[0];

    // Prevent duplicate restoration
    if (staff.isActive !== 0) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "This staff account is already active.",
      });
    }

    // Restore staff account
    await connection.execute(
      `
      UPDATE users
      SET
        is_active = 1,
        deactivated_at = NULL,
        deactivated_by = NULL,
        deactivation_reason = NULL,
        token_version = token_version + 1
      WHERE id = ?
        AND is_active = 0
      `,
      [staff.userId]
    );

    // Retrieve updated staff information
    const [updatedRows] =
      await connection.query<RowDataPacket[]>(
        profileSelect,
        [id]
      );

    // Save transaction
    await connection.commit();

    return res.status(200).json({
      success: true,
      message: "Staff account restored successfully.",
      staff: updatedRows[0],
    });

  } catch (error) {

    if (connection) {
      await connection.rollback().catch(() => {});
    }

    return handleError(error, res);

  } finally {
    connection?.release();
  }
}
