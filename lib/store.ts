// Storage boundary. The UI talks only to MarketStore, so the in-browser
// implementation below can be swapped for a hosted broker API later without
// touching components.
//
// BrowserStore keeps everything on this device:
//   - listings a visitor publishes, with their raw rows, in IndexedDB
//     (standing in for the provider's private network)
//   - compute jobs in localStorage

import type { Row } from "./csv.ts";
import type { Listing } from "./catalog.ts";
import type { Job } from "./jobs.ts";

export interface MarketStore {
  listListings(): Promise<Listing[]>;
  saveListing(listing: Listing, raw: Row[]): Promise<void>;
  deleteListing(id: string): Promise<void>;
  getRaw(id: string): Promise<Row[] | null>;
  listJobs(): Promise<Job[]>;
  saveJob(job: Job): Promise<void>;
  clearJobs(): Promise<void>;
}

const DB_NAME = "toudm";
const DB_VERSION = 1;
const JOBS_KEY = "toudm.jobs.v1";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("listings")) db.createObjectStore("listings", { keyPath: "id" });
      if (!db.objectStoreNames.contains("raw")) db.createObjectStore("raw");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open browser storage"));
  });
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const s = t.objectStore(store);
        const req = fn(s);
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error ?? new Error("Browser storage request failed"));
        t.onabort = () => reject(t.error ?? new Error("Browser storage request was aborted"));
      }),
  );
}

function readJobs(): Job[] {
  try {
    const raw = localStorage.getItem(JOBS_KEY);
    return raw ? (JSON.parse(raw) as Job[]) : [];
  } catch {
    return [];
  }
}

function writeJobs(jobs: Job[]) {
  try {
    localStorage.setItem(JOBS_KEY, JSON.stringify(jobs.slice(0, 50)));
  } catch {
    // Storage full or blocked; jobs stay in memory for this visit.
  }
}

export class BrowserStore implements MarketStore {
  async listListings(): Promise<Listing[]> {
    try {
      const all = (await tx<Listing[]>("listings", "readonly", (s) => s.getAll())) ?? [];
      return all.sort((a, b) => b.createdAt - a.createdAt);
    } catch {
      return [];
    }
  }

  async saveListing(listing: Listing, raw: Row[]): Promise<void> {
    await tx("raw", "readwrite", (s) => s.put(raw, listing.id));
    await tx("listings", "readwrite", (s) => s.put(listing));
  }

  async deleteListing(id: string): Promise<void> {
    await tx("listings", "readwrite", (s) => s.delete(id));
    await tx("raw", "readwrite", (s) => s.delete(id));
  }

  async getRaw(id: string): Promise<Row[] | null> {
    try {
      return ((await tx<Row[]>("raw", "readonly", (s) => s.get(id))) as Row[] | undefined) ?? null;
    } catch {
      return null;
    }
  }

  async listJobs(): Promise<Job[]> {
    return readJobs();
  }

  async saveJob(job: Job): Promise<void> {
    const jobs = readJobs().filter((j) => j.id !== job.id);
    writeJobs([job, ...jobs].sort((a, b) => b.createdAt - a.createdAt));
  }

  async clearJobs(): Promise<void> {
    writeJobs([]);
  }
}
