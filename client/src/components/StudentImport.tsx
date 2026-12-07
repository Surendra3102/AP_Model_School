import { useState, type FormEvent } from "react";
import { apiRequest, ApiRequestError } from "../services/api";

export interface StudentField {
  key: string;
  label: string;
  group: string;
  type: "text" | "tel" | "select" | "date";
  required?: boolean;
  maxLength?: number;
  min?: string;
  max?: string;
  pattern?: string;
  inputMode?: "numeric";
  options?: string[];
  source?: "classes";
}

export interface StudentFormDefinition {
  fields: StudentField[];
  groups: { key: string; label: string }[];
  maxImportRows: number;
}

interface ImportProps {
  definition: StudentFormDefinition;
  classes: { id: number; className: string; section: string }[];
  onImported: (message: string) => void;
}

export function StudentImport({ definition, classes, onImported }: ImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([]);
  const columns = definition.fields.map(field => field.key);

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([columns.join(",") + "\r\n"], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "student-import-template.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    const form = event.currentTarget;
    setMessage("");
    setErrors([]);
    const name = file.name.toLowerCase();
    const type = name.endsWith(".csv") ? "text/csv" :
      name.endsWith(".xlsx") ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "";
    if (!type || file.size > 1024 * 1024 || file.size === 0) {
      setMessage("Choose a non-empty CSV or XLSX file up to 1 MB.");
      return;
    }

    setBusy(true);
    try {
      const response = await apiRequest<{ message: string }>("/principal/students/import", {
        method: "POST",
        headers: { "Content-Type": type },
        body: file,
      });
      form.reset();
      setFile(null);
      onImported(response.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to import students.");
      if (error instanceof ApiRequestError) setErrors(error.rowErrors);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sm-form-card">
      <h3>Bulk Import Students</h3>
      <p>Upload a CSV or the first worksheet of an XLSX workbook with up to {definition.maxImportRows} students and a 1 MB file limit. Use YYYY-MM-DD for dates in CSV files.</p>
      <button type="button" className="sm-secondary-btn" onClick={downloadTemplate}>Download CSV Template</button>
      {classes.length > 0 && (
        <details>
          <summary>Class IDs for the classId column</summary>
          <ul>{classes.map(item => <li key={item.id}>{item.id} ? {item.className} - {item.section}</li>)}</ul>
        </details>
      )}
      <form onSubmit={upload}>
        <div className="sm-form-group">
          <label htmlFor="student-import-file">Spreadsheet</label>
          <input id="student-import-file" type="file" accept=".csv,.xlsx" required disabled={busy}
            onChange={event => { setFile(event.target.files?.[0] ?? null); setMessage(""); setErrors([]); }} />
        </div>
        <div className="sm-form-actions">
          <button className="sm-primary-btn" type="submit" disabled={!file || busy}>{busy ? "Importing..." : "Import Students"}</button>
        </div>
      </form>
      {message && <div className="sm-error" role="alert">
        {message}
        {errors.length > 0 && <ul>{errors.map(item => <li key={item.row}>Row {item.row} ? {item.message}</li>)}</ul>}
      </div>}
    </div>
  );
}
