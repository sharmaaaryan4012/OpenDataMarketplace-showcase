"use client";

import type { Listing } from "@/lib/catalog";
import { tableToCsv, type Row } from "@/lib/csv";
import type { FidelityReport } from "@/lib/fidelity";
import type { JobStatus } from "@/lib/jobs";
import type { ColumnSchema, SchemaLayout } from "@/lib/schema";

export function fmtNum(v: number | undefined, digits = 2) {
  if (v === undefined || !Number.isFinite(v)) return "";
  if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString();
  return Number(v.toFixed(digits)).toString();
}

export function describeColumn(c: ColumnSchema) {
  if (c.kind === "numeric") return `${fmtNum(c.min)} to ${fmtNum(c.max)}, mean ${fmtNum(c.mean)}`;
  if (c.kind === "categorical") {
    const top = (c.levels ?? []).slice(0, 4).map((l) => l.value);
    const more = (c.levels?.length ?? 0) - top.length;
    return `${top.join(", ")}${more > 0 ? `, +${more} more` : ""}`;
  }
  return c.reason ?? "Withheld";
}

export function SchemaTable({
  schema,
  editable,
  onToggle,
}: {
  schema: SchemaLayout;
  editable?: boolean;
  onToggle?: (name: string, withheld: boolean) => void;
}) {
  return (
    <div className="overflow-x-auto rounded border border-line">
      <table className="table min-w-[36rem]">
        <thead>
          <tr>
            <th scope="col">Column</th>
            <th scope="col">Type</th>
            <th scope="col">Profile</th>
            <th scope="col">Missing</th>
            <th scope="col">In preview</th>
          </tr>
        </thead>
        <tbody>
          {schema.columns.map((c) => {
            const locked = c.kind === "identifier";
            return (
              <tr key={c.name}>
                <td className="font-mono text-[0.8rem]">{c.name}</td>
                <td className="whitespace-nowrap text-muted">{c.kind === "identifier" ? "identifier" : `${c.kind}, ${c.dtype}`}</td>
                <td className="text-muted">
                  {c.withheld && c.kind !== "identifier" ? <span className="text-warn">{c.reason ?? "Withheld by provider"}. </span> : null}
                  {c.kind === "identifier" ? <span className="text-warn">{c.reason}</span> : describeColumn(c)}
                </td>
                <td className="whitespace-nowrap font-mono text-xs tabular-nums text-muted">{(c.nullFraction * 100).toFixed(0)}%</td>
                <td className="whitespace-nowrap">
                  {editable && !locked ? (
                    <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[var(--accent)]"
                        checked={!c.withheld}
                        onChange={(e) => onToggle?.(c.name, !e.target.checked)}
                      />
                      {c.withheld ? "Withheld" : "Included"}
                    </label>
                  ) : c.withheld ? (
                    <span className="chip text-warn">withheld</span>
                  ) : (
                    <span className="chip text-ok">included</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function FidelitySummary({ fidelity, copiesRemoved, rows }: { fidelity: FidelityReport; copiesRemoved: number; rows: number }) {
  const items = [
    { label: "Mean fidelity", value: fidelity.meanScore.toFixed(3) },
    { label: "Numeric (1 - KS)", value: fidelity.numericScore === null ? "n/a" : fidelity.numericScore.toFixed(3) },
    { label: "Categorical (1 - TVD)", value: fidelity.categoricalScore === null ? "n/a" : fidelity.categoricalScore.toFixed(3) },
    { label: "Rank correlation gap", value: fidelity.correlationGap === null ? "n/a" : fidelity.correlationGap.toFixed(3) },
    { label: "Preview rows", value: rows.toLocaleString() },
    { label: "Raw duplicates dropped", value: copiesRemoved.toLocaleString() },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-3">
      {items.map((i) => (
        <div key={i.label} className="bg-surface p-3">
          <dt className="eyebrow">{i.label}</dt>
          <dd className="mt-1 font-mono text-lg tabular-nums">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FidelityColumns({ fidelity }: { fidelity: FidelityReport }) {
  return (
    <div className="overflow-x-auto rounded border border-line">
      <table className="table min-w-[28rem]">
        <thead>
          <tr>
            <th scope="col">Column</th>
            <th scope="col">Metric</th>
            <th scope="col">Distance</th>
            <th scope="col">Fidelity</th>
          </tr>
        </thead>
        <tbody>
          {fidelity.columns.map((c) => (
            <tr key={c.name}>
              <td className="font-mono text-[0.8rem]">{c.name}</td>
              <td className="text-muted">{c.metric === "ks" ? "Kolmogorov-Smirnov" : "Total variation"}</td>
              <td className="font-mono text-xs tabular-nums text-muted">{c.distance.toFixed(3)}</td>
              <td>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-20 bg-surface-2" aria-hidden>
                    <span className="block h-full bg-accent" style={{ width: `${Math.max(0, c.score) * 100}%` }} />
                  </span>
                  <span className="font-mono text-xs tabular-nums">{c.score.toFixed(3)}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PreviewTable({ columns, rows, limit = 12 }: { columns: string[]; rows: Row[]; limit?: number }) {
  return (
    <div className="max-h-[22rem] overflow-auto rounded border border-line">
      <table className="table">
        <thead className="sticky top-0 bg-surface">
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c} className="whitespace-nowrap font-mono text-xs tabular-nums">
                  {r[c] === null || r[c] === undefined ? <span className="text-muted">null</span> : String(r[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function downloadPreview(listing: Listing) {
  const csv = tableToCsv({ columns: listing.preview.columns, rows: listing.preview.rows });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${listing.id}-synthetic-preview.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STATUS_COLOR: Record<JobStatus, string> = {
  PENDING_ESCROW: "text-hold",
  PROVISIONING: "text-hold",
  COMPUTING: "text-accent",
  SETTLED: "text-ok",
  FAILED: "text-warn",
};

export function StatusChip({ status }: { status: JobStatus }) {
  return <span className={`chip ${STATUS_COLOR[status]}`}>{status}</span>;
}

export function Notice({ tone, children }: { tone: "ok" | "error" | "info"; children: React.ReactNode }) {
  const cls = tone === "ok" ? "border-ok text-ok" : tone === "error" ? "border-warn text-warn" : "border-line-strong text-muted";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded border px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

export function Skeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton h-10 w-full" />
      ))}
    </div>
  );
}
