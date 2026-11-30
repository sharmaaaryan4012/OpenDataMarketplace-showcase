export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export interface Table {
  columns: string[];
  rows: Row[];
}

// RFC 4180 style parser: quoted fields, escaped quotes, CRLF or LF.
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      out.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    out.push(row);
  }
  return out.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

export class CsvError extends Error {}

export function csvToTable(text: string): Table {
  const grid = parseCsv(text);
  if (grid.length < 2) throw new CsvError("The file needs a header row and at least one data row.");
  const header = grid[0].map((h, i) => h.trim() || `column_${i + 1}`);
  const seen = new Set<string>();
  const columns = header.map((h) => {
    let name = h;
    let k = 2;
    while (seen.has(name)) name = `${h}_${k++}`;
    seen.add(name);
    return name;
  });
  const rows: Row[] = [];
  for (let r = 1; r < grid.length; r++) {
    const line = grid[r];
    if (line.length !== columns.length) {
      throw new CsvError(`Row ${r + 1} has ${line.length} fields but the header has ${columns.length}.`);
    }
    const row: Row = {};
    columns.forEach((c, i) => {
      const v = line[i].trim();
      row[c] = v === "" ? null : v;
    });
    rows.push(row);
  }
  return { columns, rows };
}

function escapeCell(v: Cell): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function tableToCsv(table: Table): string {
  const lines = [table.columns.map(escapeCell).join(",")];
  for (const row of table.rows) lines.push(table.columns.map((c) => escapeCell(row[c])).join(","));
  return lines.join("\n") + "\n";
}
