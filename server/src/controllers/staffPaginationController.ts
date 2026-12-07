import type { Response } from 'express';
import type { RowDataPacket } from 'mysql2';
import type { AuthRequest } from '../middleware/authMiddleware.js';
import pool from '../config/database.js';
import { parsePagination } from '../utils/pagination.js';

export async function getPaginatedStaff(req: AuthRequest, res: Response) {
  if (req.user?.role !== 'principal') return res.status(403).json({success:false,message:'Principal access required.'});
  const pagination = parsePagination(req.query);
  const {search = '', status = 'all', designation = 'all', sort = 'id'} = req.query;
  const orders = new Map<string,string>([
    ['id', 'CAST(SUBSTRING(s.employee_number,4) AS UNSIGNED) ASC, s.id ASC'],
    ['name','s.full_name ASC, s.id ASC'], ['date','u.created_at DESC, s.id DESC'],
    ['name_desc','s.full_name DESC, s.id DESC'], ['oldest','u.created_at ASC, s.id ASC']
  ]);
  if (!pagination || typeof search !== 'string' || search.length > 150 || typeof designation !== 'string' || designation.length > 100 || typeof status !== 'string' || !['all','Active','Inactive','Unknown'].includes(status) || typeof sort !== 'string' || !orders.has(sort)) return res.status(400).json({success:false,message:'Invalid pagination or filter parameters.'});
  const {page,limit,offset} = pagination;
  const from = ' FROM staff s INNER JOIN users u ON s.user_id=u.id';
  const conditions: string[] = [], params: (string|number)[] = [];
  if (search.trim()) {
    const pattern = '%' + search.trim().replace(/[!%_]/g, c => '!'+c) + '%';
    conditions.push('('+['s.employee_number','s.full_name','u.username','u.email','s.phone_number','s.designation'].map(col => `LOWER(${col}) LIKE LOWER(?) ESCAPE '!'`).join(' OR ')+')');
    params.push(...Array(6).fill(pattern));
  }
  if (status === 'Active' || status === 'Inactive') { conditions.push('u.is_active=?'); params.push(status === 'Active' ? 1 : 0); }
  if (status === 'Unknown') conditions.push('(u.is_active IS NULL OR u.is_active NOT IN (0,1))');
  if (designation !== 'all') { conditions.push('s.designation=?'); params.push(designation); }
  const where = conditions.length ? ' WHERE '+conditions.join(' AND ') : '';
  try {
    const [counts] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total'+from+where,params);
    const totalRecords = Number(counts[0].total);
    const [staff] = await pool.query<RowDataPacket[]>(`SELECT s.id,s.user_id AS userId,s.employee_number AS employeeNumber,s.full_name AS fullName,s.designation,u.username,u.email,u.email_verified_at AS emailVerifiedAt,u.is_active AS isActive,u.deactivated_at AS deactivatedAt,u.deactivated_by AS deactivatedBy,u.deactivation_reason AS deactivationReason,s.phone_number AS phoneNumber,s.qualification,s.specialization,s.university,s.graduation_year AS graduationYear,s.experience_years AS experienceYears,u.created_at AS createdAt ${from}${where} ORDER BY ${orders.get(sort)} LIMIT ? OFFSET ?`,[...params,limit,offset]);
    const [summaryRows] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total, COALESCE(SUM(u.is_active=1),0) AS active, COALESCE(SUM(u.is_active=0),0) AS inactive ${from}`);
    const [designationRows] = await pool.query<RowDataPacket[]>(`SELECT DISTINCT s.designation ${from} WHERE s.designation IS NOT NULL AND s.designation<>'' ORDER BY s.designation`);
    const total = Number(summaryRows[0].total), active = Number(summaryRows[0].active), inactive = Number(summaryRows[0].inactive);
    const totalPages = Math.ceil(totalRecords/limit);
    return res.json({success:true,staff,summary:{total,active,inactive,unknown:total-active-inactive},designations:designationRows.map(row=>row.designation),pagination:{currentPage:page,pageSize:limit,totalRecords,totalPages,hasNextPage:page<totalPages,hasPreviousPage:page>1}});
  } catch(error) { console.error('Staff pagination failed',error instanceof Error ? error.name : 'Unknown error'); return res.status(500).json({success:false,message:'Unable to retrieve staff accounts.'}); }
}
