const phonePattern = "[6-9][0-9]{9}";

interface StudentField {
  key: string;
  label: string;
  group: "student" | "guardian";
  type: "text" | "tel" | "select" | "date";
  required?: boolean;
  maxLength?: number;
  pattern?: string;
  options?: string[];
  source?: "classes";
  inputMode?: "numeric";
  min?: string;
}

export const studentFields = [
  { key: "fullName", label: "Full Name", group: "student", type: "text", required: true, maxLength: 150 },
  { key: "gender", label: "Gender", group: "student", type: "select", required: true, options: ["Male", "Female", "Other"] },
  { key: "dateOfBirth", label: "Date of Birth", group: "student", type: "date", required: true, min: "1000-01-01" },
  { key: "classId", label: "Class and Section", group: "student", type: "select", required: true, source: "classes" },
  { key: "fatherName", label: "Father's Name", group: "guardian", type: "text", maxLength: 150 },
  { key: "motherName", label: "Mother's Name", group: "guardian", type: "text", maxLength: 150 },
  { key: "parentPhone", label: "Parent Phone", group: "guardian", type: "tel", required: true, maxLength: 10, pattern: phonePattern, inputMode: "numeric" },
  { key: "alternatePhone", label: "Alternative Phone", group: "guardian", type: "tel", maxLength: 10, pattern: phonePattern, inputMode: "numeric" },
  { key: "address", label: "Residential Address", group: "guardian", type: "text", required: true, maxLength: 2000 },
  { key: "district", label: "District", group: "guardian", type: "text", maxLength: 100 },
  { key: "pinCode", label: "PIN Code", group: "guardian", type: "text", maxLength: 6, pattern: "[1-9][0-9]{5}", inputMode: "numeric" },
] as const satisfies readonly StudentField[];

export const studentGroups = [
  { key: "student", label: "Student Information" },
  { key: "guardian", label: "Parent / Guardian Information" },
];

export function schoolDate() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

type StudentKey = typeof studentFields[number]["key"];
export type StudentValues = Record<StudentKey, string | null> & { classId: string };

export function validateStudent(input: unknown):
  { values: StudentValues; error?: never } | { error: string; values?: never } {
  const record = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const values = {} as StudentValues;

  for (const field of studentFields as readonly (StudentField & { key: StudentKey })[]) {
    const raw = Object.hasOwnProperty.call(record, field.key) ? record[field.key] : undefined;
    if (field.key === "classId") {
      const classId = typeof raw === "string" || typeof raw === "number" ? Number(raw) : NaN;
      if (!Number.isSafeInteger(classId) || classId <= 0) return { error: "Select a valid class." };
      values.classId = String(classId);
      continue;
    }

    if (raw != null && typeof raw !== "string") return { error: field.label + " must be text." };
    const value = raw?.trim() || "";
    if (field.required && !value) return { error: field.label + " is required." };
    if (value && (
      (field.maxLength && value.length > field.maxLength) ||
      (field.options && !field.options.includes(value)) ||
      (field.pattern && !new RegExp("^" + field.pattern + "$").test(value))
    )) {
      return { error: "Enter a valid " + field.label.toLowerCase() + "." };
    }

    if (field.type === "date") {
      const date = new Date(value + "T00:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          Number.isNaN(date.getTime()) ||
          date.toISOString().slice(0, 10) !== value ||
          value < (field.min ?? "") || value > schoolDate()) {
        return { error: "Enter a valid date of birth." };
      }
    }
    values[field.key] = value || null;
  }
  return { values };
}
