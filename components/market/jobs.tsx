"use client";

import { useState } from "react";
import type { Job } from "@/lib/jobs";
import { useMarket } from "./marketplace";
import { OutputView } from "./run";
import { Notice, StatusChip } from "./shared";

const ESCROW_LABEL = { held: "Escrow held", captured: "Escrow captured", voided: "Escrow voided" } as const;
const FLOW = ["PENDING_ESCROW", "PROVISIONING", "COMPUTING", "SETTLED"] as const;

export function JobCard({ job, open = false }: { job: Job; open?: boolean }) {
  const reached = new Set(job.events.filter((e) => e.kind === "state").map((e) => e.status));
  return (
    <details open={open} className="rounded border border-line bg-surface">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <StatusChip status={job.status} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{job.datasetTitle}</span>
        <span className="font-mono text-xs text-muted">
          {job.template} · ${job.escrow.amountUsd.toLocaleString()} · {ESCROW_LABEL[job.escrow.state]}
        </span>
      </summary>
      <div className="space-y-4 border-t border-line px-4 py-4">
        <ol className="flex flex-wrap gap-x-2 gap-y-2 font-mono text-[0.68rem]" aria-label="Job states">
          {FLOW.map((s, i) => {
            const failedHere = job.status === "FAILED" && !reached.has(s) && (i === 0 || reached.has(FLOW[i - 1]));
            const cls = reached.has(s) ? "text-ink" : failedHere ? "text-warn" : "text-line-strong";
            return (
              <li key={s} className={`flex items-center gap-2 ${cls}`}>
                {failedHere ? "FAILED" : s}
                {i < FLOW.length - 1 ? <span className="text-line-strong" aria-hidden>/</span> : null}
              </li>
            );
          })}
        </ol>
        <p className="break-all font-mono text-[0.7rem] text-muted">
          Locked digest {job.digest} · label {job.target}
        </p>
        <ol className="space-y-1.5 text-xs leading-relaxed">
          {job.events.map((e, i) => (
            <li key={i} className="grid grid-cols-[4.5rem_1fr] gap-2">
              <span className="font-mono tabular-nums text-muted">{new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
              <span className={e.kind === "egress" || (e.kind === "state" && e.status === "FAILED") ? "text-warn" : e.kind === "state" ? "text-ink" : "text-muted"}>
                {e.kind === "state" ? <span className="mr-1.5 font-mono">{e.status}</span> : null}
                {e.message}
              </span>
            </li>
          ))}
        </ol>
        {job.result ? <OutputView output={job.result.output} /> : null}
      </div>
    </details>
  );
}

export function JobsView() {
  const { jobs, clearJobs, go } = useMarket();
  const [confirm, setConfirm] = useState(false);
  const [cleared, setCleared] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Job history</h2>
          <p className="mt-2 text-muted">Every funded job with its state transitions, attestation result, blocked egress attempts and released output. Stored in this browser.</p>
        </div>
        {jobs.length ? (
          confirm ? (
            <span className="flex gap-2">
              <button
                type="button"
                className="btn border-warn text-warn"
                onClick={async () => {
                  await clearJobs();
                  setConfirm(false);
                  setCleared(true);
                }}
              >
                Confirm clear
              </button>
              <button type="button" className="btn" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className="btn" onClick={() => setConfirm(true)}>
              Clear history
            </button>
          )
        ) : null}
      </div>
      {cleared && !jobs.length ? <Notice tone="ok">Job history cleared from this browser.</Notice> : null}
      {jobs.length ? (
        <div className="space-y-3">
          {jobs.map((j, i) => (
            <JobCard key={j.id} job={j} open={i === 0} />
          ))}
        </div>
      ) : (
        <div className="rounded border border-line p-6">
          <p className="text-muted">No jobs yet. Fund one from the Run a job tab to see the full escrow and clean-room lifecycle.</p>
          <button type="button" className="btn btn-primary mt-4" onClick={() => go("run")}>
            Run a job
          </button>
        </div>
      )}
    </div>
  );
}
