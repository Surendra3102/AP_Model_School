import "./ClassManagement.css";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  School,
  Layers,
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  X,
  Save
} from "lucide-react";

import { apiRequest } from "../services/api";

interface SchoolClass {
  id: number;
  className: string;
  section: string;
}

interface ClassesResponse {
  success: boolean;
  totalClasses: number;
  classes: SchoolClass[];
}

interface ClassForm {
  className: string;
  section: string;
}

interface MessageResponse {
  success: boolean;
  message: string;
}

const initialForm: ClassForm = {
  className: "",
  section: ""
};

function ClassManagement() {

  const [classes, setClasses] = useState<SchoolClass[]>([]);

  const [form, setForm] =
    useState<ClassForm>(initialForm);

  const [editingId, setEditingId] =
    useState<number | null>(null);

  const [view, setView] = useState<"cards" | "table">("cards");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);

  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");


  // FETCH ALL CLASSES

  const fetchClasses = async () => {

    setLoading(true);
    setError("");

    try {

      const data = await apiRequest<ClassesResponse>(
        "/principal/classes"
      );

      setClasses(data.classes);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve classes."
      );

    } finally {
      setLoading(false);
    }
  };


  // LOAD DATA WHEN COMPONENT MOUNTS

  useEffect(() => {
    void fetchClasses();
  }, []);


  // CREATE OR UPDATE CLASS

  const handleSubmit = async (
    e: FormEvent<HTMLFormElement>
  ) => {

    e.preventDefault();

    setError("");
    setSuccess("");

    if (!form.className.trim() || !form.section.trim()) {

      setError("Class name and section are required.");
      return;
    }

    setSubmitting(true);

    try {

      const isEditing = editingId !== null;

      const endpoint = isEditing
        ? `/principal/classes/${editingId}`
        : "/principal/classes";

      const data = await apiRequest<MessageResponse>(
        endpoint,
        {
          method: isEditing ? "PUT" : "POST",
          body: JSON.stringify({
            className: form.className.trim(),
            section: form.section.trim().toUpperCase()
          })
        }
      );

      setSuccess(data.message);

      setForm(initialForm);
      setEditingId(null);

      await fetchClasses();

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save class."
      );

    } finally {
      setSubmitting(false);
    }
  };


  // EDIT CLASS

  const handleEdit = (item: SchoolClass) => {

    setEditingId(item.id);
    document.getElementById("className")?.focus();

    setForm({
      className: item.className,
      section: item.section
    });

    setError("");
    setSuccess("");
  };


  // CANCEL EDITING

  const handleCancel = () => {

    setEditingId(null);
    setForm(initialForm);

    setError("");
    setSuccess("");
  };


  // DELETE CLASS

  const handleDelete = async (item: SchoolClass) => {

    const confirmed = window.confirm(
      `Are you sure you want to delete ${item.className} - Section ${item.section}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setSubmitting(true);

    try {

      const data = await apiRequest<MessageResponse>(
        `/principal/classes/${item.id}`,
        {
          method: "DELETE"
        }
      );

      if (editingId === item.id) {
        setEditingId(null);
        setForm(initialForm);
      }

      setSuccess(data.message);

      await fetchClasses();

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete class."
      );

    } finally {
      setSubmitting(false);
    }
  };


  // SEARCH FILTER

  const filteredClasses = classes.filter((item) => {

    const searchValue = search.trim().toLowerCase();

    return `${item.className} ${item.section}`
      .toLowerCase()
      .includes(searchValue);
  });


  // CALCULATE UNIQUE CLASS NAMES

  const totalGrades = new Set(
    classes.map((item) => item.className)
  ).size;


  return (

    <section className="acm-container">

      <div className="acm-heading">

        <h1>Class Management</h1>

        <p>Manage school classes and sections.</p>

      </div>


      {/* STATISTICS */}

      <div className="acm-stats">

        <article className="acm-stat-card">

          <School size={32} />

          <div>
            <p>Total Grades</p>
            <h2>{totalGrades}</h2>
          </div>

        </article>

        <article className="acm-stat-card">

          <Layers size={32} />

          <div>
            <p>Total Sections</p>
            <h2>{classes.length}</h2>
          </div>

        </article>

      </div>


      {/* SUCCESS AND ERROR MESSAGES */}

      {success && (
        <div className="acm-success" role="status">
          {success}
        </div>
      )}

      {error && (
        <div className="acm-error" role="alert">
          {error}
        </div>
      )}


      {/* CREATE AND UPDATE FORM */}

      <div className="acm-panel">

        <h2>
          {editingId !== null
            ? "Update Class"
            : "Create New Class"}
        </h2>

        <form onSubmit={handleSubmit}>

          <div className="acm-form-grid">

            <div className="acm-form-group">

              <label htmlFor="className">
                Class Name
              </label>

              <input
                id="className"
                type="text"
                placeholder="Example: Class 6"
                value={form.className}
                maxLength={50}
                required
                onChange={(e) =>
                  setForm({
                    ...form,
                    className: e.target.value
                  })
                }
              />

            </div>

            <div className="acm-form-group">

              <label htmlFor="section">
                Section
              </label>

              <input
                id="section"
                type="text"
                placeholder="Example: A"
                value={form.section}
                maxLength={20}
                required
                onChange={(e) =>
                  setForm({
                    ...form,
                    section: e.target.value
                  })
                }
              />

            </div>

          </div>

          <div className="acm-form-actions">

            <button
              type="submit"
              className="acm-primary-btn"
              disabled={submitting}
            >

              {editingId !== null
                ? <Save size={18} />
                : <Plus size={18} />}

              {submitting
                ? "Processing..."
                : editingId !== null
                  ? "Update Class"
                  : "Create Class"}

            </button>

            {editingId !== null && (

              <button
                type="button"
                className="acm-secondary-btn"
                onClick={handleCancel}
                disabled={submitting}
              >
                <X size={18} />
                Cancel
              </button>

            )}

          </div>

        </form>

      </div>


      {/* CLASS LIST */}

      <div className="acm-panel">

        <div className="acm-table-header">

          <h2>Registered Classes</h2>

          <button
            type="button"
            className="acm-secondary-btn"
            onClick={fetchClasses}
            disabled={loading || submitting}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

        </div>


        {/* SEARCH */}

        <div className="acm-search">

          <Search size={20} />

          <input
            type="search"
            placeholder="Search classes or sections..."
            aria-label="Search classes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

        </div>


        <div className="acm-switch"><button type="button" aria-pressed={view === "cards"} onClick={() => setView("cards")}>Cards</button><button type="button" aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button></div>

        {loading ? (

          <p className="acm-empty">
            Loading classes...
          </p>

        ) : filteredClasses.length === 0 ? (

          <p className="acm-empty">
            No classes found.
          </p>

        ) : view === "cards" ? <div className="acm-cards">{filteredClasses.map(item => <article className="acm-tile" key={item.id}><School size={28}/><h3>{item.className}</h3><p>Section {item.section}</p><div className="acm-row-actions"><button type="button" disabled={submitting} onClick={() => handleEdit(item)}><Pencil size={16}/> Edit</button><button type="button" disabled={submitting} onClick={() => void handleDelete(item)}><Trash2 size={16}/> Delete</button></div></article>)}</div> : (
          <div className="acm-table-wrapper">

            <table className="acm-table">

              <thead>
                <tr>
                  <th>ID</th>
                  <th>Class Name</th>
                  <th>Section</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {filteredClasses.map((item) => (

                  <tr key={item.id}>

                    <td>{item.id}</td>

                    <td>{item.className}</td>

                    <td>
                      <span className="acm-section-badge">
                        {item.section}
                      </span>
                    </td>

                    <td>

                      <div className="acm-row-actions">

                        <button
                          type="button"
                          className="acm-edit-btn"
                          title="Edit class"
                          aria-label={`Edit ${item.className} ${item.section}`}
                          disabled={submitting}
                          onClick={() => handleEdit(item)}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          className="acm-delete-btn"
                          title="Delete class"
                          aria-label={`Delete ${item.className} ${item.section}`}
                          disabled={submitting}
                          onClick={() => handleDelete(item)}
                        >
                          <Trash2 size={17} />
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </section>
  );
}

export default ClassManagement;
