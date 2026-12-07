import { useState, useEffect, useCallback, type FormEvent } from "react";
import { GraduationCap, School, Plus, Search, Pencil, Trash2, RefreshCw, X, Save, ChevronLeft, ChevronRight, Files, Eye, LayoutGrid, List, Download } from "lucide-react";
import "./StudentManagement.css";
import { apiRequest } from "../services/api";
import { StudentImport, type StudentFormDefinition } from "./StudentImport";

type StudentForm = Record<string, string>;
interface Student {
  id: number; admissionNumber: string; fullName: string;
  gender: string | null; dateOfBirth: string | null; classId: number | null;
  className: string | null; section: string | null; createdAt: string | null;
  fatherName: string | null; motherName: string | null; parentPhone: string | null;
  alternatePhone: string | null; address: string | null; district: string | null; pinCode: string | null;
}
interface SchoolClass { id: number; className: string; section: string }
interface Pagination { currentPage: number; pageSize: number; totalPages: number; totalRecords: number; hasNextPage: boolean; hasPreviousPage: boolean }
interface StudentsResponse { success: boolean; totalStudents: number; students: Student[]; pagination: Pagination }
interface ClassesResponse { success: boolean; totalClasses: number; classes: SchoolClass[] }
interface MessageResponse { success: boolean; message: string }
const initialForm: StudentForm = {};
const initialPagination: Pagination = { currentPage: 1, pageSize: 10, totalPages: 0, totalRecords: 0, hasNextPage: false, hasPreviousPage: false };

function studentQuery(page: number, limit: number, sort: string, search: string, classId: string, gender: string) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit), sort });
  if (search) params.set("search", search);
  if (classId) params.set("classId", classId);
  if (gender) params.set("gender", gender);
  return params;
}

function StudentManagement() {
  const [view, setView] = useState<"table" | "cards">("table");
  const [selected, setSelected] = useState<number[]>([]);
  const [profile, setProfile] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [definition, setDefinition] = useState<StudentFormDefinition | null>(null);
  const [definitionError, setDefinitionError] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [form, setForm] = useState<StudentForm>(initialForm);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingAdmission, setEditingAdmission] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);
  const [loading, setLoading] = useState(true);
  const [classesLoading, setClassesLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [classError, setClassError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchClasses = useCallback((signal?: AbortSignal) => {
    return apiRequest<ClassesResponse>("/principal/classes", { signal })
      .then(data => { if (!signal?.aborted) setClasses(data.classes); })
      .catch(error => {
        if (!signal?.aborted) setClassError(error instanceof Error ? error.message : "Unable to load classes.");
      })
      .finally(() => { if (!signal?.aborted) setClassesLoading(false); });
  }, []);

  const fetchDefinition = useCallback((signal?: AbortSignal) => {
    return apiRequest<StudentFormDefinition>("/principal/students/form", { signal })
      .then(data => { if (!signal?.aborted) setDefinition(data); })
      .catch(error => {
        if (!signal?.aborted) setDefinitionError(error instanceof Error ? error.message : "Unable to load the student form.");
      });
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void fetchClasses(controller.signal);
    void fetchDefinition(controller.signal);
    return () => controller.abort();
  }, [fetchClasses, fetchDefinition]);
  useEffect(() => {
    const timer = window.setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 500);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const controller = new AbortController();
    const fetchStudents = async () => {
      try {
        setLoading(true); setError("");
        const params = studentQuery(page, limit, sort, debouncedSearch, classFilter, genderFilter);
        const data = await apiRequest<StudentsResponse>(`/principal/students?${params}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, data.pagination.totalPages);
        if (page > lastPage) { setPage(lastPage); return; }
        setStudents(data.students); setPagination(data.pagination); setSelected([]);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Unable to retrieve students.");
        setStudents([]); setPagination(initialPagination);
      } finally { if (!controller.signal.aborted) setLoading(false); }
    };
    void fetchStudents();
    return () => controller.abort();
  }, [page, limit, sort, debouncedSearch, classFilter, genderFilter, refreshKey]);

  const refreshStudents = () => setRefreshKey(previous => previous + 1);
  const resetForm = () => { setForm(initialForm); setEditingId(null); setEditingAdmission(""); setShowForm(false); };
  const handleAddStudent = () => { setForm(initialForm); setEditingId(null); setEditingAdmission(""); setError(""); setSuccess(""); setShowForm(true); };
  const change = (key: keyof StudentForm, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  const clearFilters = () => { setSearch(""); setDebouncedSearch(""); setClassFilter(""); setGenderFilter(""); setSort("newest"); setPage(1); };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(""); setSuccess("");
    if (!definition) return;
    try {
      setSubmitting(true);
      const payload = Object.fromEntries(definition.fields.map(field => [field.key, form[field.key]?.trim() ?? ""]));
      const isEditing = editingId !== null;
      const data = await apiRequest<MessageResponse>(isEditing ? `/principal/students/${editingId}` : "/principal/students", { method: isEditing ? "PUT" : "POST", body: JSON.stringify(payload) });
      setSuccess(data.message); resetForm();
      if (!isEditing) clearFilters();
      refreshStudents();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save student."); }
    finally { setSubmitting(false); }
  };
  const handleEdit = (student: Student) => {
    setProfile(null); setEditingId(student.id); setEditingAdmission(student.admissionNumber);
    const profileValues = new Map(Object.entries(student));
    setForm(Object.fromEntries((definition?.fields ?? []).map(field => [
      field.key, String(profileValues.get(field.key) ?? ""),
    ])));
    setError(""); setSuccess(""); setShowForm(true);
  };
  const handleDelete = async (student: Student) => {
    if (deletingId !== null) return;
    setDeleteTarget(null);
    try {
      setDeletingId(student.id); setError(""); setSuccess("");
      const data = await apiRequest<MessageResponse>(`/principal/students/${student.id}`, { method: "DELETE" });
      setProfile(null); setSuccess(data.message); if (editingId === student.id) resetForm(); refreshStudents();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to delete student."); }
    finally { setDeletingId(null); }
  };
  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const headers = ["Admission Number", "Full Name", "Gender", "Date of Birth", "Class", "Section", "Parent Phone"];
      const rows = [headers.map(value => ({ value, fontWeight: "bold" as const }))];
      const records: (string | null)[][] = [];
      const seen = new Set<number>();
      let reportPage = 1;
      let lastPage = 1;

      do {
        const params = studentQuery(reportPage, 100, sort, search.trim(), classFilter, genderFilter);
        const data = await apiRequest<StudentsResponse>(`/principal/students?${params}`);
        if (reportPage === 1) lastPage = data.pagination.totalPages;
        for (const student of data.students) {
          if (seen.has(student.id)) continue;
          seen.add(student.id);
          records.push([
            student.admissionNumber, student.fullName, student.gender, student.dateOfBirth,
            student.className, student.section, student.parentPhone,
          ]);
        }
        reportPage++;
      } while (reportPage <= lastPage);

      if (records.length === 0) {
        setExportError("No students match the current filters.");
        return;
      }

      await writeExcelFile([...rows, ...records], {
        sheet: "Students",
        columns: [20, 32, 12, 17, 16, 12, 19].map(width => ({ width })),
      }).toFile("student-directory.xlsx");
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Unable to download the student report.");
    } finally {
      setExporting(false);
    }
  };

  const firstRecord = students.length ? (pagination.currentPage - 1) * pagination.pageSize + 1 : 0;
  const lastRecord = students.length ? firstRecord + students.length - 1 : 0;

  return (
    <section className="sm-container sm-modern">
      <div className="sm-hero"><span>AP MODEL SCHOOL / ENROLLMENT</span><h2>Student directory</h2><p>Manage enrollment, student profiles and guardian information.</p></div>
      <div className="sm-stats-grid">
        <article className="sm-stat-card"><div className="sm-stat-icon"><GraduationCap size={25} /></div><div><p>Matching Students</p><h2>{pagination.totalRecords}</h2></div></article>
        <article className="sm-stat-card"><div className="sm-stat-icon"><School size={25} /></div><div><p>Class Sections</p><h2>{classes.length}</h2></div></article>
        <article className="sm-stat-card"><div className="sm-stat-icon"><Files size={25} /></div><div><p>Current Page</p><h2>{pagination.totalPages === 0 ? 0 : pagination.currentPage}</h2></div></article>
      </div>
      <div className="sm-toolbar">
        <div><h2>Student Directory</h2><p>Register and manage school students.</p></div>
        <div className="sm-toolbar-actions">
          <button className="sm-secondary-btn" onClick={() => {
            refreshStudents();
            setClassesLoading(true);
            setClassError("");
            setDefinitionError("");
            void fetchClasses();
            void fetchDefinition();
          }} disabled={loading || classesLoading || submitting}><RefreshCw size={17} />Refresh</button>
          <button className="sm-secondary-btn" onClick={handleExport} disabled={exporting}>
            <Download size={17} />{exporting ? "Preparing Report..." : "Download Excel Report"}
          </button>
          <button className="sm-secondary-btn" onClick={() => setShowImport(open => !open)} disabled={!definition}>{showImport ? "Close Import" : "Import Excel / CSV"}</button>
          <button className="sm-primary-btn" onClick={showForm ? resetForm : handleAddStudent} disabled={submitting || !definition}>{showForm ? <X size={18} /> : <Plus size={18} />}{showForm ? "Close Form" : "Register Student"}</button>
        </div>
      </div>
      {error && <div className="sm-error" role="alert">{error}</div>}
      {classError && <div className="sm-error" role="alert">{classError}</div>}
      {success && <div className="sm-success" role="status">{success}</div>}
      {exportError && <div className="sm-error" role="alert">{exportError}</div>}
      {definitionError && <div className="sm-error" role="alert">{definitionError}</div>}
      {definition && <div hidden={!showImport}>
        <StudentImport definition={definition} classes={classes}
          onImported={message => { setSuccess(message); clearFilters(); refreshStudents(); }} />
      </div>}
      {showForm && definition && <div className="sm-form-card">
        <h3>{editingId !== null ? "Edit Student" : "Register New Student"}</h3>
        <p>Enter the student information below.</p>
        <form onSubmit={handleSubmit}>
          {definition.groups.map(group => (
            <div key={group.key}>
              <h3>{group.label}</h3>
              <div className="sm-form-grid">
                {group.key === "student" && <div className="sm-form-group">
                  <label htmlFor="admissionNumber">Admission Number</label>
                  <input id="admissionNumber" value={editingAdmission} placeholder="Automatically generated" readOnly />
                </div>}
                {definition.fields.filter(field => field.group === group.key).map(field => {
                  const options = field.source === "classes"
                    ? classes.map(item => ({ value: String(item.id), label: item.className + " - " + item.section }))
                    : (field.options ?? []).map(value => ({ value, label: value }));
                  const props = {
                    id: field.key,
                    value: form[field.key] ?? "",
                    required: field.required,
                    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
                      change(field.key, event.target.value),
                  };
                  return <div key={field.key} className="sm-form-group">
                    <label htmlFor={field.key}>{field.label}{field.required ? " *" : ""}</label>
                    {field.type === "select" ? (
                      <select {...props} disabled={field.source === "classes" && classesLoading}>
                        <option value="">{field.source === "classes" && classesLoading ? "Loading classes..." : "Select " + field.label}</option>
                        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    ) : (
                      <input {...props} type={field.type} min={field.min} max={field.max}
                        maxLength={field.maxLength} pattern={field.pattern} inputMode={field.inputMode} />
                    )}
                  </div>;
                })}
              </div>
            </div>
          ))}
          <div className="sm-form-actions"><button type="button" className="sm-secondary-btn" onClick={resetForm} disabled={submitting}>Cancel</button><button type="submit" className="sm-primary-btn" disabled={submitting || classesLoading || classes.length === 0}><Save size={17} />{submitting ? "Saving..." : editingId !== null ? "Update Student" : "Register Student"}</button></div>
        </form>
      </div>}
      <div className="sm-filter-card">
        <div className="sm-search"><Search size={19} /><input type="search" aria-label="Search students" placeholder="Search name or admission number..." value={search} onChange={e => setSearch(e.target.value)} /></div>
        <div className="sm-filters">
          <select aria-label="Filter by class" value={classFilter} onChange={e => { setClassFilter(e.target.value); setPage(1); }}><option value="">All Classes</option>{classes.map(item => <option key={item.id} value={item.id}>{item.className} - {item.section}</option>)}</select>
          <select aria-label="Filter by gender" value={genderFilter} onChange={e => { setGenderFilter(e.target.value); setPage(1); }}><option value="">All Genders</option><option>Male</option><option>Female</option><option>Other</option></select>
          <select aria-label="Sort students" value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest First</option><option value="oldest">Oldest First</option><option value="name_asc">Name A-Z</option><option value="name_desc">Name Z-A</option><option value="admission_asc">Admission No. Ascending</option><option value="admission_desc">Admission No. Descending</option></select>
          <button className="sm-secondary-btn" onClick={clearFilters}><X size={16} />Clear Filters</button>
        </div>
      </div>
      <div className="sm-table-card">
        <div className="sm-table-heading"><div><h3>Registered Students</h3><span>{pagination.totalRecords} records · {selected.length} selected on this page</span></div><div className="sm-row-actions"><button className="sm-secondary-btn" aria-pressed={view === "table"} onClick={() => setView("table")}><List size={17}/> Table</button><button className="sm-secondary-btn" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid size={17}/> Cards</button></div></div>
        {loading ? <div className="sm-skeleton" role="status" aria-label="Loading students">{Array.from({length:5},(_,i)=><div key={i}/>)}</div> : students.length === 0 ? <div className="sm-empty"><GraduationCap size={42} /><h3>No Students Found</h3><p>{error ? "Refresh to try again." : "Register a student or change your filters."}</p></div> : <div className={`sm-table-wrapper ${view === "cards" ? "sm-card-view" : ""}`}><table className="sm-table">
          <thead><tr><th><input type="checkbox" aria-label="Select current page" checked={students.length > 0 && students.every(s => selected.includes(s.id))} onChange={e => setSelected(e.target.checked ? students.map(s=>s.id) : [])}/></th><th>Admission No.</th><th>Full Name</th><th>Gender</th><th>Date of Birth</th><th>Class</th><th>Section</th><th>Parent Phone</th><th>Actions</th></tr></thead>
          <tbody>{students.map(student => <tr key={student.id}>
            <td data-label="Select"><input type="checkbox" aria-label={`Select ${student.fullName}`} checked={selected.includes(student.id)} onChange={e => setSelected(old => e.target.checked ? [...old, student.id] : old.filter(id=>id!==student.id))}/></td><td data-label="Admission">{student.admissionNumber}</td><td data-label="Student" className="sm-student-name">{student.fullName}</td><td data-label="Gender">{student.gender || "-"}</td><td data-label="Birth date">{student.dateOfBirth || "-"}</td><td data-label="Class">{student.className || "Unassigned"}</td><td data-label="Section">{student.section || "-"}</td><td data-label="Parent phone">{student.parentPhone || "-"}</td>
            <td data-label="Actions"><div className="sm-row-actions"><button className="sm-edit-btn" aria-label={`View ${student.fullName}`} onClick={()=>setProfile(student)}><Eye size={17}/></button><button className="sm-edit-btn" title="Edit student" aria-label={`Edit ${student.fullName}`} disabled={!definition || submitting || deletingId !== null} onClick={() => handleEdit(student)}><Pencil size={17} /></button><button className="sm-delete-btn" title="Delete student" aria-label={`Delete ${student.fullName}`} disabled={deletingId !== null || submitting} onClick={() => setDeleteTarget(student)}>{deletingId === student.id ? "..." : <Trash2 size={17} />}</button></div></td>
          </tr>)}</tbody>
        </table></div>}
        <div className="sm-pagination"><p>Showing {firstRecord} - {lastRecord} of {pagination.totalRecords} students</p><div className="sm-pagination-controls">
          <select aria-label="Records per page" value={limit} onChange={e => { setLimit(Number(e.target.value)); setPage(1); }}><option value={5}>5 / page</option><option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option></select>
          <button className="sm-secondary-btn" aria-label="Previous page" disabled={loading || !pagination.hasPreviousPage} onClick={() => setPage(previous => Math.max(1, previous - 1))}><ChevronLeft size={17} /></button>
          <span className="sm-page-number">{pagination.totalPages === 0 ? 0 : pagination.currentPage} / {pagination.totalPages}</span>
          <button className="sm-secondary-btn" aria-label="Next page" disabled={loading || !pagination.hasNextPage} onClick={() => setPage(previous => previous + 1)}><ChevronRight size={17} /></button>
        </div></div>
      </div>
      {profile && <div className="sm-detail-panel" role="region" aria-label="Student profile"><div className="sm-table-heading"><h3>{profile.fullName}</h3><button className="sm-secondary-btn" onClick={()=>setProfile(null)}><X size={17}/> Close</button></div><dl>{Object.entries({Admission:profile.admissionNumber,Gender:profile.gender,"Date of birth":profile.dateOfBirth,Class:profile.className,Section:profile.section,Father:profile.fatherName,Mother:profile.motherName,Phone:profile.parentPhone,"Alternate phone":profile.alternatePhone,Address:profile.address,District:profile.district,PIN:profile.pinCode}).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl><button className="sm-primary-btn" disabled={!definition || submitting || deletingId !== null} onClick={()=>{handleEdit(profile);setProfile(null);}}>Edit student</button></div>}
      {deleteTarget && <div className="sm-confirm" role="alert"><h3>Delete {deleteTarget.fullName}?</h3><p>This requests permanent deletion of the student record.</p><div className="sm-row-actions"><button className="sm-secondary-btn" onClick={()=>setDeleteTarget(null)}>Cancel</button><button className="sm-danger" disabled={deletingId !== null || submitting} onClick={()=>void handleDelete(deleteTarget)}>Delete student</button></div></div>}
    </section>
  );
}
export default StudentManagement;
