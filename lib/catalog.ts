import type { Row, Table } from "./csv.ts";
import { fidelityReport, type FidelityReport } from "./fidelity.ts";
import { SAMPLE_DATASETS, type SampleDataset } from "./samples.ts";
import { keptColumns, typedRows, type SchemaLayout } from "./schema.ts";
import { synthesize } from "./synth.ts";
import type { CleanRoomColumn } from "./cleanroom.ts";

export const PREVIEW_ROWS = 1000;

// What the broker knows about a dataset. It never holds raw rows: those stay
// with the provider (here, in this browser's storage).
export interface Listing {
  id: string;
  source: "sample" | "yours";
  title: string;
  provider: string;
  domain: string;
  summary: string;
  suggestedTarget: string;
  priceUsd: number;
  createdAt: number;
  schema: SchemaLayout;
  preview: { columns: string[]; rows: Row[]; copiesRemoved: number; model: string; seed: number };
  fidelity: FidelityReport;
}

export function buildPreview(rawTable: Table, schema: SchemaLayout, seed = 7) {
  const raw = typedRows(rawTable.rows, schema);
  const count = Math.min(PREVIEW_ROWS, raw.length);
  const syn = synthesize(raw, schema, count, seed);
  const fidelity = fidelityReport(raw, syn.rows, schema);
  return { raw, preview: syn, fidelity };
}

export function toCleanRoomColumns(schema: SchemaLayout): CleanRoomColumn[] {
  return keptColumns(schema).map((c) =>
    c.kind === "numeric"
      ? { name: c.name, kind: "numeric" as const }
      : { name: c.name, kind: "categorical" as const, levels: (c.levels ?? []).map((l) => l.value) },
  );
}

// Strip withheld columns from raw rows before they go to the clean room.
export function projectRows(rows: Row[], schema: SchemaLayout): Row[] {
  const names = keptColumns(schema).map((c) => c.name);
  return rows.map((r) => Object.fromEntries(names.map((n) => [n, r[n] ?? null])));
}

export interface SampleBundle {
  listing: Listing;
  raw: Row[];
}

export function buildSample(sample: SampleDataset, introspectFn: (t: Table) => SchemaLayout): SampleBundle {
  const table = sample.build();
  const schema = introspectFn(table);
  const { raw, preview, fidelity } = buildPreview(table, schema, 7);
  return {
    raw,
    listing: {
      id: sample.id,
      source: "sample",
      title: sample.title,
      provider: sample.provider,
      domain: sample.domain,
      summary: sample.summary,
      suggestedTarget: sample.suggestedTarget,
      priceUsd: sample.priceUsd,
      createdAt: 0,
      schema,
      preview,
      fidelity,
    },
  };
}

export const SAMPLE_IDS = SAMPLE_DATASETS.map((s) => s.id);
