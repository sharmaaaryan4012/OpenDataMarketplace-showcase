import type { Row } from "./csv.ts";
import { cholesky, correlationMatrix } from "./linalg.ts";
import { mulberry32, normal, normCdf, normInv, type Rng } from "./random.ts";
import { keptColumns, type ColumnSchema, type SchemaLayout } from "./schema.ts";

// Gaussian copula synthesizer.
//
// Each kept column is mapped to normal scores through its empirical CDF,
// the correlation between those scores is estimated, and new rows are drawn
// from a multivariate normal and mapped back through each column's inverse
// empirical CDF. Marginals and pairwise dependence carry over; individual
// rows do not. Any generated row identical to a raw row is discarded.

interface Marginal {
  col: ColumnSchema;
  sorted?: number[]; // numeric
  discrete?: boolean;
  bands?: { value: string | null; lo: number; hi: number }[]; // categorical
}

export interface SynthesisResult {
  columns: string[];
  rows: Row[];
  copiesRemoved: number;
  model: "gaussian-copula";
  seed: number;
}

function buildMarginal(col: ColumnSchema, rows: Row[]): Marginal {
  if (col.kind === "numeric") {
    const vals = rows.map((r) => r[col.name]).filter((v): v is number => typeof v === "number").sort((a, b) => a - b);
    const distinct = new Set(vals).size;
    return { col, sorted: vals, discrete: col.dtype === "integer" && distinct <= 24 };
  }
  const counts = new Map<string | null, number>();
  for (const r of rows) {
    const v = r[col.name] === null ? null : String(r[col.name]);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const n = rows.length;
  let acc = 0;
  const bands = ordered.map(([value, c]) => {
    const lo = acc / n;
    acc += c;
    return { value, lo, hi: acc / n };
  });
  return { col, bands };
}

function toScores(m: Marginal, rows: Row[], rng: Rng): number[] {
  const n = rows.length;
  if (m.sorted) {
    // Average rank for ties, random u for missing values.
    const idx = rows.map((r, i) => ({ v: r[m.col.name], i }));
    const present = idx.filter((x) => typeof x.v === "number") as { v: number; i: number }[];
    present.sort((a, b) => a.v - b.v);
    const u = new Array<number>(n);
    let k = 0;
    while (k < present.length) {
      let j = k;
      while (j + 1 < present.length && present[j + 1].v === present[k].v) j++;
      const rank = (k + j) / 2 + 1;
      for (let t = k; t <= j; t++) u[present[t].i] = (rank - 0.5) / present.length;
      k = j + 1;
    }
    for (let i = 0; i < n; i++) if (u[i] === undefined) u[i] = rng();
    return u.map(normInv);
  }
  const bandOf = new Map(m.bands!.map((b) => [b.value, b]));
  return rows.map((r) => {
    const b = bandOf.get(r[m.col.name] === null ? null : String(r[m.col.name]))!;
    return normInv(b.lo + (b.hi - b.lo) * (0.05 + 0.9 * rng()));
  });
}

function fromScore(m: Marginal, z: number, rng: Rng): string | number | null {
  const u = normCdf(z);
  if (m.sorted) {
    const col = m.col;
    if (rng() < col.nullFraction) return null;
    const s = m.sorted;
    if (!s.length) return null;
    if (m.discrete) return s[Math.min(s.length - 1, Math.floor(u * s.length))];
    const pos = u * (s.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(s.length - 1, lo + 1);
    const v = s[lo] + (s[hi] - s[lo]) * (pos - lo);
    if (col.dtype === "integer") return Math.round(v);
    const p = 10 ** (col.decimals ?? 2);
    return Math.round(v * p) / p;
  }
  for (const b of m.bands!) if (u < b.hi) return b.value;
  return m.bands![m.bands!.length - 1].value;
}

function rowKey(row: Row, cols: string[]): string {
  return cols.map((c) => String(row[c] ?? "")).join("\u0001");
}

export function synthesize(rawRows: Row[], schema: SchemaLayout, count: number, seed = 7): SynthesisResult {
  const cols = keptColumns(schema);
  const names = cols.map((c) => c.name);
  if (!cols.length || !rawRows.length) return { columns: names, rows: [], copiesRemoved: 0, model: "gaussian-copula", seed };
  const rng = mulberry32(seed);
  const marginals = cols.map((c) => buildMarginal(c, rawRows));
  const scores = marginals.map((m) => toScores(m, rawRows, rng));
  const l = cholesky(correlationMatrix(scores));
  const rawKeys = new Set(rawRows.map((r) => rowKey(r, names)));
  const out: Row[] = [];
  let copiesRemoved = 0;
  let attempts = 0;
  const k = cols.length;
  while (out.length < count && attempts < count * 20) {
    attempts++;
    const eps = Array.from({ length: k }, () => normal(rng));
    const row: Row = {};
    for (let i = 0; i < k; i++) {
      let z = 0;
      for (let j = 0; j <= i; j++) z += l[i][j] * eps[j];
      row[names[i]] = fromScore(marginals[i], z, rng);
    }
    if (rawKeys.has(rowKey(row, names))) {
      copiesRemoved++;
      continue;
    }
    out.push(row);
  }
  return { columns: names, rows: out, copiesRemoved, model: "gaussian-copula", seed };
}
