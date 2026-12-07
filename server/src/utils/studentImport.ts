import { readSheet } from "read-excel-file/node";
import { parse } from "csv-parse/sync";
import { studentFields } from "./studentForm.js";

export class StudentImportError extends Error {}

export const maxImportRows = 500;
export const csvType = "text/csv";
export const excelType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface SheetRow {
  number: number;
  cells: string[];
}

export async function readStudentImport(data: Buffer, type: string) {
  let header: SheetRow;
  let rows: SheetRow[];

  if (type === csvType) {
    const parsed = parse(data, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      max_record_size: 32 * 1024,
      info: true,
    }) as unknown as { record: string[]; info: { lines: number } }[];
    const [first, ...rest] = parsed.map(({ record, info }) =>
      ({ cells: record, number: info.lines }));
    header = first;
    rows = rest;
  } else {
    const sheet = await readSheet(data, 1);
    if (sheet.length > maxImportRows + 1) {
      throw new StudentImportError("Upload at most " + maxImportRows + " student rows.");
    }
    [header, ...rows] = sheet.map((row, index) => ({
      number: index + 1,
      cells: row.map(cell => cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? "").trim()),
    }));
  }

  const columns = header?.cells.map(cell => cell.trim()) ?? [];
  const allowed = new Set<string>(studentFields.map(field => field.key));
  if (columns.length === 0 || columns.some(column => !allowed.has(column)) ||
      new Set(columns).size !== columns.length) {
    throw new StudentImportError("Use the column headers from the CSV template, with each column listed once.");
  }

  const missing = studentFields.filter(field => "required" in field && !columns.includes(field.key));
  if (missing.length) throw new StudentImportError("Missing columns: " + missing.map(field => field.key).join(", "));

  rows = rows.filter(row => row.cells.some(cell => cell.trim()));
  if (!rows.length || rows.length > maxImportRows) {
    throw new StudentImportError("Upload between 1 and " + maxImportRows + " student rows.");
  }

  return rows.map(row => ({
    number: row.number,
    values: Object.fromEntries(columns.map((key, index) => [key, row.cells[index]?.trim() ?? ""])),
    error: row.cells.slice(columns.length).some(cell => cell.trim()) ? "Values appear beyond the header columns." : undefined,
  }));
}
