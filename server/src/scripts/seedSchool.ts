import pool from '../config/database.js';
import { generateEmployeeId } from '../utils/generateEmployeeId.js';
import bcrypt from 'bcryptjs';
import type { PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { randomInt } from 'node:crypto';

const PREFIX = 'DEMO26_';
const STUDENTS = 500, STAFF = 30, DAYS = 30;
const required: Record<string,string[]> = {
 roles:['id','role_name'], users:['id','username','password','role_id','email','is_active'],
 staff:['id','employee_number','full_name','designation','user_id','phone_number','qualification','specialization','university','graduation_year','experience_years'],
 classes:['id','class_name','section'], students:['id','admission_number','full_name','gender','date_of_birth','class_id'],
 staff_classes:['staff_id','class_id'], attendance:['student_id','attendance_date','status','class_id','marked_by'], id_sequences:['sequence_name','last_number']
};
const boys=['Sai','Ravi','Karthik','Arjun','Vamsi','Rohith','Nikhil','Pavan','Aditya','Harsha'];
const girls=['Ananya','Harini','Lakshmi','Divya','Meghana','Keerthana','Sravani','Bhavya','Yamini','Deepika'];
const surnames=['Kumar','Reddy','Naidu','Rao','Varma','Prasad','Krishna','Chandra','Teja','Sri'];
const subjects=['Mathematics','English','Science','Telugu','Social Studies','Hindi','Computer Science'];
const pad=(n:number)=>String(n).padStart(3,'0');
const admission=(n:number)=>`${PREFIX}STU${pad(n)}`;
const username=(n:number)=>`${PREFIX.toLowerCase()}staff${pad(n)}`;
const admissions=Array.from({length:STUDENTS},(_,i)=>admission(i+1));
const usernames=Array.from({length:STAFF},(_,i)=>username(i+1));
const placeholders=(n:number)=>Array(n).fill('?').join(',');
async function rows(c:PoolConnection,sql:string,args:any[]=[]){const [r]=await c.query<RowDataPacket[]>(sql,args);return r;}
async function insert(c:PoolConnection,sql:string,args:any[]){const [r]=await c.execute<ResultSetHeader>(sql,args);return r.insertId;}
async function inspect(c:PoolConnection){
 const cols=await rows(c,'SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE()');
 for(const [table,names] of Object.entries(required)) for(const name of names) if(!cols.some(r=>r.TABLE_NAME===table&&r.COLUMN_NAME===name)) throw new Error(`Missing ${table}.${name}; inspect live schema before proceeding.`);
 const db=await rows(c,'SELECT DATABASE() AS db'); console.log('Database:',db[0]?.db); console.table(cols.filter(r=>Object.prototype.hasOwnProperty.call(required,r.TABLE_NAME)));
 const marker=await rows(c,"SELECT REFERENCED_TABLE_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='attendance' AND COLUMN_NAME='marked_by' AND REFERENCED_TABLE_NAME IS NOT NULL");
 const target=marker[0]?.REFERENCED_TABLE_NAME;
 if(target!=='users'&&target!=='staff') throw new Error('Cannot verify attendance.marked_by foreign key (users or staff). Inspect SHOW CREATE TABLE attendance.');
 return target as 'users'|'staff';
}
function dates(){const d=new Date(Date.now()+330*60000);d.setUTCHours(0,0,0,0);const out:string[]=[];while(out.length<DAYS){if(d.getUTCDay()!==0&&d.getUTCDay()!==6)out.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()-1);}return out.reverse();}
async function existing(c:PoolConnection){return {students:await rows(c,`SELECT id,admission_number,full_name FROM students WHERE admission_number IN (${placeholders(STUDENTS)})`,admissions),users:await rows(c,`SELECT u.id,u.username,u.email,r.role_name,s.id AS staff_id,s.full_name FROM users u JOIN roles r ON r.id=u.role_id LEFT JOIN staff s ON s.user_id=u.id WHERE u.username IN (${placeholders(STAFF)})`,usernames)};}
async function seed(c:PoolConnection,target:'users'|'staff'){
 const password=process.env.SEED_PASSWORD; if(!password||password.length<12||Buffer.byteLength(password)>72||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||!/[^A-Za-z0-9\s]/.test(password))throw new Error('Set SEED_PASSWORD to a strong 12+ character test password (max 72 bytes).');
 const hashes=await Promise.all(Array.from({length:STAFF},()=>bcrypt.hash(password,10)));
 const old=await existing(c);if(old.students.length||old.users.length)throw new Error('Seed identifiers already exist. Inspect or clean up before rerunning.');
 const role=await rows(c,"SELECT id FROM roles WHERE role_name='staff'");if(role.length!==1)throw new Error('Staff role missing or ambiguous.');
 const classes:number[]=[];
 for(let grade=6;grade<=10;grade++)for(const section of ['A','B']){
  const found=await rows(c,'SELECT id FROM classes WHERE class_name=? AND section=?',[String(grade),section]);
  if(found.length>1)throw new Error('Duplicate class');
  classes.push(found.length?Number(found[0]!.id):await insert(c,'INSERT INTO classes (class_name,section) VALUES (?,?)',[String(grade),section]));
 }
 const teachers:{user:number;staff:number}[]=[];
 for(let i=0;i<STAFF;i++){
  const employee=await generateEmployeeId(c);const name=`[DEMO26] ${i%2?girls[i%10]:boys[i%10]} ${surnames[Math.floor(i/3)%10]} ${pad(i+1)}`;
  const user=await insert(c,'INSERT INTO users (username,password,role_id,email) VALUES (?,?,?,?)',[username(i+1),hashes[i],role[0]!.id,`${username(i+1)}@example.invalid`]);
  const subject=subjects[i%subjects.length];
  const staff=await insert(c,'INSERT INTO staff (employee_number,full_name,designation,user_id,phone_number,qualification,specialization,university,graduation_year,experience_years) VALUES (?,?,?,?,?,?,?,?,?,?)',[employee,name,`${subject} Teacher`,user,`0000000${pad(i+1)}`,'B.Ed',subject,'Andhra University',2012+i%12,2+i%12]);
  await insert(c,'INSERT INTO staff_classes (staff_id,class_id) VALUES (?,?)',[staff,classes[Math.floor(i/3)]]);teachers.push({user,staff});
 }
 const pupils:{id:number;classId:number;group:number}[]=[];
 for(let i=0;i<STUDENTS;i++){
  const group=Math.floor(i/50),grade=6+Math.floor(group/2),female=i%2===1;
  const name=`[DEMO26] ${(female?girls:boys)[Math.floor(i/2)%10]} ${surnames[Math.floor(i/20)%10]} ${pad(i+1)}`;
  const dob=`${2026-grade-5}-${String(i%12+1).padStart(2,'0')}-${String(i%28+1).padStart(2,'0')}`;
  const id=await insert(c,'INSERT INTO students (admission_number,full_name,gender,date_of_birth,class_id) VALUES (?,?,?,?,?)',[admission(i+1),name,female?'Female':'Male',dob,classes[group]]);pupils.push({id,classId:classes[group]!,group});
 }
 const history=dates();const counts={present:0,absent:0,leave:0};
 for(const day of history){const values:any[][]=[];for(const p of pupils){const n=randomInt(100),status=n<88?'present':n<96?'absent':'leave';counts[status]++;const teacher=teachers[p.group*3]!;values.push([p.id,day,status,p.classId,teacher[target==='users'?'user':'staff']]);}
  for(let i=0;i<values.length;i+=250)await c.query('INSERT INTO attendance (student_id,attendance_date,status,class_id,marked_by) VALUES ?', [values.slice(i,i+250)]);
 }
 console.log('Prepared:',{students:pupils.length,staff:teachers.length,classes:classes.length,days:history.length,from:history[0],to:history[history.length-1],...counts});
}
async function cleanup(c:PoolConnection){
 const old=await existing(c);
 if(old.students.some(r=>!String(r.full_name).startsWith('[DEMO26] '))||old.users.some(r=>r.role_name!=='staff'||r.email!==`${r.username}@example.invalid`||!String(r.full_name).startsWith('[DEMO26] ')||!r.staff_id))throw new Error('Identifier collision or modified seed markers. Cleanup refused.');
 const students=old.students.map(r=>r.id),users=old.users.map(r=>r.id),staff=old.users.map(r=>r.staff_id);
 // Refuse to remove records with additional dependencies, including marks, fees or chats.
 const refs=await rows(c,"SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IN ('students','users','staff')");
 for(const r of refs){const ids=r.REFERENCED_TABLE_NAME==='students'?students:r.REFERENCED_TABLE_NAME==='users'?users:staff;if(!ids.length)continue;
  if((r.TABLE_NAME==='attendance'&&r.COLUMN_NAME==='student_id')||(r.TABLE_NAME==='staff_classes'&&r.COLUMN_NAME==='staff_id')||(r.TABLE_NAME==='staff'&&r.COLUMN_NAME==='user_id'))continue;
  if(r.TABLE_NAME==='attendance'&&r.COLUMN_NAME==='marked_by'){
   const other=await rows(c,`SELECT COUNT(*) AS n FROM attendance WHERE marked_by IN (${placeholders(ids.length)})${students.length?` AND student_id NOT IN (${placeholders(students.length)})`:''}`,[...ids,...students]);if(Number(other[0]?.n))throw new Error('Dummy staff marked non-dummy attendance; cleanup refused.');continue;
  }
  const quote=(s:string)=>'`'+s.replace(/`/g,'``')+'`';
  const found=await rows(c,`SELECT COUNT(*) AS n FROM ${quote(r.TABLE_NAME)} WHERE ${quote(r.COLUMN_NAME)} IN (${placeholders(ids.length)})`,ids);if(Number(found[0]?.n))throw new Error(`Cleanup refused: dependent records in ${r.TABLE_NAME}.${r.COLUMN_NAME}`);
 }
 for(const [table,col,ids] of [['attendance','student_id',students],['staff_classes','staff_id',staff],['students','id',students],['staff','id',staff],['users','id',users]] as [string,string,any[]][]){if(ids.length)await c.query(`DELETE FROM ${table} WHERE ${col} IN (${placeholders(ids.length)})`,ids);}
 console.log('Prepared cleanup:',{students:students.length,staff:staff.length,users:users.length});console.log('Classes and employee sequence retained.');
}
async function main(){const action=process.argv[2]??'inspect';if(!['inspect','seed','cleanup'].includes(action))throw new Error('Use inspect, seed or cleanup.');const c=await pool.getConnection();let tx=false;try{const target=await inspect(c);if(action==='inspect')return;if(process.env.ALLOW_SCHOOL_SEED!=='YES')throw new Error('Set ALLOW_SCHOOL_SEED=YES only for your test database.');await c.query('BEGIN PESSIMISTIC');tx=true;if(action==='seed')await seed(c,target);else await cleanup(c);await c.commit();tx=false;console.log('Committed successfully.');}catch(e){if(tx)await c.rollback();throw e;}finally{c.release();}}
main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1;}).finally(()=>pool.end());
