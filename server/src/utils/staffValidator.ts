import { validatePassword } from './passwordValidator.js';

export interface StaffUpdateData {
  fullName: string; designation: string; email: string;
  phoneNumber: string; qualification: string;
  password?: string;
  specialization: string | null; university: string | null;
  graduationYear: number | null; experienceYears: number | null;
}
export function validateStaffUpdate(input: unknown):
  { isValid: true; data: StaffUpdateData } | { isValid: false; errors: string[] } {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { isValid: false, errors: ['Invalid staff information.'] };
  const body = input as Record<string, unknown>;
  const errors: string[] = [];
  const allowed = ['fullName','designation','email','phoneNumber','qualification','specialization','university','graduationYear','experienceYears','password'];
  const invalid = Object.keys(body).filter(k => !allowed.includes(k));
  if (invalid.length) errors.push(`Fields cannot be updated: ${invalid.join(', ')}`);
  function required(key: string, max: number): string {
    const v = body[key];
    if (typeof v !== 'string' || !v.trim() || v.trim().length > max) { errors.push(`Enter a valid ${key}.`); return ''; }
    return v.trim();
  }
  function optional(key: string, max: number): string | null {
    const v = body[key];
    if (v == null) return null;
    if (typeof v !== 'string' || v.trim().length > max) { errors.push(`Enter a valid ${key}.`); return null; }
    return v.trim() || null;
  }
  function integer(key: string, min: number, max: number): number | null {
    const v = body[key];
    if (v == null || (typeof v === 'string' && !v.trim())) return null;
    const n = typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim())) ? Number(v) : NaN;
    if (!Number.isInteger(n) || n < min || n > max) { errors.push(`${key} must be between ${min} and ${max}.`); return null; }
    return n;
  }
  const data: StaffUpdateData = {
    fullName: required('fullName',150), designation: required('designation',100),
    email: required('email',255).toLowerCase(), phoneNumber: required('phoneNumber',20),
    qualification: required('qualification',100), specialization: optional('specialization',100),
    university: optional('university',200), graduationYear: integer('graduationYear',1950,new Date().getFullYear()),
    experienceYears: integer('experienceYears',0,60)
  };
  if (body.password !== undefined) {
    const validation = validatePassword(body.password);
    if (validation.isValid && typeof body.password === 'string') data.password = body.password;
    else errors.push(...validation.errors);
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push('Enter a valid email address.');
  if (data.phoneNumber && !/^[6-9]\d{9}$/.test(data.phoneNumber)) errors.push('Enter a valid Indian mobile number.');
  return errors.length ? { isValid: false, errors } : { isValid: true, data };
}
