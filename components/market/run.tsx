"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { projectRows, toCleanRoomColumns, type Listing } from "@/lib/catalog";
import { runInCleanRoom, type CleanRoomEvent, type CleanRoomOutcome } from "@/lib/cleanroom";
import { sha256Hex } from "@/lib/digest";
import { addEvent, createJob, transition, type Job } from "@/lib/jobs";
import { OUTPUT_LIMITS } from "@/lib/policy";
import { keptColumns, type ColumnSchema } from "@/lib/schema";
import { TEMPLATES } from "@/lib/templates";
import { useMarket } from "./marketplace";
import { JobCard } from "./jobs";
import { Notice, Skeleton } from "./shared";

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const newJobId = () => `job-${Date.now().toString(36)}`;

function targetsFor(cols: ColumnSchema[], kind: "binary" | "numeric" | "any") {
  if (kind === "binary") return cols.filter((c) => c.kind === "numeric" && c.distinct === 2);
  if (kind === "numeric") return cols.filter((c) => c.kind === "numeric");
  return cols;
}

interface LocalTest {
  running: boolean;
  logs: string[];
  outcome?: CleanRoomOutcome;
}

export function RunView() {
  const { listings, selectedId, select, getRaw, saveJob } = useMarket();
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [code, setCode] = useState(TEMPLATES[0].code);
  const [target, setTarget] = useState("");
  const [digest, setDigest] = useState("");
  const [tamper, setTamper] = useState(false);
  const [test, setTest] = useState<LocalTest | null>(null);
  const [active, setActive] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const listing: Listing | undefined = listings?.find((l) => l.id === selectedId) ?? listings?.[0];
  const template = TEMPLATES.find((t) => t.id === templateId)!;
  const kept = useMemo(() => (listing ? keptColumns(listing.schema) : []), [listing]);
  const targets = targetsFor(kept, template.targetKind);
  const effectiveTarget = targets.some((c) => c.name === target)
    ? target
    : (targets.find((c) => c.name === listing?.suggestedTarget)?.name ?? targets[0]?.name ?? "");

  useEffect(() => {
    let live = true;
    void sha256Hex(code).then((d) => live && setDigest(d));
    return () => {
      live = false;
    };
  }, [code]);

  if (!listings || !listing) return <Skeleton lines={6} />;

  const pickTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    setTemplateId(id);
    setCode(t.code);
    setTest(null);
  };

  const testOnPreview = async () => {
    if (running.current) return;
    running.current = true;
    setError(null);
    const logs: string[] = [];
    setTest({ running: true, logs });
    const push = (line: string) => {
      logs.push(line);
      setTest({ running: true, logs: [...logs] });
    };
    const outcome = await runInCleanRoom({
      code,
      expectedDigest: await sha256Hex(code),
      rows: listing.preview.rows,
      columns: toCleanRoomColumns(listing.schema),
      params: { target: effectiveTarget },
      onEvent: (e) => {
        const line = describe(e, listing.preview.rows.length);
        if (line) push(line);
      },
    });
    setTest({ running: false, logs: [...logs], outcome });
    running.current = false;
  };

  const fundAndRun = async () => {
    if (running.current) return;
    if (!effectiveTarget) {
      setError("This dataset has no column this algorithm can predict. Pick another algorithm or dataset.");
      return;
    }
    running.current = true;
    setError(null);
    const lockedDigest = await sha256Hex(code);
    let job = createJob({
      id: newJobId(),
      datasetId: listing.id,
      datasetTitle: listing.title,
      target: effectiveTarget,
      template: template.label,
      digest: lockedDigest,
      amountUsd: listing.priceUsd,
    });
    const commit = (next: Job) => {
      job = next;
      setActive(next);
      saveJob(next);
    };
    commit(job);

    try {
      await delay(500);
      commit(transition(job, "PROVISIONING", "Booting an isolated clean room and measuring the algorithm it was given."));
      await delay(400);

      const raw = await getRaw(listing);
      if (!raw) {
        commit(transition(job, "FAILED", "The provider's raw data is not available on this device. Escrow hold voided."));
        return;
      }
      const booted = tamper ? `${code}\n// Edited after escrow was funded.\n` : code;
      if (tamper) commit(addEvent(job, "log", "Tampering simulation: the code booted in the clean room differs from the code that was locked."));

      const outcome = await runInCleanRoom({
        code: booted,
        expectedDigest: lockedDigest,
        rows: projectRows(raw, listing.schema),
        columns: toCleanRoomColumns(listing.schema),
        params: { target: effectiveTarget },
        onEvent: (e) => {
          if (e.type === "attestation") {
            commit(
              addEvent(
                job,
                "attestation",
                e.ok
                  ? `Measured digest ${e.measured.slice(0, 16)}... matches the escrow lock.`
                  : `Measured digest ${e.measured.slice(0, 16)}... does not match locked ${e.expected.slice(0, 16)}... Raw data withheld.`,
              ),
            );
          } else if (e.type === "data-sent") {
            commit(transition(job, "COMPUTING", `Attestation verified. Provider streamed ${e.rows.toLocaleString()} raw rows into the clean room.`));
          } else {
            const line = describe(e, raw.length);
            if (line) commit(addEvent(job, e.type === "egress" ? "egress" : e.type === "policy" ? "policy" : "log", line));
          }
        },
      });

      if (outcome.ok) {
        job = { ...job, result: { output: outcome.output, numbers: outcome.policy.numbers } };
        commit(transition(job, "SETTLED", `Model released to the buyer after ${outcome.ms} ms of training. Escrow captured and paid to the provider (simulated).`));
      } else {
        const why =
          outcome.stage === "attestation"
            ? "Attestation failed: the clean room was not running the locked algorithm."
            : outcome.stage === "policy"
              ? `Output policy rejected the result: ${outcome.message}.`
              : outcome.stage === "timeout"
                ? outcome.message + "."
                : `Algorithm error: ${outcome.message}.`;
        commit(transition(job, "FAILED", `${why} Escrow hold voided, the buyer is not charged.`));
      }
    } catch (e) {
      if (job.status !== "SETTLED" && job.status !== "FAILED") {
        commit(transition(job, "FAILED", `Unexpected error: ${e instanceof Error ? e.message : String(e)}. Escrow hold voided.`));
      }
    } finally {
      running.current = false;
    }
  };

  const busy = (test?.running ?? false) || (active !== null && active.status !== "SETTLED" && active.status !== "FAILED");

  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Run a job</h2>
        <p className="mt-2 text-muted">
          Develop against the synthetic preview, then fund a job. The job is locked to your code&apos;s SHA-256 digest and runs on the raw rows inside a clean room with network access disabled.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Dataset</span>
          <select className="field" value={listing.id} onChange={(e) => select(e.target.value)}>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Algorithm</span>
          <select className="field" value={templateId} onChange={(e) => pickTemplate(e.target.value)}>
            {TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Label column (params.target)</span>
          <select className="field" value={effectiveTarget} onChange={(e) => setTarget(e.target.value)} disabled={!targets.length}>
            {targets.length ? (
              targets.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))
            ) : (
              <option value="">No suitable column</option>
            )}
          </select>
        </label>
      </div>
      <p className="-mt-6 text-sm text-muted">{template.description}</p>

      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor="algo" className="text-sm font-medium">
            Algorithm source. Define <span className="font-mono">train(rows, columns, params)</span> and return numbers only.
          </label>
          <button type="button" className="text-sm text-muted underline underline-offset-2" onClick={() => setCode(template.code)}>
            Reset code
          </button>
        </div>
        <textarea
          id="algo"
          spellCheck={false}
          wrap="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="field min-h-[20rem] font-mono text-[0.78rem] leading-relaxed"
        />
        <p className="mt-2 break-all font-mono text-xs text-muted">SHA-256 {digest || "computing"}</p>
        <p className="mt-1 text-xs text-muted">
          Output policy: at most {OUTPUT_LIMITS.maxNumbers} numbers, no strings, keys up to 80 characters from a safe set.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="local-test" className="space-y-4">
          <h3 id="local-test" className="font-semibold">
            <span className="mr-2 font-mono text-sm text-accent">01</span>Test on the preview
          </h3>
          <p className="text-sm text-muted">Free. Runs against the {listing.preview.rows.length.toLocaleString()} synthetic rows, the same data a buyer would download.</p>
          <button type="button" className="btn" onClick={testOnPreview} disabled={busy}>
            {test?.running ? "Running on preview" : "Test on preview"}
          </button>
          {test ? <TestResult test={test} /> : null}
        </section>

        <section aria-labelledby="fund" className="space-y-4">
          <h3 id="fund" className="font-semibold">
            <span className="mr-2 font-mono text-sm text-accent">02</span>Fund escrow and run on raw data
          </h3>
          <p className="text-sm text-muted">
            Places a simulated ${listing.priceUsd.toLocaleString()} hold. It is captured only if the job settles and voided on any failure.
          </p>
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--accent)]" checked={tamper} onChange={(e) => setTamper(e.target.checked)} />
            <span>Simulate tampering: boot different code than the code locked in escrow</span>
          </label>
          <button type="button" className="btn btn-primary" onClick={fundAndRun} disabled={busy}>
            Fund ${listing.priceUsd.toLocaleString()} and run
          </button>
          {error ? <Notice tone="error">{error}</Notice> : null}
          {active ? <JobCard job={active} open /> : null}
        </section>
      </div>
    </div>
  );
}

function describe(e: CleanRoomEvent, rows: number): string | null {
  switch (e.type) {
    case "boot":
      return "Clean room booted. Network APIs replaced with blocking stubs.";
    case "attestation":
      return e.ok ? `Algorithm measured: ${e.measured.slice(0, 16)}...` : "Measurement mismatch.";
    case "data-sent":
      return `Sent ${rows.toLocaleString()} rows.`;
    case "log":
      return `algorithm: ${e.message}`;
    case "egress":
      return `Blocked ${e.api}${e.detail ? ` to ${e.detail}` : ""}`;
    case "policy":
      return e.result.ok
        ? `Output policy passed: ${e.result.numbers} numbers.`
        : `Output policy blocked the result: ${e.result.violations[0]}`;
    case "teardown":
      return "Clean room destroyed and its memory released.";
  }
}

function TestResult({ test }: { test: LocalTest }) {
  return (
    <div className="space-y-3">
      <ol className="space-y-1 rounded border border-line bg-surface p-3 font-mono text-xs leading-relaxed">
        {test.logs.map((l, i) => (
          <li key={i} className={l.startsWith("Blocked") || l.includes("blocked the result") ? "text-warn" : "text-muted"}>
            {l}
          </li>
        ))}
        {test.running ? <li className="skeleton h-3 w-40" /> : null}
      </ol>
      {test.outcome ? (
        test.outcome.ok ? (
          <OutputView output={test.outcome.output} />
        ) : (
          <Notice tone="error">Test failed at {test.outcome.stage}: {test.outcome.message}</Notice>
        )
      ) : null}
    </div>
  );
}

export function OutputView({ output }: { output: unknown }) {
  const o = output as { metrics?: Record<string, number>; weights?: Record<string, number> | number[] };
  const metrics = o.metrics && typeof o.metrics === "object" ? Object.entries(o.metrics) : [];
  const weights =
    o.weights && !Array.isArray(o.weights)
      ? Object.entries(o.weights)
          .filter(([, v]) => typeof v === "number")
          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      : [];
  return (
    <div className="space-y-4">
      {metrics.length ? (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-4">
          {metrics.map(([k, v]) => (
            <div key={k} className="bg-surface p-3">
              <dt className="eyebrow">{k.replace(/_/g, " ")}</dt>
              <dd className="mt-1 font-mono text-base tabular-nums">{typeof v === "number" ? (Number.isInteger(v) ? v.toLocaleString() : v.toFixed(3)) : "n/a"}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {weights.length ? (
        <details className="rounded border border-line">
          <summary className="cursor-pointer px-3 py-2.5 text-sm">Largest weights ({weights.length} total)</summary>
          <table className="table">
            <tbody>
              {weights.slice(0, 12).map(([k, v]) => (
                <tr key={k}>
                  <td className="break-all font-mono text-xs">{k}</td>
                  <td className="text-right font-mono text-xs tabular-nums">{v.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}
    </div>
  );
}
