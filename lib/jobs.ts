// Compute job state machine, matching the broker's ComputeJobStatus enum.
export type JobStatus = "PENDING_ESCROW" | "PROVISIONING" | "COMPUTING" | "SETTLED" | "FAILED";
export type EscrowState = "held" | "captured" | "voided";

export const TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  PENDING_ESCROW: ["PROVISIONING", "FAILED"],
  PROVISIONING: ["COMPUTING", "FAILED"],
  COMPUTING: ["SETTLED", "FAILED"],
  SETTLED: [],
  FAILED: [],
};

export type EventKind = "state" | "log" | "egress" | "attestation" | "policy" | "error";

export interface JobEvent {
  at: number;
  kind: EventKind;
  message: string;
  status?: JobStatus;
}

export interface JobResult {
  output: unknown;
  numbers: number;
}

export interface Job {
  id: string;
  datasetId: string;
  datasetTitle: string;
  target: string;
  template: string;
  digest: string;
  createdAt: number;
  status: JobStatus;
  escrow: { amountUsd: number; state: EscrowState };
  events: JobEvent[];
  result?: JobResult;
  error?: string;
}

export class TransitionError extends Error {}

export interface NewJob {
  id: string;
  datasetId: string;
  datasetTitle: string;
  target: string;
  template: string;
  digest: string;
  amountUsd: number;
  now?: number;
}

export function createJob(init: NewJob): Job {
  const now = init.now ?? Date.now();
  return {
    id: init.id,
    datasetId: init.datasetId,
    datasetTitle: init.datasetTitle,
    target: init.target,
    template: init.template,
    digest: init.digest,
    createdAt: now,
    status: "PENDING_ESCROW",
    escrow: { amountUsd: init.amountUsd, state: "held" },
    events: [
      {
        at: now,
        kind: "state",
        status: "PENDING_ESCROW",
        message: `Escrow hold of $${init.amountUsd} placed (simulated). Algorithm locked to SHA-256 ${init.digest.slice(0, 16)}...`,
      },
    ],
  };
}

export function transition(job: Job, to: JobStatus, message: string, now = Date.now()): Job {
  if (!TRANSITIONS[job.status].includes(to)) {
    throw new TransitionError(`Cannot move a job from ${job.status} to ${to}`);
  }
  const escrow =
    to === "SETTLED"
      ? { ...job.escrow, state: "captured" as const }
      : to === "FAILED"
        ? { ...job.escrow, state: "voided" as const }
        : job.escrow;
  return {
    ...job,
    status: to,
    escrow,
    error: to === "FAILED" ? message : job.error,
    events: [...job.events, { at: now, kind: "state", status: to, message }],
  };
}

export function addEvent(job: Job, kind: EventKind, message: string, now = Date.now()): Job {
  return { ...job, events: [...job.events, { at: now, kind, message }] };
}

export const isTerminal = (s: JobStatus) => s === "SETTLED" || s === "FAILED";
