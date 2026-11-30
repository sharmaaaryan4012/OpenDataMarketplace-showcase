import type { Row } from "@/lib/csv";
import type { ColumnSchema } from "@/lib/schema";

// Raw vs synthetic distribution for one column. Numeric columns get a
// 16-bin histogram, categorical columns get paired bars per level.

interface Props {
  column: ColumnSchema;
  raw: Row[];
  synthetic: Row[];
}

export function Distribution({ column, raw, synthetic }: Props) {
  if (column.kind === "numeric") return <Histogram column={column} raw={raw} synthetic={synthetic} />;
  return <Levels column={column} raw={raw} synthetic={synthetic} />;
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[0.7rem] text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 bg-line-strong" aria-hidden /> Raw (stays with provider)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 bg-accent" aria-hidden /> Synthetic preview
      </span>
    </div>
  );
}

function Histogram({ column, raw, synthetic }: Props) {
  const name = column.name;
  const rv = raw.map((r) => r[name]).filter((v): v is number => typeof v === "number");
  const sv = synthetic.map((r) => r[name]).filter((v): v is number => typeof v === "number");
  const lo = column.min ?? Math.min(...rv);
  const hi = column.max ?? Math.max(...rv);
  const distinct = column.dtype === "integer" ? hi - lo + 1 : Infinity;
  const bins = Math.max(1, Math.min(16, distinct));
  const width = (hi - lo) / bins || 1;
  const count = (vals: number[]) => {
    const c = new Array(bins).fill(0);
    for (const v of vals) c[Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / width)))]++;
    return c.map((x) => x / Math.max(1, vals.length));
  };
  const rc = count(rv);
  const sc = count(sv);
  const peak = Math.max(...rc, ...sc, 0.001);
  const H = 120;
  const W = 320;
  const bw = W / bins;
  const fmt = (x: number) => (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString() : Number(x.toFixed(column.dtype === "integer" ? 0 : 1)).toString());

  return (
    <figure className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="block h-auto w-full" role="img" aria-label={`Histogram of ${name}, raw versus synthetic`}>
        {rc.map((v, i) => (
          <rect key={`r${i}`} x={i * bw + bw * 0.1} y={H - (v / peak) * H} width={bw * 0.38} height={(v / peak) * H} fill="var(--line-strong)" />
        ))}
        {sc.map((v, i) => (
          <rect key={`s${i}`} x={i * bw + bw * 0.52} y={H - (v / peak) * H} width={bw * 0.38} height={(v / peak) * H} fill="var(--accent)" />
        ))}
        <line x1="0" x2={W} y1={H + 0.5} y2={H + 0.5} stroke="var(--line-strong)" />
        <text x="0" y={H + 14} fontSize="10" fill="var(--muted)" fontFamily="var(--font-mono)">{fmt(lo)}</text>
        <text x={W} y={H + 14} fontSize="10" fill="var(--muted)" fontFamily="var(--font-mono)" textAnchor="end">{fmt(hi)}</text>
      </svg>
      <Legend />
    </figure>
  );
}

function Levels({ column, raw, synthetic }: Props) {
  const name = column.name;
  const levels = (column.levels ?? []).slice(0, 7).map((l) => l.value);
  const freq = (rows: Row[], level: string) => rows.filter((r) => String(r[name]) === level).length / Math.max(1, rows.length);
  const data = levels.map((l) => ({ level: l, raw: freq(raw, l), syn: freq(synthetic, l) }));
  const peak = Math.max(...data.flatMap((d) => [d.raw, d.syn]), 0.001);
  return (
    <figure className="space-y-2">
      <div className="space-y-2" role="img" aria-label={`Category shares of ${name}, raw versus synthetic`}>
        {data.map((d) => (
          <div key={d.level} className="grid grid-cols-[minmax(0,7.5rem)_1fr_3.2rem] items-center gap-2 text-xs">
            <span className="truncate font-mono text-muted" title={d.level}>{d.level}</span>
            <span className="space-y-0.5">
              <span className="block h-2 bg-line-strong" style={{ width: `${(d.raw / peak) * 100}%` }} />
              <span className="block h-2 bg-accent" style={{ width: `${(d.syn / peak) * 100}%` }} />
            </span>
            <span className="text-right font-mono tabular-nums text-muted">{(d.syn * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
      <Legend />
    </figure>
  );
}
