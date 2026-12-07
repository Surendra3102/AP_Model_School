import { useEffect, useState } from "react";
import { Users, UserCheck, UserX, CalendarDays, RefreshCw, BarChart3, ClipboardCheck, TrendingUp } from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line } from "recharts";
import { apiRequest } from "../services/api";
import "./PrincipalAttendance.css";
import StudentAttendanceHistory from "./StudentAttendanceHistory";

type ReportType = "daily" | "class-wise" | "monthly" | "student-history";
interface SchoolClass { id: number; className: string; section: string; }
interface ClassesResponse { success: boolean; classes: SchoolClass[]; }
interface AttendanceStats { totalStudents: number; present: number; absent: number; leave: number; unmarked: number; attendancePercentage: number; }
interface GenderWise<T> { boys: T; girls: T; other: T; }
interface AttendanceCompletion { markedStudents: number; unmarkedStudents: number; markingPercentage: number; }
interface DailyReport { success: boolean; attendanceDate: string; classId: number | null; overall: AttendanceStats; genderWise: GenderWise<AttendanceStats>; attendanceCompletion: AttendanceCompletion; }
interface ClassReport { classId: number; className: string; section: string; overall: AttendanceStats; genderWise: GenderWise<AttendanceStats>; attendanceCompletion: AttendanceCompletion; }
interface ClassWiseReport { success: boolean; attendanceDate: string; totalClasses: number; classes: ClassReport[]; }
interface MonthlyStats { totalRecords: number; present: number; absent: number; leave: number; attendancePercentage: number; }
interface DailyTrend { date: string; overall: MonthlyStats; genderWise: GenderWise<MonthlyStats>; }
interface MonthlyReport { success: boolean; month: number; year: number; classId: number | null; currentEnrollment: { totalStudents: number; totalBoys: number; totalGirls: number; totalOther: number; }; recordedAttendanceDays: number; overall: MonthlyStats; genderWise: GenderWise<MonthlyStats>; highestAttendanceDay: DailyTrend | null; lowestAttendanceDay: DailyTrend | null; dailyTrends: DailyTrend[]; }
type ReportData = { type: "daily"; data: DailyReport } | { type: "class-wise"; data: ClassWiseReport } | { type: "monthly"; data: MonthlyReport };
const getToday = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
const COLORS = { present: "#28864b", absent: "#dc5353", leave: "#e6b94c", unmarked: "#a0a0a0", boys: "#397ac4", girls: "#b85d94", overall: "#79512e" };
const formatDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const formatPercentage = (percentage: number | null, denominator: number) => denominator > 0 && percentage !== null && Number.isFinite(percentage) ? `${percentage.toFixed(1)}%` : "N/A";
interface StatCardProps { label: string; value: number | string; color?: string; icon: React.ReactNode; description?: string; }
function StatCard({ label, value, color = "#79512e", icon, description }: StatCardProps) {
    return <div className="pa-stat-card"><div className="pa-stat-icon" style={{ color, backgroundColor: `${color}15` }}>{icon}</div><p>{label}</p><h3 style={{ color }}>{typeof value === "number" ? value.toLocaleString("en-IN") : value}</h3>{description && <small>{description}</small>}</div>;
}
interface DistributionProps { present: number; absent: number; leave: number; unmarked?: number; }
function AttendanceDistribution({ present, absent, leave, unmarked }: DistributionProps) {
    const data = [{ name: "Present", value: present, color: COLORS.present }, { name: "Absent", value: absent, color: COLORS.absent }, { name: "Leave", value: leave, color: COLORS.leave }, ...(unmarked !== undefined ? [{ name: "Unmarked", value: unmarked, color: COLORS.unmarked }] : [])];
    const total = data.reduce((sum, item) => sum + item.value, 0);
    return <div className="pa-chart-card"><h3>Attendance Distribution</h3>{total === 0 ? <div className="pa-empty">No attendance data available.</div> : <div className="pa-chart-area"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.filter(item => item.value > 0)} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3}>{data.filter(item => item.value > 0).map(item => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div>}</div>;
}
interface GenderCardProps { title: string; stats: AttendanceStats; color: string; }
function GenderCard({ title, stats, color }: GenderCardProps) {
    return <div className="pa-gender-card"><div className="pa-gender-heading"><Users size={24} style={{ color }} /><h3>{title}</h3></div><div className="pa-gender-total"><span>Total Students</span><strong style={{ color }}>{stats.totalStudents}</strong></div><div className="pa-gender-details"><div><span>Present</span><strong className="pa-green">{stats.present}</strong></div><div><span>Absent</span><strong className="pa-red">{stats.absent}</strong></div><div><span>Leave</span><strong className="pa-yellow">{stats.leave}</strong></div><div><span>Unmarked</span><strong>{stats.unmarked}</strong></div></div><div className="pa-progress-label"><span>Attendance Percentage</span><strong style={{ color }}>{formatPercentage(stats.attendancePercentage, stats.totalStudents)}</strong></div><div className="pa-progress-track"><div style={{ width: `${stats.attendancePercentage}%`, backgroundColor: color }} /></div></div>;
}
export default function PrincipalAttendance() {
    const [reportType, setReportType] = useState<ReportType>("daily");
    const [classes, setClasses] = useState<SchoolClass[]>([]);
    const [selectedClass, setSelectedClass] = useState("");
    const [date, setDate] = useState(getToday);
    const [month, setMonth] = useState(() => getToday().slice(0, 7));
    const [report, setReport] = useState<ReportData | null>(null);
    const [loadingClasses, setLoadingClasses] = useState(true);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [classError, setClassError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const [loadedKey, setLoadedKey] = useState("");
    const requestKey = `${reportType}:${selectedClass}:${date}:${month}:${refreshKey}`;
    useEffect(() => {
        const controller = new AbortController();
        const fetchClasses = async () => {
            setLoadingClasses(true); setClassError("");
            try {
                const response = await apiRequest<ClassesResponse>("/principal/classes", { signal: controller.signal });
                if (!controller.signal.aborted) setClasses(response.classes);
            } catch (err) {
                if (!controller.signal.aborted) setClassError(err instanceof Error ? err.message : "Unable to load classes.");
            } finally { if (!controller.signal.aborted) setLoadingClasses(false); }
        };
        void fetchClasses(); return () => controller.abort();
    }, [refreshKey]);
    useEffect(() => {
        if (reportType === "student-history") { setLoading(false); setReport(null); setLoadedKey(""); setError(""); return; }
        const controller = new AbortController();
        const fetchReport = async () => {
            setLoading(true); setError(""); setReport(null); setLoadedKey("");
            try {
                const params = new URLSearchParams();
                if (reportType !== "class-wise" && selectedClass) params.set("classId", selectedClass);
                let result: ReportData;
                if (reportType === "daily") {
                    if (!date) throw new Error("Select a date.");
                    params.set("date", date);
                    result = { type: "daily", data: await apiRequest<DailyReport>(`/principal/attendance/daily?${params}`, { signal: controller.signal }) };
                } else if (reportType === "class-wise") {
                    if (!date) throw new Error("Select a date.");
                    params.set("date", date);
                    result = { type: "class-wise", data: await apiRequest<ClassWiseReport>(`/principal/attendance/class-wise?${params}`, { signal: controller.signal }) };
                } else {
                    if (!month) throw new Error("Select a month.");
                    const [year, selectedMonth] = month.split("-");
                    params.set("year", year); params.set("month", String(Number(selectedMonth)));
                    result = { type: "monthly", data: await apiRequest<MonthlyReport>(`/principal/attendance/monthly?${params}`, { signal: controller.signal }) };
                }
                if (controller.signal.aborted) return;
                setReport(result); setLoadedKey(requestKey);
            } catch (err) {
                if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to retrieve attendance report.");
            } finally { if (!controller.signal.aborted) setLoading(false); }
        };
        void fetchReport(); return () => controller.abort();
    }, [reportType, selectedClass, date, month, refreshKey, requestKey]);
    const currentReport = loadedKey === requestKey ? report : null;
    const dailyReport = currentReport?.type === "daily" ? currentReport.data : null;
    const classReport = currentReport?.type === "class-wise" ? currentReport.data : null;
    const monthlyReport = currentReport?.type === "monthly" ? currentReport.data : null;
    const dailyGenderChartData = dailyReport ? [
        { status: "Total", boys: dailyReport.genderWise.boys.totalStudents, girls: dailyReport.genderWise.girls.totalStudents },
        ...(["present", "absent", "leave", "unmarked"] as const).map(status => ({ status: status.charAt(0).toUpperCase() + status.slice(1), boys: dailyReport.genderWise.boys[status], girls: dailyReport.genderWise.girls[status] }))
    ] : [];
    const classChartData = classReport?.classes.map(item => ({ name: `${item.className}-${item.section}`, boys: item.genderWise.boys.present, girls: item.genderWise.girls.present, other: item.genderWise.other.present, percentage: item.overall.totalStudents > 0 ? item.overall.attendancePercentage : null })) ?? [];
    const monthlyChartData = monthlyReport?.dailyTrends.map(item => ({ date: item.date.slice(8), overall: item.overall.totalRecords > 0 ? item.overall.attendancePercentage : null, boys: item.genderWise.boys.totalRecords > 0 ? item.genderWise.boys.attendancePercentage : null, girls: item.genderWise.girls.totalRecords > 0 ? item.genderWise.girls.attendancePercentage : null })) ?? [];
    return (
        <section className="pa-container pa-redesign">
            <div className="pa-heading"><div><small>ADMINISTRATION / ATTENDANCE</small><h2>Attendance Analytics</h2><p>Monitor daily, class-wise, monthly and individual student attendance.</p></div><button type="button" className="pa-refresh" disabled={reportType !== "student-history" && loading} onClick={() => setRefreshKey(value => value + 1)}><RefreshCw size={18} className={reportType !== "student-history" && loading ? "pa-spin" : ""} />Refresh</button></div>
            <div className="pa-tabs">
                <button type="button" className={reportType === "daily" ? "active" : ""} onClick={() => setReportType("daily")}><CalendarDays size={18} />Daily Report</button>
                <button type="button" className={reportType === "class-wise" ? "active" : ""} onClick={() => setReportType("class-wise")}><BarChart3 size={18} />Class-wise Report</button>
                <button type="button" className={reportType === "monthly" ? "active" : ""} onClick={() => setReportType("monthly")}><TrendingUp size={18} />Monthly Report</button>
                <button type="button" className={reportType === "student-history" ? "active" : ""} onClick={() => setReportType("student-history")}><Users size={18} />Student History</button>
            </div>
            {reportType === "student-history" ? <StudentAttendanceHistory refreshKey={refreshKey} /> : <>
                <div className="pa-filters">
                    <div className="pa-field"><label htmlFor="pa-class">Select Class</label><select id="pa-class" value={reportType === "class-wise" ? "" : selectedClass} disabled={loadingClasses || reportType === "class-wise"} onChange={event => setSelectedClass(event.target.value)}><option value="">All Classes</option>{classes.map(item => <option key={item.id} value={item.id}>{item.className} - {item.section}</option>)}</select></div>
                    <div className="pa-field">{reportType === "monthly" ? <><label htmlFor="pa-month">Select Month</label><input id="pa-month" type="month" min="2000-01" max={getToday().slice(0, 7)} value={month} onChange={event => setMonth(event.target.value)} /></> : <><label htmlFor="pa-date">Select Date</label><input id="pa-date" type="date" max={getToday()} value={date} onChange={event => setDate(event.target.value)} /></>}</div>
                </div>
                {classError && <div className="pa-error" role="alert">Class filter: {classError}</div>}
                {error && <div className="pa-error" role="alert">{error}</div>}
                {loading && <div className="pa-empty"><RefreshCw size={30} className="pa-spin" /><p>Loading attendance reports...</p></div>}
                {dailyReport && !loading && <>
                    <div className="pa-section-title"><h3>Daily Attendance Overview</h3><span>{formatDate(dailyReport.attendanceDate)}</span></div>
                    <div className="pa-stats-grid">
                        <StatCard label="Total Students" value={dailyReport.overall.totalStudents} icon={<Users size={23} />} />
                        <StatCard label="Total Present" value={dailyReport.overall.present} color={COLORS.present} icon={<UserCheck size={23} />} />
                        <StatCard label="Total Absent" value={dailyReport.overall.absent} color={COLORS.absent} icon={<UserX size={23} />} />
                        <StatCard label="On Leave" value={dailyReport.overall.leave} color="#b68a18" icon={<CalendarDays size={23} />} />
                        <StatCard label="Total Boys" value={dailyReport.genderWise.boys.totalStudents} color={COLORS.boys} icon={<Users size={23} />} />
                        <StatCard label="Total Girls" value={dailyReport.genderWise.girls.totalStudents} color={COLORS.girls} icon={<Users size={23} />} />
                        <StatCard label="Boys Present" value={dailyReport.genderWise.boys.present} color={COLORS.boys} icon={<UserCheck size={23} />} />
                        <StatCard label="Girls Present" value={dailyReport.genderWise.girls.present} color={COLORS.girls} icon={<UserCheck size={23} />} />
                    </div>
                    <div className="pa-completion-card"><div className="pa-section-title"><h3><ClipboardCheck size={22} />Attendance Marking Completion</h3><strong>{dailyReport.attendanceCompletion.markingPercentage}%</strong></div><div className="pa-progress-track"><div style={{ width: `${dailyReport.attendanceCompletion.markingPercentage}%`, backgroundColor: COLORS.present }} /></div><p>{dailyReport.attendanceCompletion.markedStudents}{" marked · "}{dailyReport.attendanceCompletion.unmarkedStudents}{" unmarked"}</p></div>
                    <h3 className="pa-subheading">Gender-wise Attendance</h3>
                    <div className="pa-gender-grid"><GenderCard title="Boys" stats={dailyReport.genderWise.boys} color={COLORS.boys} /><GenderCard title="Girls" stats={dailyReport.genderWise.girls} color={COLORS.girls} />{dailyReport.genderWise.other.totalStudents > 0 && <GenderCard title="Other / Unspecified" stats={dailyReport.genderWise.other} color="#8064a2" />}</div>
                    <div className="pa-charts-grid"><AttendanceDistribution present={dailyReport.overall.present} absent={dailyReport.overall.absent} leave={dailyReport.overall.leave} unmarked={dailyReport.overall.unmarked} /><div className="pa-chart-card"><h3>Gender Comparison</h3><div className="pa-chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={dailyGenderChartData}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Bar dataKey="boys" name="Boys" fill={COLORS.boys} radius={[5, 5, 0, 0]} /><Bar dataKey="girls" name="Girls" fill={COLORS.girls} radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div></div></div>
                </>}
                {classReport && !loading && <>
                    <div className="pa-section-title"><h3>Class-wise Attendance</h3><span>{formatDate(classReport.attendanceDate)}</span></div>
                    <div className="pa-chart-card"><h3>Present Students by Class</h3>{classChartData.length === 0 ? <div className="pa-empty">No classes available.</div> : <div className="pa-chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={classChartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Bar dataKey="boys" name="Boys Present" fill={COLORS.boys} radius={[5, 5, 0, 0]} /><Bar dataKey="girls" name="Girls Present" fill={COLORS.girls} radius={[5, 5, 0, 0]} />{classChartData.some(item => item.other > 0) && <Bar dataKey="other" name="Other Present" fill="#8064a2" radius={[5, 5, 0, 0]} />}</BarChart></ResponsiveContainer></div>}</div>
                    <div className="pa-table-card"><h3>Class Attendance Details</h3><div className="pa-table-wrapper"><table className="pa-table"><thead><tr>{["Class", "Total", "Boys", "Girls", "Boys Present", "Girls Present", "Present", "Absent", "Leave", "Unmarked", "Attendance", "Completion"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{classReport.classes.map(item => <tr key={item.classId}><td><strong>{item.className} - {item.section}</strong></td><td>{item.overall.totalStudents}</td><td className="pa-blue">{item.genderWise.boys.totalStudents}</td><td className="pa-pink">{item.genderWise.girls.totalStudents}</td><td className="pa-blue">{item.genderWise.boys.present}</td><td className="pa-pink">{item.genderWise.girls.present}</td><td className="pa-green">{item.overall.present}</td><td className="pa-red">{item.overall.absent}</td><td className="pa-yellow">{item.overall.leave}</td><td>{item.overall.unmarked}</td><td>{formatPercentage(item.overall.attendancePercentage, item.overall.totalStudents)}</td><td>{formatPercentage(item.attendanceCompletion.markingPercentage, item.overall.totalStudents)}</td></tr>)}{classReport.classes.length === 0 && <tr><td colSpan={12}>No classes found.</td></tr>}</tbody></table></div><p className="pa-note">Overall totals include students with other or unspecified genders.</p></div>
                </>}
                {monthlyReport && !loading && <>
                    <h3 className="pa-subheading">Monthly Attendance Overview</h3>
                    <div className="pa-stats-grid">
                        <StatCard label="Current Total Students" value={monthlyReport.currentEnrollment.totalStudents} icon={<Users size={23} />} />
                        <StatCard label="Current Total Boys" value={monthlyReport.currentEnrollment.totalBoys} color={COLORS.boys} icon={<Users size={23} />} />
                        <StatCard label="Current Total Girls" value={monthlyReport.currentEnrollment.totalGirls} color={COLORS.girls} icon={<Users size={23} />} />
                        <StatCard label="Recorded Days" value={monthlyReport.recordedAttendanceDays} icon={<CalendarDays size={23} />} />
                        <StatCard label="Monthly Attendance" value={formatPercentage(monthlyReport.overall.attendancePercentage, monthlyReport.overall.totalRecords)} color={COLORS.present} icon={<TrendingUp size={23} />} />
                        <StatCard label="Boys Attendance" value={formatPercentage(monthlyReport.genderWise.boys.attendancePercentage, monthlyReport.genderWise.boys.totalRecords)} color={COLORS.boys} icon={<TrendingUp size={23} />} />
                        <StatCard label="Girls Attendance" value={formatPercentage(monthlyReport.genderWise.girls.attendancePercentage, monthlyReport.genderWise.girls.totalRecords)} color={COLORS.girls} icon={<TrendingUp size={23} />} />
                        <StatCard label="Present Records" value={monthlyReport.overall.present} color={COLORS.present} icon={<UserCheck size={23} />} description="Student-day entries" />
                    </div>
                    <p className="pa-note">Monthly percentages are based on recorded attendance entries only. Unmarked days are not counted as absences.</p><div className="pa-chart-card"><h3>Monthly attendance calendar</h3><p className="pa-note">Recorded attendance percentage by date. Grey means no records, not absence.</p><div className="pa-calendar">{Array.from({length: new Date(monthlyReport.year, monthlyReport.month, 0).getDate()}, (_, i) => { const day = i + 1; const key = `${monthlyReport.year}-${String(monthlyReport.month).padStart(2,"0")}-${String(day).padStart(2,"0")}`; const entry = monthlyReport.dailyTrends.find(item => item.date === key); const rate = entry && entry.overall.totalRecords > 0 ? entry.overall.attendancePercentage : null; return <div key={key} className="pa-calendar-day" data-level={rate === null ? "none" : rate >= 90 ? "high" : rate >= 75 ? "medium" : "low"} title={`${key}: ${rate === null ? "No records" : `${rate}%`}`}><strong>{day}</strong><span>{rate === null ? "—" : `${rate}%`}</span></div>; })}</div></div>
                    <div className="pa-chart-card"><h3>Daily Attendance Trends</h3>{monthlyChartData.length === 0 ? <div className="pa-empty">No attendance recorded for the selected month.</div> : <div className="pa-chart-area"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthlyChartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis domain={[0, 100]} unit="%" /><Tooltip /><Legend /><Line type="linear" dataKey="overall" name="Overall" stroke={COLORS.overall} strokeWidth={3} connectNulls={false} /><Line type="linear" dataKey="boys" name="Boys" stroke={COLORS.boys} strokeWidth={2} connectNulls={false} /><Line type="linear" dataKey="girls" name="Girls" stroke={COLORS.girls} strokeWidth={2} connectNulls={false} /></LineChart></ResponsiveContainer></div>}</div>
                    <div className="pa-charts-grid"><AttendanceDistribution present={monthlyReport.overall.present} absent={monthlyReport.overall.absent} leave={monthlyReport.overall.leave} /><div className="pa-chart-card"><h3>Monthly Highlights</h3><div className="pa-highlight"><span>Highest Recorded Attendance</span><strong className="pa-green">{monthlyReport.highestAttendanceDay ? `${monthlyReport.highestAttendanceDay.overall.attendancePercentage}%` : "N/A"}</strong><p>{monthlyReport.highestAttendanceDay ? formatDate(monthlyReport.highestAttendanceDay.date) : "No records"}</p></div><div className="pa-highlight"><span>Lowest Recorded Attendance</span><strong className="pa-red">{monthlyReport.lowestAttendanceDay ? `${monthlyReport.lowestAttendanceDay.overall.attendancePercentage}%` : "N/A"}</strong><p>{monthlyReport.lowestAttendanceDay ? formatDate(monthlyReport.lowestAttendanceDay.date) : "No records"}</p></div></div></div>
                    <div className="pa-table-card"><h3>Monthly Gender-wise Statistics</h3><div className="pa-table-wrapper"><table className="pa-table"><thead><tr>{["Gender", "Total Records", "Present", "Absent", "Leave", "Attendance"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{(["boys", "girls", "other"] as const).map(group => { const stats = monthlyReport.genderWise[group]; return <tr key={group}><td>{group === "boys" ? "Boys" : group === "girls" ? "Girls" : "Other / Unspecified"}</td><td>{stats.totalRecords}</td><td className="pa-green">{stats.present}</td><td className="pa-red">{stats.absent}</td><td className="pa-yellow">{stats.leave}</td><td>{formatPercentage(stats.attendancePercentage, stats.totalRecords)}</td></tr>; })}</tbody></table></div></div>
                </>}
            </>}
        </section>
    );
}
