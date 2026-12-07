import { useEffect, useState } from "react";
import { School, Users, UserCheck, ClipboardCheck, RefreshCw } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import ClassChart3D from "./ClassChart3D";
import "./StaffDashboardOverview.css";
import { apiRequest } from "../services/api";

interface AssignedClass { id: number; className: string; section: string; totalStudents: number; }
interface Student { id: number; gender: string | null; }
interface AttendanceRow { studentId: number; status: "present" | "absent" | "leave" | ""; }
interface ClassData { name: string; students: number; boys: number; girls: number; other: number; present: number; absent: number; leave: number; unmarked: number; }
const colors = ["#438d63", "#dc6868", "#d7ac50", "#a3a3a3"];
function todayIST() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export default function StaffDashboardOverview() {
  const [data, setData] = useState<ClassData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [date, setDate] = useState(todayIST);
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const reset = () => { if (media.matches) setMode("2d"); };
    media.addEventListener("change", reset); reset();
    return () => media.removeEventListener("change", reset);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function load() {
      setLoading(true); setError(""); setData([]);
      try {
        const result = await apiRequest<{ classes: AssignedClass[] }>("/staff/classes", options);
        const records = await Promise.all(result.classes.map(async cls => {
          const params = new URLSearchParams({ classId: String(cls.id), date });
          const [roster, attendance] = await Promise.all([
            apiRequest<{ students: Student[] }>(`/staff/classes/${cls.id}/students`, options),
            apiRequest<{ attendanceExists: boolean; attendance: AttendanceRow[] }>(`/staff/attendance?${params}`, options)
          ]);
          const statuses = new Map((attendance.attendanceExists ? attendance.attendance : []).map(row => [row.studentId, row.status]));
          const students = roster.students;
          const count = (status: string) => students.filter(s => statuses.get(s.id) === status).length;
          const boys = students.filter(s => s.gender?.toLowerCase() === "male").length;
          const girls = students.filter(s => s.gender?.toLowerCase() === "female").length;
          const present = count("present"), absent = count("absent"), leave = count("leave");
          return { name: `${cls.className} - ${cls.section}`, students: students.length, boys, girls, other: students.length - boys - girls, present, absent, leave, unmarked: students.length - present - absent - leave };
        }));
        if (!controller.signal.aborted) setData(records);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load dashboard.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [refresh, date]);
  const sum = (key: Exclude<keyof ClassData, "name">) => data.reduce((total, cls) => total + cls[key], 0);
  const total = sum("students"), present = sum("present"), unmarked = sum("unmarked");
  const marked = total - unmarked;
  const rate = total ? present / total * 100 : 0;
  const completion = total ? marked / total * 100 : 0;
  const attendance = [{ name: "Present", value: present }, { name: "Absent", value: sum("absent") }, { name: "Leave", value: sum("leave") }, { name: "Unmarked", value: unmarked }];
  const gender = [{ name: "Boys", value: sum("boys") }, { name: "Girls", value: sum("girls") }, { name: "Other / unspecified", value: sum("other") }];
  const rows = data.map(cls => ({ name: cls.name, total: cls.students }));
  const ring = (value: number, label: string, available: boolean) => <svg className="sh-ring" viewBox="0 0 120 120" role="img" aria-label={`${label}: ${available ? value.toFixed(1) + "%" : "not available"}`}><circle cx="60" cy="60" r="46" fill="none" stroke="#eee7dd" strokeWidth="10"/><circle cx="60" cy="60" r="46" fill="none" stroke="#a66c27" strokeWidth="10" pathLength="100" strokeDasharray={`${value} 100`} strokeLinecap="round" transform="rotate(-90 60 60)"/><text x="60" y="66" textAnchor="middle" fontSize="20" fill="#38251c" fontWeight="700">{available ? `${value.toFixed(1)}%` : "N/A"}</text></svg>;
  return <section className="sh-overview" aria-busy={loading}>
    <header className="sh-banner"><div><small>AP MODEL SCHOOL / STAFF PORTAL</small><h2>My classroom intelligence</h2><p>Assigned classes and daily attendance</p></div><div className="sh-actions"><label>Attendance date<input type="date" value={date} max={todayIST()} onChange={e => { if(e.target.value && e.target.value <= todayIST()) setDate(e.target.value); }}/></label><button disabled={loading} onClick={() => setRefresh(v=>v+1)}><RefreshCw size={17}/> {loading ? "Loading…" : "Refresh"}</button></div></header>
    {loading ? <div className="sh-state" role="status">Loading assigned classes…</div> : error ? <div className="sh-state" role="alert">{error}<button onClick={()=>setRefresh(v=>v+1)}>Try again</button></div> : !data.length ? <div className="sh-state"><School size={40}/><h3>No assigned classes</h3><p>Contact the principal to assign a class.</p></div> : <div className="sh-grid">
      <article className="sh-card sh-pop"><Users/><p>Assigned student population</p><strong>{total.toLocaleString("en-IN")}</strong><p>{data.length} assigned class sections</p><div className="sh-split">{gender.map(g=><div key={g.name}><small>{g.name}</small><b>{g.value}</b></div>)}</div></article>
      <article className="sh-card"><School/><p>Assigned classes</p><strong>{data.length}</strong><UserCheck/><p>Present on selected date</p><strong>{present}</strong></article>
      <article className="sh-card"><h3>Attendance rate</h3>{ring(rate,"Attendance rate",total>0 && marked>0)}<p>Present / enrolled students</p></article>
      <article className="sh-card sh-wide"><h3>Attendance breakdown</h3><div className="sh-segments">{attendance.map((a,i)=><span key={a.name} style={{width:`${total?a.value/total*100:0}%`,background:colors[i]}}/>)}</div><div className="sh-split">{attendance.map((a,i)=><div key={a.name}><small>{a.name}</small><b style={{color:colors[i]}}>{a.value}</b></div>)}</div></article>
      <article className="sh-card"><h3>Marking completion</h3>{ring(completion,"Marking completion",total>0)}<p><ClipboardCheck size={16}/> {marked} of {total} marked</p></article>
      <article className="sh-card"><h3>Gender distribution</h3>{total>0?<ResponsiveContainer width="100%" height={210}><PieChart><Pie data={gender.filter(g=>g.value>0)} dataKey="value" nameKey="name" innerRadius="45%" outerRadius="70%">{gender.filter(g=>g.value>0).map(g=><Cell key={g.name} fill={["#79512e","#d7ac50","#a3a3a3"][gender.indexOf(g)]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer>:<p>No enrolled students.</p>}</article>
      <article className="sh-card sh-full"><div className="sh-chart-head"><h3>Class-wise student distribution</h3><div className="sh-toggle"><button aria-pressed={mode==="2d"} onClick={()=>setMode("2d")}>2D</button><button aria-pressed={mode==="3d"} onClick={()=>setMode("3d")}>3D</button></div></div>{mode==="3d"?<ClassChart3D rows={rows}/>:<ResponsiveContainer width="100%" height={Math.max(220,data.length*38+60)}><BarChart data={data} layout="vertical"><CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number" allowDecimals={false}/><YAxis type="category" dataKey="name" width={90}/><Tooltip/><Legend/><Bar dataKey="boys" stackId="gender" fill="#79512e"/><Bar dataKey="girls" stackId="gender" fill="#d7ac50"/><Bar dataKey="other" stackId="gender" fill="#a3a3a3"/></BarChart></ResponsiveContainer>}</article>
      <article className="sh-card sh-full"><h3>Class-wise attendance comparison</h3><ResponsiveContainer width="100%" height={Math.max(220,data.length*38+60)}><BarChart data={data} layout="vertical"><XAxis type="number" allowDecimals={false}/><YAxis type="category" dataKey="name" width={90}/><Tooltip/><Legend/>{["present","absent","leave","unmarked"].map((key,i)=><Bar key={key} dataKey={key} stackId="status" fill={colors[i]}/>)}</BarChart></ResponsiveContainer></article>
      <article className="sh-card sh-full"><h3>Class-wise attendance summary</h3><div className="sh-table" tabIndex={0} role="region" aria-label="Class attendance summary"><table><thead><tr>{["Class","Students","Present","Absent","Leave","Unmarked"].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>{data.map((cls,i)=><tr key={i}><th scope="row">{cls.name}</th><td>{cls.students}</td><td>{cls.present}</td><td>{cls.absent}</td><td>{cls.leave}</td><td>{cls.unmarked}</td></tr>)}</tbody></table></div><p>Historical attendance is compared with current assigned class rosters.</p></article>
    </div>}
  </section>;
}
