import { test } from "node:test";
import assert from "node:assert/strict";
import { csvToTable, parseCsv, tableToCsv, CsvError } from "../lib/csv.ts";
import { introspect, keptColumns, typedRows } from "../lib/schema.ts";
import { synthesize } from "../lib/synth.ts";
import { fidelityReport, ksStatistic, tvd } from "../lib/fidelity.ts";
import { checkOutput } from "../lib/policy.ts";
import { createJob, transition, TransitionError } from "../lib/jobs.ts";
import { sha256Hex, isSha256 } from "../lib/digest.ts";
import { SAMPLE_DATASETS, exampleUploadTable } from "../lib/samples.ts";
import { TEMPLATES } from "../lib/templates.ts";
import { toCleanRoomColumns } from "../lib/catalog.ts";

test("csv parser handles quotes, escaped quotes and CRLF", () => {
  const grid = parseCsv('a,b\r\n"x, y","he said ""hi"""\r\n1,2\r\n');
  assert.deepEqual(grid, [["a", "b"], ["x, y", 'he said "hi"'], ["1", "2"]]);
});

test("csv round trips through tableToCsv", () => {
  const t = csvToTable('name,note\nA,"line, with comma"\nB,\n');
  assert.equal(t.rows[1].note, null);
  const again = csvToTable(tableToCsv(t));
  assert.deepEqual(again, t);
});

test("csv rejects ragged rows", () => {
  assert.throws(() => csvToTable("a,b\n1\n"), CsvError);
});

test("introspection withholds personal data and keeps analytic columns", () => {
  const schema = introspect(SAMPLE_DATASETS[0].build());
  const byName = Object.fromEntries(schema.columns.map((c) => [c.name, c]));
  assert.equal(byName.patient_id.withheld, true);
  assert.equal(byName.patient_name.withheld, true);
  assert.equal(byName.email.pii, "email");
  assert.equal(byName.age.kind, "numeric");
  assert.equal(byName.age.dtype, "integer");
  assert.equal(byName.hba1c.dtype, "float");
  assert.ok(byName.hba1c.nullFraction > 0.3);
  assert.equal(byName.diagnosis_group.kind, "categorical");
  assert.equal(byName.readmitted_30d.withheld, false);
});

test("phone numbers and business names are withheld in the loans sample", () => {
  const schema = introspect(SAMPLE_DATASETS[2].build());
  const byName = Object.fromEntries(schema.columns.map((c) => [c.name, c]));
  assert.equal(byName.phone.pii, "phone");
  assert.equal(byName.business_name.withheld, true);
  assert.equal(byName.loan_id.withheld, true);
});

test("ks statistic and tvd match hand-computed values", () => {
  assert.equal(ksStatistic([1, 2, 3, 4], [1, 2, 3, 4]), 0);
  assert.equal(ksStatistic([1, 2], [3, 4]), 1);
  assert.equal(ksStatistic([1, 2, 3, 4], [3, 4, 5, 6]), 0.5);
  assert.equal(tvd(["a", "a", "b", "b"], ["a", "a", "a", "a"]), 0.5);
  assert.equal(tvd(["a"], ["a"]), 0);
});

for (const sample of SAMPLE_DATASETS) {
  test(`synthetic preview for ${sample.id} is faithful and copies no raw rows`, () => {
    const table = sample.build();
    const schema = introspect(table);
    const raw = typedRows(table.rows, schema);
    const syn = synthesize(raw, schema, 1000, 3);
    assert.equal(syn.rows.length, 1000);
    const kept = keptColumns(schema).map((c) => c.name);
    assert.deepEqual(syn.columns, kept);
    for (const r of syn.rows) for (const k of Object.keys(r)) assert.ok(kept.includes(k), `leaked column ${k}`);
    const report = fidelityReport(raw, syn.rows, schema);
    assert.equal(report.exactCopies, 0);
    assert.ok(report.meanScore > 0.9, `mean score ${report.meanScore}`);
    assert.ok(report.correlationGap === null || report.correlationGap < 0.1, `corr gap ${report.correlationGap}`);
  });
}

test("synthesis is deterministic for a seed", () => {
  const table = exampleUploadTable();
  const schema = introspect(table);
  const raw = typedRows(table.rows, schema);
  assert.deepEqual(synthesize(raw, schema, 50, 9).rows, synthesize(raw, schema, 50, 9).rows);
});

test("output policy allows numeric models and blocks raw rows", () => {
  assert.equal(checkOutput({ weights: { age: 0.1, intercept: -2 }, metrics: { auc: 0.7 } }).ok, true);
  const rows = SAMPLE_DATASETS[0].build().rows.slice(0, 5);
  const bad = checkOutput({ weights: rows });
  assert.equal(bad.ok, false);
  assert.equal(checkOutput({ weights: new Array(300).fill(1) }).ok, false);
  assert.equal(checkOutput([1, 2]).ok, false);
  assert.equal(checkOutput({ "Maya.patel@example.com": 1 }).ok, false);
});

test("job state machine follows the escrow lifecycle", () => {
  let job = createJob({ id: "j1", datasetId: "d", datasetTitle: "D", target: "y", template: "logistic", digest: "a".repeat(64), amountUsd: 100, now: 1 });
  assert.equal(job.status, "PENDING_ESCROW");
  assert.equal(job.escrow.state, "held");
  job = transition(job, "PROVISIONING", "boot", 2);
  job = transition(job, "COMPUTING", "run", 3);
  job = transition(job, "SETTLED", "done", 4);
  assert.equal(job.escrow.state, "captured");
  assert.throws(() => transition(job, "COMPUTING", "again"), TransitionError);
  let failed = createJob({ id: "j2", datasetId: "d", datasetTitle: "D", target: "y", template: "x", digest: "b".repeat(64), amountUsd: 5 });
  failed = transition(failed, "FAILED", "attestation mismatch");
  assert.equal(failed.escrow.state, "voided");
  assert.equal(failed.error, "attestation mismatch");
});

test("sha256 digest is 64 hex characters", async () => {
  const d = await sha256Hex("abc");
  assert.equal(d, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.ok(isSha256(d));
});

test("starter algorithms run and produce policy-compliant output", () => {
  const sample = SAMPLE_DATASETS[0];
  const table = sample.build();
  const schema = introspect(table);
  const raw = typedRows(table.rows, schema);
  const syn = synthesize(raw, schema, 600, 5);
  const columns = toCleanRoomColumns(schema);
  const runTemplate = (code: string, target: string) =>
    new Function("rows", "columns", "params", "log", code + "\n;return train(rows, columns, params);")(syn.rows, columns, { target }, () => {});
  const logistic = runTemplate(TEMPLATES.find((t) => t.id === "logistic")!.code, "readmitted_30d");
  assert.equal(checkOutput(logistic).ok, true);
  assert.ok(logistic.metrics.auc > 0.6, `auc ${logistic.metrics.auc}`);
  const linear = runTemplate(TEMPLATES.find((t) => t.id === "linear")!.code, "length_of_stay_days");
  assert.equal(checkOutput(linear).ok, true);
  assert.ok(Number.isFinite(linear.metrics.rmse));
});
