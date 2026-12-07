import "./StaffMyStudents.css";
import { useEffect, useState } from "react";
import { School, Users, Search, RefreshCw } from "lucide-react";
import { apiRequest } from "../services/api";

interface AssignedClass { id: number; className: string; section: string; totalStudents: number; }
interface Student { id: number; admissionNumber: string; fullName: string; gender: string | null; classId: number; }
interface ClassesResponse { success: boolean; totalClasses: number; classes: AssignedClass[]; }
interface StudentsResponse { success: boolean; totalStudents: number; students: Student[]; }
interface Props { initialClassId?: number; }

export default function StaffMyStudents({ initialClassId }: Props) {
  const [classes, setClasses] = useState<AssignedClass[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [gender, setGender] = useState("");
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loading, setLoading] = useState(false);
  const [classError, setClassError] = useState("");
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const selectionKey = `${selectedClass}:${refreshKey}`;

  useEffect(() => {
    const controller = new AbortController();
    setLoadingClasses(true);
    setClassError("");
    setClasses([]);
    setSelectedClass("");
    setStudents([]);
    setLoadedKey("");
    const load = async () => {
      try {
        const data = await apiRequest<ClassesResponse>("/staff/classes", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setClasses(data.classes);
        const preferred = data.classes.find(item => item.id === initialClassId);
        setSelectedClass(String((preferred ?? data.classes[0])?.id ?? ""));
      } catch (err) {
        if (!controller.signal.aborted) setClassError(err instanceof Error ? err.message : "Unable to load classes.");
      } finally {
        if (!controller.signal.aborted) setLoadingClasses(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [initialClassId, refreshKey]);

  useEffect(() => {
    if (!selectedClass || loadingClasses) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setStudents([]);
    setLoadedKey("");
    const load = async () => {
      try {
        const data = await apiRequest<StudentsResponse>(`/staff/classes/${selectedClass}/students`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setStudents(data.students);
        setLoadedKey(`${selectedClass}:${refreshKey}`);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load students.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [selectedClass, loadingClasses, refreshKey]);

  const ready = !loadingClasses && !loading && loadedKey === selectionKey && Boolean(selectedClass);
  const activeStudents = ready ? students : [];
  const query = search.trim().toLowerCase();
  const filtered = activeStudents.filter(student =>
    (student.fullName.toLowerCase().includes(query) || student.admissionNumber.toLowerCase().includes(query)) &&
    (!gender || student.gender?.toLowerCase() === gender.toLowerCase())
  );
  const currentClass = classes.find(item => String(item.id) === selectedClass);

  return (
    <section className="ams-container">
      <div className="ams-heading"><div><h2>My Students</h2><p>View students in your assigned classes.</p></div><button type="button" className="ams-refresh" disabled={loadingClasses || (loading && Boolean(selectedClass))} onClick={() => { setError(""); setRefreshKey(v => v + 1); }}><RefreshCw size={17} /> Refresh</button></div>
      {classError && <div className="ams-error" role="alert">{classError}</div>}
      {!loadingClasses && error && selectedClass && <div className="ams-error" role="alert">{error}</div>}
      <div className="ams-filter-card">
        <div className="ams-field"><label htmlFor="sms-class"><School size={17} /> Assigned Class</label><select id="sms-class" value={selectedClass} disabled={loadingClasses || classes.length === 0} onChange={e => { setSelectedClass(e.target.value); setSearch(""); setGender(""); setError(""); }}><option value="">Select class</option>{classes.map(item => <option key={item.id} value={item.id}>{item.className} - {item.section}</option>)}</select></div>
        <div className="ams-field"><label htmlFor="sms-gender">Gender</label><select id="sms-gender" value={gender} onChange={e => setGender(e.target.value)}><option value="">All Genders</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select></div>
      </div>
      <div className="ams-stats-grid">
        <div className="ams-stat-card"><Users size={24} /><p>Total Students</p><h3>{ready ? activeStudents.length : "—"}</h3></div>
        <div className="ams-stat-card"><Users size={24} /><p>Boys</p><h3>{ready ? activeStudents.filter(s => s.gender?.toLowerCase() === "male").length : "—"}</h3></div>
        <div className="ams-stat-card"><Users size={24} /><p>Girls</p><h3>{ready ? activeStudents.filter(s => s.gender?.toLowerCase() === "female").length : "—"}</h3></div>
      </div>
      <div className="ams-table-card">
        <div className="ams-table-header"><div><h3>Student Directory</h3><p>{currentClass ? `${currentClass.className} - ${currentClass.section}` : "Select an assigned class"} · {filtered.length} matching students</p></div></div>
        <div className="ams-search"><Search size={18} /><input type="search" aria-label="Search students" placeholder="Search name or admission number..." value={search} onChange={e => setSearch(e.target.value)} /></div>
        {loadingClasses || (loading && selectedClass) ? <div className="ams-empty"><RefreshCw size={30} className="ams-spin" /><p>Loading students...</p></div> : classError || (error && selectedClass) ? <div className="ams-empty"><p>Click Refresh to try again.</p></div> : classes.length === 0 ? <div className="ams-empty"><School size={42} /><h3>No assigned classes</h3><p>Contact the Principal for class assignments.</p></div> : !ready ? <div className="ams-empty"><p>Select a class to load students.</p></div> : filtered.length === 0 ? <div className="ams-empty"><Users size={35} /><p>No matching students found.</p></div> : <><div className="ams-cards">{filtered.map(student => <article className="ams-tile" key={student.id}><Users size={22}/><h3>{student.fullName}</h3><p>{student.admissionNumber}</p><p>{student.gender || "—"} · {currentClass?.className} - {currentClass?.section}</p></article>)}</div><div className="ams-table-wrapper"><table className="ams-table"><thead><tr><th>S.No</th><th>Admission No.</th><th>Student Name</th><th>Gender</th><th>Class</th><th>Section</th></tr></thead><tbody>{filtered.map((student, index) => <tr key={student.id}><td>{index + 1}</td><td>{student.admissionNumber}</td><td><strong>{student.fullName}</strong></td><td>{student.gender || "—"}</td><td>{currentClass?.className || "—"}</td><td>{currentClass?.section || "—"}</td></tr>)}</tbody></table></div></>}
      </div>
    </section>
  );
}
