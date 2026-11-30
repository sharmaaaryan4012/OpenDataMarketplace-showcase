"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Distribution } from "@/components/distribution";
import { keptColumns } from "@/lib/schema";
import { useSamples } from "@/lib/use-samples";

export function LivePreview() {
  const samples = useSamples();
  const [datasetIdx, setDatasetIdx] = useState(0);
  const [columnName, setColumnName] = useState<string | null>(null);

  const bundle = samples?.[datasetIdx];
  const kept = useMemo(() => (bundle ? keptColumns(bundle.listing.schema) : []), [bundle]);
  const column = kept.find((c) => c.name === columnName) ?? kept[0];
  const withheld = bundle?.listing.schema.columns.filter((c) => c.withheld) ?? [];
  const colScore = bundle?.listing.fidelity.columns.find((c) => c.name === column?.name);

  if (!samples || !bundle || !column) {
    return (
      <div className="panel p-5" aria-busy="true" aria-label="Loading live preview">
        <div className="skeleton h-5 w-48" />
        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="skeleton h-44 w-full" />
          <div className="space-y-3">
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
            <div className="skeleton h-4 w-2/3" />
          </div>
        </div>
      </div>
    );
  }

  const f = bundle.listing.fidelity;
  return (
    <div className="panel">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
        <label className="block min-w-0 flex-1">
          <span className="eyebrow">Dataset</span>
          <select
            className="field mt-1.5"
            value={datasetIdx}
            onChange={(e) => {
              setDatasetIdx(Number(e.target.value));
              setColumnName(null);
            }}
          >
            {samples.map((s, i) => (
              <option key={s.listing.id} value={i}>
                {s.listing.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0 flex-1">
          <span className="eyebrow">Column</span>
          <select className="field mt-1.5" value={column.name} onChange={(e) => setColumnName(e.target.value)}>
            {kept.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.kind})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0">
          <Distribution column={column} raw={bundle.raw} synthetic={bundle.listing.preview.rows} />
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm lg:grid-cols-1 lg:content-start">
          <div>
            <dt className="eyebrow">{colScore?.metric === "ks" ? "KS fidelity, this column" : "TVD fidelity, this column"}</dt>
            <dd className="mt-1 font-mono text-xl tabular-nums">{colScore ? colScore.score.toFixed(3) : "n/a"}</dd>
          </div>
          <div>
            <dt className="eyebrow">Mean fidelity, all columns</dt>
            <dd className="mt-1 font-mono text-xl tabular-nums">{f.meanScore.toFixed(3)}</dd>
          </div>
          <div>
            <dt className="eyebrow">Preview rows copied from raw</dt>
            <dd className="mt-1 font-mono text-xl tabular-nums">{f.exactCopies}</dd>
          </div>
          <div>
            <dt className="eyebrow">Withheld columns</dt>
            <dd className="mt-1 break-words font-mono text-xs leading-relaxed text-muted">{withheld.map((c) => c.name).join(", ") || "none"}</dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-col gap-3 border-t border-line p-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p>
          Computed just now in your browser from {bundle.listing.schema.rowCount.toLocaleString()} generated demo rows. Fidelity is 1 minus the KS statistic (numeric) or total variation distance (categorical).
        </p>
        <Link href={`/marketplace/?dataset=${bundle.listing.id}#catalog`} className="btn shrink-0">
          Inspect this listing
        </Link>
      </div>
    </div>
  );
}
