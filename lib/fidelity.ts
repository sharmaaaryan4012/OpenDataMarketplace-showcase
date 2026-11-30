import type { Row } from "./csv.ts";
import { pearson } from "./linalg.ts";

function ranks(xs: number[]): number[] {
  const idx = xs.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(xs.length);
  let k = 0;
  while (k < idx.length) {
    let j = k;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[k][0]) j++;
    for (let t = k; t <= j; t++) r[idx[t][1]] = (k + j) / 2;
    k = j + 1;
  }
  return r;
}

// Spearman rank correlation.
export const spearman = (x: number[], y: number[]) => pearson(ranks(x), ranks(y));
import { keptColumns, type SchemaLayout } from "./schema.ts";

export interface ColumnFidelity {
  name: string;
  metric: "ks" | "tvd";
  distance: number; // KS D statistic or total variation distance, 0 is identical
  score: number; // 1 - distance
}

export interface FidelityReport {
  columns: ColumnFidelity[];
  meanScore: number;
  numericScore: number | null;
  categoricalScore: number | null;
  correlationGap: number | null; // mean absolute difference of pairwise Spearman rank correlation
  exactCopies: number;
}

// Two-sample Kolmogorov-Smirnov statistic D = sup |F_a(x) - F_b(x)|.
export function ksStatistic(a: number[], b: number[]): number {
  if (!a.length || !b.length) return 1;
  const x = [...a].sort((p, q) => p - q);
  const y = [...b].sort((p, q) => p - q);
  let i = 0;
  let j = 0;
  let d = 0;
  while (i < x.length && j < y.length) {
    const v = Math.min(x[i], y[j]);
    while (i < x.length && x[i] <= v) i++;
    while (j < y.length && y[j] <= v) j++;
    d = Math.max(d, Math.abs(i / x.length - j / y.length));
  }
  return d;
}

// Total variation distance between two categorical distributions.
export function tvd(a: (string | null)[], b: (string | null)[]): number {
  if (!a.length || !b.length) return 1;
  const pa = new Map<string, number>();
  const pb = new Map<string, number>();
  for (const v of a) pa.set(String(v), (pa.get(String(v)) ?? 0) + 1 / a.length);
  for (const v of b) pb.set(String(v), (pb.get(String(v)) ?? 0) + 1 / b.length);
  let s = 0;
  for (const k of new Set([...pa.keys(), ...pb.keys()])) s += Math.abs((pa.get(k) ?? 0) - (pb.get(k) ?? 0));
  return s / 2;
}

function nums(rows: Row[], c: string): number[] {
  return rows.map((r) => r[c]).filter((v): v is number => typeof v === "number");
}

function avg(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function fidelityReport(raw: Row[], synthetic: Row[], schema: SchemaLayout): FidelityReport {
  const cols = keptColumns(schema);
  const columns: ColumnFidelity[] = cols.map((c) => {
    if (c.kind === "numeric") {
      const d = ksStatistic(nums(raw, c.name), nums(synthetic, c.name));
      return { name: c.name, metric: "ks", distance: d, score: 1 - d };
    }
    const d = tvd(
      raw.map((r) => (r[c.name] === null ? null : String(r[c.name]))),
      synthetic.map((r) => (r[c.name] === null ? null : String(r[c.name]))),
    );
    return { name: c.name, metric: "tvd", distance: d, score: 1 - d };
  });

  const numeric = cols.filter((c) => c.kind === "numeric").map((c) => c.name);
  const gaps: number[] = [];
  for (let i = 0; i < numeric.length; i++) {
    for (let j = i + 1; j < numeric.length; j++) {
      const pairRaw = raw.filter((r) => typeof r[numeric[i]] === "number" && typeof r[numeric[j]] === "number");
      const pairSyn = synthetic.filter((r) => typeof r[numeric[i]] === "number" && typeof r[numeric[j]] === "number");
      if (pairRaw.length < 3 || pairSyn.length < 3) continue;
      const rr = spearman(pairRaw.map((r) => r[numeric[i]] as number), pairRaw.map((r) => r[numeric[j]] as number));
      const rs = spearman(pairSyn.map((r) => r[numeric[i]] as number), pairSyn.map((r) => r[numeric[j]] as number));
      gaps.push(Math.abs(rr - rs));
    }
  }

  const names = cols.map((c) => c.name);
  const key = (r: Row) => names.map((n) => String(r[n] ?? "")).join("\u0001");
  const rawKeys = new Set(raw.map(key));
  const exactCopies = synthetic.filter((r) => rawKeys.has(key(r))).length;

  return {
    columns,
    meanScore: avg(columns.map((c) => c.score)) ?? 0,
    numericScore: avg(columns.filter((c) => c.metric === "ks").map((c) => c.score)),
    categoricalScore: avg(columns.filter((c) => c.metric === "tvd").map((c) => c.score)),
    correlationGap: avg(gaps),
    exactCopies,
  };
}
