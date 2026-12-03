"use client";

import { useEffect, useState } from "react";
import { Distribution } from "@/components/distribution";
import type { Listing } from "@/lib/catalog";
import type { Row } from "@/lib/csv";
import { keptColumns } from "@/lib/schema";
import { useMarket } from "./marketplace";
import { FidelityColumns, FidelitySummary, Notice, PreviewTable, SchemaTable, Skeleton, downloadPreview } from "./shared";

export function CatalogView() {
  const { listings, selectedId, select } = useMarket();

  if (!listings) return <Skeleton lines={5} />;
  const selected = listings.find((l) => l.id === selectedId) ?? null;

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Catalog</h2>
        <p className="mt-2 text-muted">
          Each listing shows the schema and a synthetic preview. Raw rows stay with the provider. Select a listing to inspect it.
        </p>
      </div>

      <ul className="divide-y divide-line rounded border border-line bg-surface">
        {listings.map((l) => {
          const active = l.id === selected?.id;
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => {
                  select(active ? null : l.id);
                  // on phones the detail opens below the list, out of view, so bring it up
                  if (!active)
                    requestAnimationFrame(() => {
                      const el = document.getElementById("listing-detail");
                      if (el && el.getBoundingClientRect().top > window.innerHeight - 120) el.scrollIntoView({ behavior: "smooth", block: "start" });
                    });
                }}
                aria-expanded={active}
                className={`grid w-full gap-2 px-4 py-4 text-left sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6 ${active ? "bg-surface-2" : "hover:bg-surface-2"}`}
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{l.title}</span>
                    {l.source === "yours" ? <span className="chip text-accent">your listing</span> : <span className="chip text-muted">demo data</span>}
                  </span>
                  <span className="mt-1 block text-sm text-muted">
                    {l.domain} · {l.provider}
                  </span>
                </span>
                <span className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs tabular-nums text-muted">
                  <span>{l.schema.rowCount.toLocaleString()} rows</span>
                  <span>{keptColumns(l.schema).length} of {l.schema.columns.length} columns</span>
                  <span>fidelity {l.fidelity.meanScore.toFixed(3)}</span>
                  <span className="text-ink">${l.priceUsd.toLocaleString()} per job</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {selected ? <ListingDetail key={selected.id} listing={selected} /> : null}
    </div>
  );
}

function ListingDetail({ listing }: { listing: Listing }) {
  const { go, getRaw, store, refreshListings, select } = useMarket();
  const kept = keptColumns(listing.schema);
  const [col, setCol] = useState(kept[0]?.name ?? "");
  const [raw, setRaw] = useState<Row[] | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const column = kept.find((c) => c.name === col) ?? kept[0];

  useEffect(() => {
    let live = true;
    void getRaw(listing).then((r) => live && setRaw(r));
    return () => {
      live = false;
    };
  }, [getRaw, listing]);

  const remove = async () => {
    try {
      await store.deleteListing(listing.id);
      select(null);
      await refreshListings();
    } catch {
      setError("Could not delete this listing from browser storage. Try again, or clear site data in your browser settings.");
    }
  };

  return (
    <section id="listing-detail" className="scroll-mt-20 space-y-8 rounded border border-line p-4 sm:p-6" aria-labelledby="listing-title">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">{listing.domain}</p>
          <h3 id="listing-title" className="mt-2 text-xl font-semibold">{listing.title}</h3>
          <p className="mt-2 leading-relaxed text-muted">{listing.summary}</p>
          <p className="mt-2 text-sm text-muted">
            Suggested label: <span className="font-mono text-ink">{listing.suggestedTarget}</span>. Preview model: Gaussian copula, seed {listing.preview.seed}.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
          <button type="button" className="btn btn-primary" onClick={() => go("run", listing.id)}>
            Train a model on this data
          </button>
          <button type="button" className="btn" onClick={() => downloadPreview(listing)}>
            Download preview CSV
          </button>
          {listing.source === "yours" &&
            (confirming ? (
              <span className="flex gap-2">
                <button type="button" className="btn flex-1 border-warn text-warn" onClick={remove}>
                  Confirm delete
                </button>
                <button type="button" className="btn flex-1" onClick={() => setConfirming(false)}>
                  Keep
                </button>
              </span>
            ) : (
              <button type="button" className="btn text-warn" onClick={() => setConfirming(true)}>
                Delete listing
              </button>
            ))}
        </div>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div>
        <h4 className="mb-3 font-semibold">Fidelity</h4>
        <FidelitySummary fidelity={listing.fidelity} copiesRemoved={listing.preview.copiesRemoved} rows={listing.preview.rows.length} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h4 className="font-semibold">Distribution</h4>
            <select className="field max-w-[14rem]" value={column?.name} onChange={(e) => setCol(e.target.value)} aria-label="Column to compare">
              {kept.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {raw && column ? (
            <Distribution column={column} raw={raw} synthetic={listing.preview.rows} />
          ) : raw === undefined ? (
            <div className="skeleton h-40 w-full" />
          ) : (
            <Notice tone="info">The provider&apos;s raw copy is not in this browser, so only the preview can be shown.</Notice>
          )}
          <p className="mt-3 text-xs text-muted">
            The raw side is drawn from the provider&apos;s copy in this browser. A real buyer only sees the green bars.
          </p>
        </div>
        <div className="min-w-0">
          <h4 className="mb-3 font-semibold">Per-column scores</h4>
          <FidelityColumns fidelity={listing.fidelity} />
        </div>
      </div>

      <div>
        <h4 className="mb-3 font-semibold">Schema</h4>
        <SchemaTable schema={listing.schema} />
      </div>

      <div>
        <h4 className="mb-3 font-semibold">Synthetic preview, first 12 of {listing.preview.rows.length.toLocaleString()} rows</h4>
        <PreviewTable columns={listing.preview.columns} rows={listing.preview.rows} />
      </div>
    </section>
  );
}
