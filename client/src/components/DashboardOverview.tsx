
import { useEffect, useState } from "react";

import {
  Users,
  GraduationCap,
  ClipboardList,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  Download
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid
} from "recharts";

import { apiRequest } from "../services/api";

import "./DashboardOverview.css";
import ClassChart3D from "./ClassChart3D";

// ==========================================
// TYPESCRIPT INTERFACES
// ==========================================

interface AttendanceStats {
  totalStudents: number;
  present: number;
  absent: number;
  leave: number;
  unmarked: number;
  attendancePercentage: number;
}

interface GenderWise {
  boys: AttendanceStats;
  girls: AttendanceStats;
  other: AttendanceStats;
}

interface DailyResponse {
  success: boolean;
  attendanceDate: string;
  overall: AttendanceStats;
  genderWise: GenderWise;

  attendanceCompletion: {
    markedStudents: number;
    unmarkedStudents: number;
    markingPercentage: number;
  };
}

interface ClassReport {
  classId: number;
  className: string;
  section: string;
  overall: AttendanceStats;
  genderWise: GenderWise;
}

interface ClassWiseResponse {
  success: boolean;
  totalClasses: number;
  classes: ClassReport[];
}

interface StaffResponse {
  success: boolean;
  staff: {
    id: number;
  }[];
}

interface DashboardData {
  daily: DailyResponse;
  classes: ClassReport[];
  totalStaff: number;
}

// ==========================================
// GET CURRENT INDIAN DATE
// ==========================================

const getToday = () =>
  new Date(
    Date.now() + 330 * 60 * 1000
  ).toISOString().slice(0, 10);

// ==========================================
// DASHBOARD COMPONENT
// ==========================================

export default function DashboardOverview() {

  const [dashboard, setDashboard] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const today = getToday();

  // ==========================================
  // FETCH DYNAMIC DASHBOARD DATA
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    const fetchDashboard = async () => {

      setLoading(true);
      setError("");

      try {

        const [
          dailyResponse,
          classResponse,
          staffResponse
        ] = await Promise.all([

          apiRequest<DailyResponse>(
            `/principal/attendance/daily?date=${today}`,
            {
              signal: controller.signal
            }
          ),

          apiRequest<ClassWiseResponse>(
            `/principal/attendance/class-wise?date=${today}`,
            {
              signal: controller.signal
            }
          ),

          apiRequest<StaffResponse>(
            "/principal/staff",
            {
              signal: controller.signal
            }
          )

        ]);

        if (controller.signal.aborted) return;

        setDashboard({

          daily: dailyResponse,

          classes: classResponse.classes,

          totalStaff: staffResponse.staff.length

        });

      } catch (err) {

        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load dashboard information."
        );

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }

    };

    void fetchDashboard();

    return () => controller.abort();

  }, [today, refreshKey]);

  // ==========================================
  // REFRESH DASHBOARD
  // ==========================================

  const handleRefresh = () => {

    setRefreshKey(value => value + 1);

  };

  // ==========================================
  // LOADING STATE
  // ==========================================

  if (loading && !dashboard) {

    return (

      <div className="overview-loading">

        <RefreshCw
          size={36}
          className="overview-spin"
        />

        <h3>Loading Dashboard</h3>

        <p>
          Retrieving school information...
        </p>

      </div>

    );

  }

  // ==========================================
  // ERROR STATE
  // ==========================================

  if (!dashboard) {

    return (

      <div className="overview-error">

        <AlertCircle size={38} />

        <h3>Unable to load dashboard</h3>

        <p>
          {error || "No dashboard data available."}
        </p>

        <button
          type="button"
          className="overview-refresh"
          onClick={handleRefresh}
          disabled={loading}
        >

          <RefreshCw size={17} />

          Try Again

        </button>

      </div>

    );

  }

  // ==========================================
  // EXTRACT DYNAMIC DATA
  // ==========================================

  const {
    daily,
    classes,
    totalStaff
  } = dashboard;

  const {
    overall,
    genderWise,
    attendanceCompletion
  } = daily;

  const boys = genderWise.boys;

  const girls = genderWise.girls;

  const other = genderWise.other;

  const attendancePercentage =

    overall.totalStudents > 0 &&
    attendanceCompletion.markedStudents > 0

      ? `${overall.attendancePercentage.toFixed(1)}%`

      : "N/A";

  const markingPercentage = Math.min(
    100,
    Math.max(0, attendanceCompletion.markingPercentage)
  );

  async function downloadReport() {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const heading = (labels: string[]) => labels.map(value => ({ value, fontWeight: "bold" as const }));
      const percent = (value: number) => ({ value: value / 100, format: "0.0%" });
      const attendanceCells = (stats: AttendanceStats) => [
        stats.totalStudents, stats.present, stats.absent, stats.leave, stats.unmarked,
        stats.present + stats.absent + stats.leave > 0 ? percent(stats.attendancePercentage) : "N/A",
      ];
      await writeExcelFile([
        {
          sheet: "School Summary",
          columns: [{ width: 30 }, { width: 18 }],
          data: [
            heading(["Metric", "Value"]),
            ["Attendance date", daily.attendanceDate],
            ["Total students", overall.totalStudents],
            ["Registered staff", totalStaff],
            ["Registered class sections", classes.length],
            ["Marked students", attendanceCompletion.markedStudents],
            ["Marking completion", overall.totalStudents ? percent(markingPercentage) : "N/A"],
          ],
        },
        {
          sheet: "Enrollment by Class",
          columns: [18, 12, 12, 12, 22, 12].map(width => ({ width })),
          data: [
            heading(["Class", "Section", "Boys", "Girls", "Other / unspecified", "Total"]),
            ...classes.map(item => [
              item.className, item.section, item.genderWise.boys.totalStudents,
              item.genderWise.girls.totalStudents, item.genderWise.other.totalStudents,
              item.overall.totalStudents,
            ]),
          ],
        },
        {
          sheet: "Daily Attendance",
          columns: [24, 13, 12, 12, 12, 12, 22].map(width => ({ width })),
          data: [
            ["Attendance date", daily.attendanceDate],
            heading(["Group", "Students", "Present", "Absent", "Leave", "Unmarked", "Present / total"]),
            ["All students", ...attendanceCells(overall)],
            ["Boys", ...attendanceCells(boys)],
            ["Girls", ...attendanceCells(girls)],
            ["Other / unspecified", ...attendanceCells(other)],
          ],
        },
      ]).toFile(`school-dashboard-${daily.attendanceDate}.xlsx`);
    } catch {
      setExportError("Unable to download the Excel report. Try again.");
    } finally {
      setExporting(false);
    }
  }

  const fmt = (n: number) => n.toLocaleString("en-IN");
  const statuses = [
    { name: "Present", value: overall.present, color: "#28794e" },
    { name: "Absent", value: overall.absent, color: "#b94b4b" },
    { name: "Leave", value: overall.leave, color: "#b18a30" },
    { name: "Unmarked", value: overall.unmarked, color: "#87909a" },
  ];
  const genders = [{name:"Boys", value:boys.totalStudents, color:"#79512e"}, {name:"Girls", value:girls.totalStudents,color:"#d6a64c"}, {name:"Other / unspecified",value:other.totalStudents,color:"#8064a2"}];
  const rows = classes.map(c => ({ name: `${c.className}-${c.section}`, boys:c.genderWise.boys.totalStudents, girls:c.genderWise.girls.totalStudents, other:c.genderWise.other.totalStudents, total:c.overall.totalStudents }));
  const date = new Date(`${daily.attendanceDate}T00:00:00Z`).toLocaleDateString("en-IN", {dateStyle:"full",timeZone:"UTC"});
  const ring = (value:number, label:string, display:string) => <div className="hy-ring" role="img" aria-label={`${label}: ${display}`}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" fill="none" stroke="#eee6db" strokeWidth="10"/><circle cx="60" cy="60" r="48" fill="none" stroke="#a66c27" strokeWidth="10" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(0,Math.min(100,value))} 100`} transform="rotate(-90 60 60)"/></svg><div><strong>{display}</strong><small>{label}</small></div></div>;
  return <div className="hy-overview" aria-busy={loading}>
    <header className="hy-toolbar"><div><span className="hy-eyebrow">AP MODEL SCHOOL / ANALYTICS</span><h2>School intelligence</h2><p><CalendarDays size={16}/> {date}</p></div><div className="hy-toolbar-actions"><button type="button" className="overview-refresh" disabled={loading || exporting} onClick={downloadReport}><Download size={17}/>{exporting ? "Preparing Report..." : "Download Excel Report"}</button><button className="overview-refresh" disabled={loading} onClick={handleRefresh}><RefreshCw size={17} className={loading?"overview-spin":""}/>{loading?"Refreshing…":"Refresh"}</button></div></header>
    {exportError && <p className="overview-note" role="alert">{exportError}</p>}
    {error && <p className="overview-note" role="alert">Refresh failed: {error}. Showing previously loaded information.</p>}
    <section className="hy-grid" aria-label="School summary">
      <article className="hy-card hy-population"><GraduationCap size={30}/><span>Student population</span><strong className="hy-number">{fmt(overall.totalStudents)}</strong><p>{classes.length} registered class sections</p><div className="hy-mini">{genders.map(g=><div key={g.name}><small>{g.name}</small><strong>{fmt(g.value)}</strong></div>)}</div></article>
      <article className="hy-card"><Users size={24}/><h3>Registered staff</h3><strong className="hy-number">{fmt(totalStaff)}</strong><p>All registered staff accounts</p><hr/><ClipboardList size={22}/><h3>Unmarked attendance</h3><strong className="hy-number">{fmt(overall.unmarked)}</strong></article>
      <article className="hy-card"><h3>Attendance rate</h3>{ring(overall.attendancePercentage || 0,"Present / total",attendancePercentage)}<p>{fmt(overall.present)} present</p></article>
      <article className="hy-card hy-wide"><h3>Attendance breakdown</h3><div className="hy-segments" aria-hidden="true">{statuses.map(s=><div key={s.name} style={{flexGrow:s.value,background:s.color}}/>)}</div><div className="hy-statuses">{statuses.map(s=><div key={s.name}><span><i style={{background:s.color}}/>{s.name}</span><strong>{fmt(s.value)}</strong></div>)}</div></article>
      <article className="hy-card"><h3>Marking completion</h3>{ring(markingPercentage,"Marked",overall.totalStudents?`${markingPercentage.toFixed(1)}%`:"N/A")}<p>{fmt(attendanceCompletion.markedStudents)} of {fmt(overall.totalStudents)} students</p></article>
      <article className="hy-card"><h3>Gender distribution</h3>{overall.totalStudents>0?<div className="hy-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={genders.filter(g=>g.value>0)} dataKey="value" nameKey="name" innerRadius="57%" outerRadius="85%" isAnimationActive={false}>{genders.filter(g=>g.value>0).map(g=><Cell key={g.name} fill={g.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div>:<p>No students registered.</p>}<div className="hy-legend">{genders.map(g=><span key={g.name}><i style={{background:g.color}}/>{g.name}: {fmt(g.value)}</span>)}</div></article>
      <article className="hy-card hy-full"><div className="hy-chart-head"><div><h3>Class distribution</h3><p>Student population by class and gender</p></div><div className="hy-toggle"><button aria-pressed={mode==="2d"} onClick={()=>setMode("2d")}>2D</button><button aria-pressed={mode==="3d"} onClick={()=>setMode("3d")}>3D</button></div></div>{!rows.length?<p>No classes registered.</p>:<>{mode==="3d"&&<div className="hy-3d"><ClassChart3D rows={rows}/></div>}<div className={mode==="3d"?"hy-bars hy-fallback":"hy-bars"} style={{height:Math.max(240,rows.length*34+60)}}><ResponsiveContainer width="100%" height="100%"><BarChart layout="vertical" data={rows} margin={{left:4,right:16}}><CartesianGrid horizontal={false} stroke="#eee6db"/><XAxis type="number" allowDecimals={false}/><YAxis type="category" dataKey="name" width={75} interval={0} tick={{fontSize:11}}/><Tooltip/><Legend/><Bar dataKey="boys" name="Boys" stackId="a" fill="#79512e" isAnimationActive={false}/><Bar dataKey="girls" name="Girls" stackId="a" fill="#d6a64c" isAnimationActive={false}/><Bar dataKey="other" name="Other" stackId="a" fill="#8064a2" isAnimationActive={false}/></BarChart></ResponsiveContainer></div><details><summary>View class data</summary><div className="hy-table"><table><thead><tr><th>Class</th><th>Boys</th><th>Girls</th><th>Other</th><th>Total</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.name}</td><td>{r.boys}</td><td>{r.girls}</td><td>{r.other}</td><td>{r.total}</td></tr>)}</tbody></table></div></details></>}</article>
      <article className="hy-card hy-full"><h3>Gender-wise attendance</h3>{[{name:"Boys",data:boys},{name:"Girls",data:girls},{name:"Other / unspecified",data:other}].filter(g=>g.data.totalStudents>0).map(g=><div className="hy-gender" key={g.name}><strong>{g.name} · {fmt(g.data.totalStudents)}</strong><div className="hy-segments" aria-hidden="true">{statuses.map(s=><div key={s.name} style={{flexGrow:g.data[s.name.toLowerCase() as "present"|"absent"|"leave"|"unmarked"],background:s.color}}/>)}</div><div className="hy-legend">{statuses.map(s=><span key={s.name}><i style={{background:s.color}}/>{s.name}: {fmt(g.data[s.name.toLowerCase() as "present"|"absent"|"leave"|"unmarked"])}</span>)}</div></div>)}{!overall.totalStudents&&<p>No student information available.</p>}</article>
    </section><p className="hy-foot">Live school records · Attendance snapshot for {date} · Refresh to retrieve current statistics.</p>
  </div>;
}
