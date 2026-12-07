import "./StaffMyClasses.css";
import { useEffect, useState } from "react";
import { School, Users, RefreshCw, ArrowRight } from "lucide-react";
import { apiRequest } from "../services/api";

interface AssignedClass {
  id: number;
  className: string;
  section: string;
  totalStudents: number;
}
interface ClassesResponse {
  success: boolean;
  totalClasses: number;
  classes: AssignedClass[];
}
interface Props {
  onViewStudents: (classId: number) => void;
}

export default function StaffMyClasses({ onViewStudents }: Props) {
  const [classes, setClasses] = useState<AssignedClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setClasses([]);
    const load = async () => {
      try {
        const data = await apiRequest<ClassesResponse>("/staff/classes", {
          signal: controller.signal
        });
        if (!controller.signal.aborted) setClasses(data.classes);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load assigned classes.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [refreshKey]);

  const totalStudents = classes.reduce((sum, item) => sum + Number(item.totalStudents), 0);

  return (
    <section className="amc-container">
      <div className="amc-heading">
        <div><h2>My Classes</h2><p>View classes assigned to your account.</p></div>
        <button type="button" className="amc-refresh" disabled={loading} onClick={() => setRefreshKey(v => v + 1)}><RefreshCw size={17} /> Refresh</button>
      </div>
      {error && <div className="amc-error" role="alert">{error}</div>}
      <div className="amc-stats-grid">
        <div className="amc-stat-card"><School size={24} /><p>Assigned Classes</p><h3>{loading || error ? "—" : classes.length}</h3></div>
        <div className="amc-stat-card"><Users size={24} /><p>Total Students</p><h3>{loading || error ? "—" : totalStudents}</h3></div>
      </div>
      <div className="amc-table-card">
        <div className="amc-table-header"><div><h3>Assigned Class Directory</h3><p>View students in your assigned classes.</p></div></div>
        {loading ? <div className="amc-empty"><RefreshCw size={30} className="amc-spin" /><p>Loading classes...</p></div> : error ? <div className="amc-empty"><p>Click Refresh to try again.</p></div> : classes.length === 0 ? <div className="amc-empty"><School size={42} /><h3>No assigned classes</h3><p>Contact the Principal to assign a class to your account.</p></div> : (
          <div className="amc-cards">{classes.map(item => <article key={item.id} className="amc-tile"><School size={28}/><h3>{item.className} - {item.section}</h3><p><Users size={17}/> {item.totalStudents} students</p><button type="button" className="amc-refresh" onClick={() => onViewStudents(item.id)}>View Students <ArrowRight size={16}/></button></article>)}</div>
        )}
      </div>
    </section>
  );
}
