"use client";

import { useRef, useState } from "react";
import { buildPreview, type Listing } from "@/lib/catalog";
import { CsvError, csvToTable, type Row, type Table } from "@/lib/csv";
import { exampleUploadTable } from "@/lib/samples";
import { introspect, keptColumns, type SchemaLayout } from "@/lib/schema";
import { useMarket } from "./marketplace";
import { FidelityColumns, FidelitySummary, Notice, PreviewTable, SchemaTable } from "./shared";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 50000;
const MAX_COLS = 60;
const MIN_ROWS = 20;
const DOMAINS = ["Healthcare", "Financial services", "Lending", "Insurance", "Retail", "Telecom", "Logistics", "Energy", "Other"];

type Built = ReturnType<typeof buildPreview>;

export function SellView() {
  const { store, refreshListings, go } = useMarket();
  const fileRef = useRef<HTMLInputElement>(null);
  const [table, setTable] = useState<Table | null>(null);
  const [fileName, setFileName] = useState("");
  const [schema, setSchema] = useState<SchemaLayout | null>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<Listing | null>(null);
  const [form, setForm] = useState({ title: "", provider: "", domain: "Other", summary: "", price: "250", target: "" });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const reset = () => {
    setTable(null);
    setSchema(null);
    setBuilt(null);
    setPublished(null);
    setError(null);
    setFormErrors({});
    if (fileRef.current) fileRef.current.value = "";
  };

  const load = (t: Table, name: string) => {
    if (t.rows.length < MIN_ROWS) throw new CsvError(`The file has ${t.rows.length} data rows. At least ${MIN_ROWS} are needed to build a useful preview.`);
    if (t.rows.length > MAX_ROWS) throw new CsvError(`The file has ${t.rows.length.toLocaleString()} rows. This browser MVP accepts up to ${MAX_ROWS.toLocaleString()}.`);
    if (t.columns.length > MAX_COLS) throw new CsvError(`The file has ${t.columns.length} columns. This browser MVP accepts up to ${MAX_COLS}.`);
    const s = introspect(t);
    setTable(t);
    setFileName(name);
    setSchema(s);
    setBuilt(null);
    setPublished(null);
    const kept = keptColumns(s);
    const guess = [...kept].reverse().find((c) => c.kind === "numeric" && c.distinct === 2) ?? kept[kept.length - 1];
    setForm((f) => ({ ...f, title: f.title || name.replace(/\.csv$/i, "").replace(/[_-]+/g, " "), target: guess?.name ?? "" }));
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setError("Choose a .csv file. Other formats are not supported yet.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. This browser MVP accepts files up to 5 MB.`);
      return;
    }
    setBusy(true);
    try {
      load(csvToTable(await file.text()), file.name);
    } catch (e) {
      setError(e instanceof CsvError ? e.message : "The file could not be read as CSV. Check that it is comma separated with a header row.");
      setTable(null);
      setSchema(null);
    } finally {
      setBusy(false);
    }
  };

  const loadExample = () => {
    setError(null);
    load(exampleUploadTable(), "customer_churn_example.csv");
    setForm((f) => ({
      ...f,
      title: "Subscription customer churn",
      provider: f.provider || "Example provider",
      domain: "Telecom",
      summary: "Subscription customers with plan, fee, tenure, product usage and support tickets, labeled with whether they churned.",
    }));
  };

  const toggle = (name: string, withheld: boolean) => {
    if (!schema) return;
    setSchema({
      ...schema,
      columns: schema.columns.map((c) => (c.name === name ? { ...c, withheld, reason: withheld ? "Withheld by provider" : undefined } : c)),
    });
    setBuilt(null);
  };

  const generate = () => {
    if (!table || !schema) return;
    if (!keptColumns(schema).length) {
      setError("Include at least one column in the preview.");
      return;
    }
    setError(null);
    setBusy(true);
    setTimeout(() => {
      try {
        setBuilt(buildPreview(table, schema, Math.floor(Math.random() * 1e6)));
        const kept = keptColumns(schema);
        if (!kept.some((c) => c.name === form.target)) setForm((f) => ({ ...f, target: kept[kept.length - 1].name }));
      } catch {
        setError("Preview generation failed on this file. Try withholding free-text columns and generate again.");
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schema || !built) return;
    const errs: Record<string, string> = {};
    const title = form.title.trim();
    const price = Number(form.price);
    if (title.length < 3 || title.length > 80) errs.title = "Use 3 to 80 characters.";
    if (form.provider.trim().length > 60) errs.provider = "Use at most 60 characters.";
    if (form.summary.trim().length < 10 || form.summary.trim().length > 280) errs.summary = "Use 10 to 280 characters.";
    if (!Number.isInteger(price) || price < 1 || price > 100000) errs.price = "Enter a whole number from 1 to 100,000.";
    if (!form.target) errs.target = "Choose a column.";
    setFormErrors(errs);
    if (Object.keys(errs).length) return;

    const listing: Listing = {
      id: `yours-${Date.now().toString(36)}`,
      source: "yours",
      title,
      provider: form.provider.trim() || "You",
      domain: form.domain,
      summary: form.summary.trim(),
      suggestedTarget: form.target,
      priceUsd: price,
      createdAt: Date.now(),
      schema,
      preview: built.preview,
      fidelity: built.fidelity,
    };
    setBusy(true);
    try {
      await store.saveListing(listing, built.raw as Row[]);
      await refreshListings();
      setPublished(listing);
    } catch {
      setError("Could not save to browser storage. Private browsing or a full disk can block it. Nothing was published.");
    } finally {
      setBusy(false);
    }
  };

  if (published) {
    return (
      <div className="max-w-2xl space-y-5">
        <Notice tone="ok">
          Listed &quot;{published.title}&quot;. The catalog now shows its schema and {published.preview.rows.length.toLocaleString()}-row synthetic preview. Its raw rows are saved only in this browser.
        </Notice>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" className="btn btn-primary" onClick={() => go("catalog", published.id)}>
            View in catalog
          </button>
          <button type="button" className="btn" onClick={() => go("run", published.id)}>
            Run a job on it
          </button>
          <button type="button" className="btn" onClick={reset}>
            List another dataset
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">List a dataset</h2>
        <p className="mt-2 text-muted">
          Choose a CSV. Everything below runs on your device: the file is parsed, profiled and modeled in this tab and is never uploaded.
        </p>
      </div>

      <section aria-labelledby="step1" className="space-y-4">
        <h3 id="step1" className="font-semibold">
          <span className="mr-2 font-mono text-sm text-accent">01</span>Choose data
        </h3>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="btn btn-primary cursor-pointer">
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            Choose a CSV file
          </label>
          <button type="button" className="btn" onClick={loadExample}>
            Use an example file
          </button>
          {table ? (
            <span className="text-sm text-muted">
              <span className="font-mono text-ink">{fileName}</span>, {table.rows.length.toLocaleString()} rows, {table.columns.length} columns.{" "}
              <button type="button" className="underline underline-offset-2" onClick={reset}>
                Start over
              </button>
            </span>
          ) : (
            <span className="text-sm text-muted">Up to 5 MB, {MAX_ROWS.toLocaleString()} rows, {MAX_COLS} columns, with a header row.</span>
          )}
        </div>
        {busy && !schema ? <div className="skeleton h-24 w-full" /> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
      </section>

      {schema ? (
        <section aria-labelledby="step2" className="space-y-4">
          <h3 id="step2" className="font-semibold">
            <span className="mr-2 font-mono text-sm text-accent">02</span>Review the schema
          </h3>
          <p className="max-w-2xl text-sm text-muted">
            This is the only description of your data the marketplace receives. Columns flagged as identifiers or personal data are withheld automatically. You can withhold any other column too.
          </p>
          <SchemaTable schema={schema} editable onToggle={toggle} />
          <button type="button" className="btn btn-primary" onClick={generate} disabled={busy}>
            {busy ? "Generating preview" : built ? "Regenerate preview" : "Generate synthetic preview"}
          </button>
          {busy && schema ? <div className="skeleton h-32 w-full" /> : null}
        </section>
      ) : null}

      {built && schema ? (
        <section aria-labelledby="step3" className="space-y-6">
          <h3 id="step3" className="font-semibold">
            <span className="mr-2 font-mono text-sm text-accent">03</span>Check the preview
          </h3>
          <FidelitySummary fidelity={built.fidelity} copiesRemoved={built.preview.copiesRemoved} rows={built.preview.rows.length} />
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="min-w-0">
              <FidelityColumns fidelity={built.fidelity} />
            </div>
            <div className="min-w-0">
              <PreviewTable columns={built.preview.columns} rows={built.preview.rows} limit={10} />
            </div>
          </div>
        </section>
      ) : null}

      {built && schema ? (
        <section aria-labelledby="step4" className="space-y-4">
          <h3 id="step4" className="font-semibold">
            <span className="mr-2 font-mono text-sm text-accent">04</span>Publish
          </h3>
          <form onSubmit={publish} noValidate className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <Field label="Title" error={formErrors.title}>
              <input className="field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={80} required />
            </Field>
            <Field label="Provider name (optional)" error={formErrors.provider}>
              <input className="field" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} maxLength={60} />
            </Field>
            <Field label="Domain">
              <select className="field" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })}>
                {DOMAINS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Price per compute job, USD (simulated)" error={formErrors.price}>
              <input className="field" inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label="Suggested label column" error={formErrors.target}>
              <select className="field" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })}>
                {keptColumns(schema).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Summary for buyers" error={formErrors.summary}>
                <textarea className="field min-h-24" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} maxLength={280} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Publish listing
              </button>
            </div>
          </form>
          {error ? <Notice tone="error">{error}</Notice> : null}
        </section>
      ) : null}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-sm text-warn">{error}</span> : null}
    </label>
  );
}
