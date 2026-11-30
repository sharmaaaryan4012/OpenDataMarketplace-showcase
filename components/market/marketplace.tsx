"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Listing } from "@/lib/catalog";
import type { Row } from "@/lib/csv";
import type { Job } from "@/lib/jobs";
import { BrowserStore, type MarketStore } from "@/lib/store";
import { useSamples } from "@/lib/use-samples";
import { CatalogView } from "./catalog";
import { SellView } from "./sell";
import { RunView } from "./run";
import { JobsView } from "./jobs";

export type Tab = "catalog" | "sell" | "run" | "jobs";
const TABS: { id: Tab; label: string }[] = [
  { id: "catalog", label: "Catalog" },
  { id: "sell", label: "List a dataset" },
  { id: "run", label: "Run a job" },
  { id: "jobs", label: "Job history" },
];

interface MarketCtx {
  store: MarketStore;
  listings: Listing[] | null;
  jobs: Job[];
  selectedId: string | null;
  select: (id: string | null) => void;
  go: (tab: Tab, datasetId?: string) => void;
  getRaw: (listing: Listing) => Promise<Row[] | null>;
  refreshListings: () => Promise<void>;
  saveJob: (job: Job) => void;
  clearJobs: () => Promise<void>;
}

const Ctx = createContext<MarketCtx | null>(null);
export const useMarket = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useMarket must be used inside Marketplace");
  return c;
};

function readTab(): Tab {
  const h = window.location.hash.replace("#", "") as Tab;
  return TABS.some((t) => t.id === h) ? h : "catalog";
}

export function Marketplace() {
  const store = useMemo(() => new BrowserStore(), []);
  const samples = useSamples();
  const [yours, setYours] = useState<Listing[] | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState<Tab>("catalog");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const refreshListings = useCallback(async () => {
    setYours(await store.listListings());
  }, [store]);

  useEffect(() => {
    // Hash and query only exist in the browser, so the initial tab and
    // selection are read after mount (the page is statically exported).
    const id = new URLSearchParams(window.location.search).get("dataset");
    /* eslint-disable react-hooks/set-state-in-effect */
    setTab(readTab());
    if (id) setSelectedId(id);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onHash = () => setTab(readTab());
    window.addEventListener("hashchange", onHash);
    void refreshListings();
    void store.listJobs().then(setJobs);
    return () => window.removeEventListener("hashchange", onHash);
  }, [refreshListings, store]);

  const listings = useMemo(() => (samples && yours ? [...yours, ...samples.map((s) => s.listing)] : null), [samples, yours]);

  const go = useCallback((next: Tab, datasetId?: string) => {
    if (datasetId) setSelectedId(datasetId);
    const url = new URL(window.location.href);
    if (datasetId) url.searchParams.set("dataset", datasetId);
    url.hash = next;
    window.history.pushState(null, "", url);
    setTab(next);
    document.getElementById("market-top")?.scrollIntoView({ block: "start" });
  }, []);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("dataset", id);
    else url.searchParams.delete("dataset");
    window.history.replaceState(null, "", url);
  }, []);

  const getRaw = useCallback(
    async (listing: Listing) => {
      if (listing.source === "sample") return samples?.find((s) => s.listing.id === listing.id)?.raw ?? null;
      return store.getRaw(listing.id);
    },
    [samples, store],
  );

  const saveJob = useCallback(
    (job: Job) => {
      setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)].sort((a, b) => b.createdAt - a.createdAt));
      void store.saveJob(job);
    },
    [store],
  );

  const clearJobs = useCallback(async () => {
    await store.clearJobs();
    setJobs([]);
  }, [store]);

  const ctx: MarketCtx = { store, listings, jobs, selectedId, select, go, getRaw, refreshListings, saveJob, clearJobs };

  return (
    <Ctx.Provider value={ctx}>
      <div id="market-top" className="scroll-mt-16 border-b border-line">
        <div className="wrap">
          <div role="tablist" aria-label="Marketplace sections" className="-mb-px flex gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => go(t.id)}
                className={`min-h-12 shrink-0 border-b-2 px-3 text-sm sm:px-4 ${tab === t.id ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {t.label}
                {t.id === "jobs" && jobs.length > 0 ? <span className="ml-1.5 font-mono text-xs text-muted">{jobs.length}</span> : null}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap py-8 sm:py-10">
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === "catalog" && <CatalogView />}
          {tab === "sell" && <SellView />}
          {tab === "run" && <RunView />}
          {tab === "jobs" && <JobsView />}
        </div>
      </div>
    </Ctx.Provider>
  );
}
