// Browser clean room. The buyer's algorithm runs in a dedicated Web Worker
// that is booted, measured, and only then given the raw rows.
//
// 1. The worker receives the algorithm source and reports its SHA-256.
// 2. The provider side compares that measurement with the digest locked in
//    escrow. On a mismatch the worker is destroyed before any data is sent.
// 3. Network and messaging APIs inside the worker are replaced with stubs
//    that log the attempt and throw.
// 4. Whatever train() returns is checked against the output policy before it
//    is released. The worker is terminated afterwards, dropping its memory.
//
// This mirrors the production design (Nitro Enclave attestation, eBPF
// zero-egress filter) at browser scale. It is a demonstration of the
// protocol, not a hardware security boundary.

import { checkOutput, type PolicyResult } from "./policy.ts";
import type { Row } from "./csv.ts";

export const WORKER_SOURCE = String.raw`(function () {
  "use strict";
  var post = self.postMessage.bind(self);
  var BLOCKED = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "BroadcastChannel", "Worker", "SharedWorker", "WebTransport", "RTCPeerConnection", "postMessage", "close"];
  function blocker(api) {
    return function (arg) {
      var detail = "";
      try { detail = typeof arg === "string" ? arg : arg && arg.url ? String(arg.url) : ""; } catch (e) {}
      post({ type: "egress", api: api, detail: detail.slice(0, 120) });
      throw new Error("Blocked by clean-room egress policy: " + api);
    };
  }
  function seal(target, api) {
    try { Object.defineProperty(target, api, { value: blocker(api), writable: false, configurable: false }); } catch (e) {}
  }
  var protos = [];
  try { if (self.WorkerGlobalScope) protos.push(self.WorkerGlobalScope.prototype); } catch (e) {}
  try { if (self.DedicatedWorkerGlobalScope) protos.push(self.DedicatedWorkerGlobalScope.prototype); } catch (e) {}
  try { protos.push(Object.getPrototypeOf(self)); } catch (e) {}
  for (var i = 0; i < BLOCKED.length; i++) {
    seal(self, BLOCKED[i]);
    for (var j = 0; j < protos.length; j++) seal(protos[j], BLOCKED[i]);
  }
  ["indexedDB", "caches"].forEach(function (api) {
    try { Object.defineProperty(self, api, { get: blocker(api), configurable: false }); } catch (e) {}
  });

  var trainFn = null;
  function log(msg) { post({ type: "log", message: String(msg).slice(0, 300) }); }

  async function sha256Hex(text) {
    var buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  self.onmessage = async function (e) {
    var msg = e.data || {};
    if (msg.type === "load") {
      var measured = await sha256Hex(msg.code);
      try {
        trainFn = new Function("rows", "columns", "params", "log", msg.code + "\n;return typeof train === 'function' ? train(rows, columns, params) : undefined;");
        post({ type: "attestation", measured: measured });
      } catch (err) {
        post({ type: "error", message: "Algorithm failed to compile: " + (err && err.message ? err.message : String(err)) });
      }
      return;
    }
    if (msg.type === "data") {
      try {
        var started = Date.now();
        var output = await trainFn(msg.rows, msg.columns, msg.params, log);
        var clean;
        try { clean = JSON.parse(JSON.stringify(output === undefined ? null : output)); } catch (err) { clean = { __unserializable: true }; }
        post({ type: "result", output: clean, ms: Date.now() - started });
      } catch (err) {
        post({ type: "error", message: err && err.message ? err.message : String(err) });
      }
    }
  };
})();`;

export interface CleanRoomColumn {
  name: string;
  kind: "numeric" | "categorical";
  levels?: string[];
}

export type CleanRoomEvent =
  | { type: "boot" }
  | { type: "attestation"; measured: string; expected: string; ok: boolean }
  | { type: "data-sent"; rows: number }
  | { type: "log"; message: string }
  | { type: "egress"; api: string; detail: string }
  | { type: "policy"; result: PolicyResult }
  | { type: "teardown" };

export interface CleanRoomRun {
  code: string;
  expectedDigest: string;
  rows: Row[];
  columns: CleanRoomColumn[];
  params: Record<string, string | number>;
  timeoutMs?: number;
  onEvent?: (e: CleanRoomEvent) => void;
}

export type CleanRoomOutcome =
  | { ok: true; output: unknown; policy: PolicyResult; ms: number; egressAttempts: number }
  | { ok: false; stage: "attestation" | "compile" | "runtime" | "timeout" | "policy"; message: string; egressAttempts: number };

export function runInCleanRoom(run: CleanRoomRun): Promise<CleanRoomOutcome> {
  const timeoutMs = run.timeoutMs ?? 10000;
  const emit = run.onEvent ?? (() => {});
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
    const worker = new Worker(url);
    let egressAttempts = 0;
    let done = false;
    const finish = (outcome: CleanRoomOutcome) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      emit({ type: "teardown" });
      resolve(outcome);
    };
    const timer = setTimeout(
      () => finish({ ok: false, stage: "timeout", message: `Algorithm did not finish within ${timeoutMs / 1000} seconds`, egressAttempts }),
      timeoutMs,
    );

    worker.onerror = (e) => {
      e.preventDefault();
      finish({ ok: false, stage: "runtime", message: e.message || "Worker crashed", egressAttempts });
    };
    worker.onmessage = (e: MessageEvent) => {
      const msg = e.data ?? {};
      if (msg.type === "attestation") {
        const ok = msg.measured === run.expectedDigest;
        emit({ type: "attestation", measured: msg.measured, expected: run.expectedDigest, ok });
        if (!ok) {
          finish({ ok: false, stage: "attestation", message: "Measured algorithm digest does not match the digest locked in escrow", egressAttempts });
          return;
        }
        worker.postMessage({ type: "data", rows: run.rows, columns: run.columns, params: run.params });
        emit({ type: "data-sent", rows: run.rows.length });
      } else if (msg.type === "log") {
        emit({ type: "log", message: msg.message });
      } else if (msg.type === "egress") {
        egressAttempts++;
        emit({ type: "egress", api: msg.api, detail: msg.detail });
      } else if (msg.type === "error") {
        const stage = String(msg.message).startsWith("Algorithm failed to compile") ? "compile" : "runtime";
        finish({ ok: false, stage, message: msg.message, egressAttempts });
      } else if (msg.type === "result") {
        const policy = checkOutput(msg.output);
        emit({ type: "policy", result: policy });
        if (!policy.ok) {
          finish({ ok: false, stage: "policy", message: policy.violations[0], egressAttempts });
          return;
        }
        finish({ ok: true, output: msg.output, policy, ms: msg.ms, egressAttempts });
      }
    };
    emit({ type: "boot" });
    worker.postMessage({ type: "load", code: run.code });
  });
}
