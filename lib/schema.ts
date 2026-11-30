import type { Cell, Row, Table } from "./csv.ts";

export type ColumnKind = "numeric" | "categorical" | "identifier";
export type PiiKind = "email" | "phone" | "ssn" | "person_name" | "record_id" | "free_text";

export interface Level {
  value: string;
  count: number;
}

export interface ColumnSchema {
  name: string;
  kind: ColumnKind;
  dtype: "integer" | "float" | "string";
  nonNull: number;
  nullFraction: number;
  distinct: number;
  min?: number;
  max?: number;
  mean?: number;
  std?: number;
  decimals?: number;
  levels?: Level[];
  pii?: PiiKind;
  withheld: boolean;
  reason?: string;
}

export interface SchemaLayout {
  rowCount: number;
  columns: ColumnSchema[];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{7,}$/;
const SSN = /^\d{3}-\d{2}-\d{4}$/;
const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
const ID_NAME = /(^id$|_id$|^id_|uuid|guid|_key$|^key$)/i;
const PERSON_NAME = /(^|_)(name|full_?name|first_?name|last_?name|surname|cardholder|owner)(_|$)/i;

function share(values: string[], re: RegExp): number {
  if (!values.length) return 0;
  return values.filter((v) => re.test(v)).length / values.length;
}

function decimalsOf(v: string): number {
  const i = v.indexOf(".");
  return i < 0 ? 0 : Math.min(4, v.length - i - 1);
}

export function introspectColumn(name: string, raw: Cell[]): ColumnSchema {
  const values = raw.filter((v) => v !== null && v !== "").map((v) => String(v));
  const n = raw.length;
  const nonNull = values.length;
  const distinctSet = new Set(values);
  const distinct = distinctSet.size;
  const uniqueRatio = nonNull ? distinct / nonNull : 0;
  const base = { name, nonNull, nullFraction: n ? 1 - nonNull / n : 0, distinct };

  const withheld = (pii: PiiKind, reason: string): ColumnSchema => ({
    ...base,
    kind: "identifier",
    dtype: share(values, NUMBER) > 0.95 ? "integer" : "string",
    pii,
    withheld: true,
    reason,
  });

  if (share(values, EMAIL) > 0.8) return withheld("email", "Looks like email addresses");
  if (share(values, SSN) > 0.8) return withheld("ssn", "Looks like national ID numbers");
  if (ID_NAME.test(name) && uniqueRatio > 0.9) return withheld("record_id", "Unique per row, so it identifies records");

  const numericShare = share(values, NUMBER);
  if (numericShare > 0.95 && nonNull > 0) {
    const nums = values.filter((v) => NUMBER.test(v)).map(Number);
    const isInt = values.every((v) => !v.includes(".") && !/[eE]/.test(v));
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (const x of nums) {
      if (x < min) min = x;
      if (x > max) max = x;
      sum += x;
    }
    const mean = sum / nums.length;
    const variance = nums.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, nums.length - 1);
    return {
      ...base,
      kind: "numeric",
      dtype: isInt ? "integer" : "float",
      min,
      max,
      mean,
      std: Math.sqrt(variance),
      decimals: isInt ? 0 : Math.max(...values.slice(0, 500).map(decimalsOf)),
      withheld: false,
    };
  }

  if (share(values, PHONE) > 0.8 && values.some((v) => v.replace(/\D/g, "").length >= 7)) {
    return withheld("phone", "Looks like phone numbers");
  }
  if (PERSON_NAME.test(name) && (uniqueRatio > 0.3 || distinct > 20)) return withheld("person_name", "Column name and values look like personal names");
  if (uniqueRatio > 0.5 && distinct > 50) return withheld("free_text", "Too many distinct values to preview safely");

  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const levels = [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  return { ...base, kind: "categorical", dtype: "string", levels, withheld: false };
}

export function introspect(table: Table): SchemaLayout {
  return {
    rowCount: table.rows.length,
    columns: table.columns.map((c) => introspectColumn(c, table.rows.map((r) => r[c]))),
  };
}

// Coerces string cells into numbers for numeric columns, so raw and
// synthetic rows share one representation.
export function typedRows(rows: Row[], schema: SchemaLayout): Row[] {
  const numeric = schema.columns.filter((c) => c.kind === "numeric").map((c) => c.name);
  return rows.map((r) => {
    const out: Row = { ...r };
    for (const c of numeric) {
      const v = r[c];
      out[c] = v === null || v === "" ? null : Number(v);
    }
    return out;
  });
}

export function keptColumns(schema: SchemaLayout): ColumnSchema[] {
  return schema.columns.filter((c) => !c.withheld && c.kind !== "identifier");
}
