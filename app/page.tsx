import type { Metadata } from "next";
import Link from "next/link";
import { LivePreview } from "@/components/live-preview";
import { OG_IMAGES, SITE_DESCRIPTION, SITE_URL, TWITTER_CARD } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "TOUDM | Private data marketplace with synthetic previews and clean-room compute" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: {
    url: `${SITE_URL}/`,
    title: "TOUDM | Private data marketplace with synthetic previews and clean-room compute",
    description: SITE_DESCRIPTION,
    images: OG_IMAGES,
  },
  twitter: {
    ...TWITTER_CARD,
    title: "TOUDM | Private data marketplace with synthetic previews and clean-room compute",
    description: SITE_DESCRIPTION,
  },
};

const STEPS = [
  {
    title: "Introspect locally",
    body: "The provider's edge node reads the table where it lives and publishes only its schema: column types, ranges and category levels. Columns that look like personal data, such as names, emails, phone numbers and record IDs, are withheld.",
  },
  {
    title: "Publish a synthetic preview",
    body: "A generative model learns each column's distribution and the dependence between columns, then samples new rows. Every column is scored against the raw data with the Kolmogorov-Smirnov statistic or total variation distance, and any row identical to a raw record is discarded.",
  },
  {
    title: "Test, then fund",
    body: "The buyer downloads the preview and develops their training code against it. Funding a job places the payment in escrow and locks the job to the SHA-256 digest of that exact code.",
  },
  {
    title: "Train in a clean room",
    body: "The clean room proves which code it booted. Only after the digest matches does the provider stream raw rows in. Outbound network access is blocked, and only a small numbers-only model may leave. The room is then destroyed and escrow settles. Any failure voids the hold.",
  },
];

const STATUS: { part: string; mvp: string; production: string }[] = [
  { part: "Schema introspection", mvp: "Runs in your browser on the CSV you choose", production: "Provider edge node (Flask) against the provider's own database" },
  { part: "Synthetic preview", mvp: "Gaussian copula model, in your browser", production: "TabDDPM tabular diffusion model on the edge node" },
  { part: "Fidelity scoring", mvp: "KS and TVD computed live against the raw rows", production: "Same metrics, computed on the edge node" },
  { part: "Catalog and job ledger", mvp: "Stored in this browser only", production: "FastAPI broker with PostgreSQL 16 (schema and previews, never raw rows)" },
  { part: "Escrow", mvp: "Simulated hold, capture and void. No money moves", production: "Stripe Connect: authorize on submit, capture on settle, cancel on failure" },
  { part: "Attestation", mvp: "SHA-256 of the booted algorithm checked before data is sent", production: "AWS-signed Nitro attestation document with PCR0, PCR1 and PCR2 measurements" },
  { part: "Clean room", mvp: "Sandboxed Web Worker with network APIs disabled and an output policy", production: "AWS Nitro Enclave over AF_VSOCK, with an eBPF traffic-control filter dropping non-loopback egress" },
];

const FAQ = [
  {
    q: "Can a buyer ever see the raw data?",
    a: "No. Buyers see the schema and the synthetic preview. Raw rows only go into a clean room that has proven which code it is running, and only numbers that pass the output policy come out.",
  },
  {
    q: "How close is the preview to the real data?",
    a: "Every listing shows a per-column fidelity score computed against the raw rows, plus how many preview rows were dropped for matching a raw record. The scores on this site are computed in your browser when the page loads, so they are the real numbers for these datasets.",
  },
  {
    q: "Is this a live marketplace?",
    a: "It is a working MVP. Every step of the flow runs, but listings and jobs are stored in your browser, payments are simulated, and the clean room is a browser sandbox. The sample datasets are generated and contain no real people.",
  },
  {
    q: "Does anything I upload leave my device?",
    a: "No. The site is static. Parsing, preview generation, scoring and training all run on your device, and listings you publish are saved to this browser's storage.",
  },
];

export default function Home() {
  return (
    <>
      <section className="border-b border-line">
        <div className="wrap grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow">The Open Universal Data Marketplace</p>
            <h1 className="mt-4 max-w-2xl text-[2.1rem] font-semibold leading-[1.1] tracking-tight sm:text-5xl">
              Sell what your data can teach, without handing over the data.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              TOUDM lets hospitals, lenders and other data owners offer proprietary tables to machine learning buyers. Buyers judge a dataset by a synthetic preview, then pay to train their model in a clean room. Raw rows never leave the owner, and only model weights come back.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/marketplace/" className="btn btn-primary">
                Open the marketplace
              </Link>
              <Link href="/#how-it-works" className="btn">
                How it works
              </Link>
            </div>
          </div>
          <div className="border-l-0 text-sm leading-relaxed text-muted lg:pb-2">
            <p className="eyebrow mb-2 text-ink">Status</p>
            <p>
              Working MVP. Every step runs in your browser, from schema introspection to the clean-room job, so nothing you try here is sent to a server.{" "}
              <Link href="/#design" className="text-ink underline underline-offset-2">
                What is real and what is simulated
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <section className="wrap py-14 sm:py-20" aria-labelledby="live-heading">
        <div className="mb-6 max-w-2xl">
          <p className="eyebrow">Live, computed in your browser</p>
          <h2 id="live-heading" className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            The preview a buyer sees, next to the data they never get
          </h2>
          <p className="mt-3 text-muted">
            Pick a sample dataset and a column. Grey bars are the provider&apos;s raw rows, green bars are the synthetic preview published to the catalog.
          </p>
        </div>
        <LivePreview />
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-y border-line bg-surface" aria-labelledby="how-heading">
        <div className="wrap py-14 sm:py-20">
          <p className="eyebrow">How it works</p>
          <h2 id="how-heading" className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">
            Discovery is separated from execution
          </h2>
          <p className="mt-3 max-w-2xl text-muted">
            The marketplace only ever holds metadata and synthetic rows. Computation happens next to the data, in an environment the buyer cannot reach into.
          </p>
          <ol className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-3">
                <span className="font-mono text-sm text-accent">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-12 flex flex-col gap-3 sm:flex-row">
            <Link href="/marketplace/#run" className="btn btn-primary">
              Run a clean-room job
            </Link>
            <Link href="/marketplace/#sell" className="btn">
              Try it with your own CSV
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap py-14 sm:py-20" aria-labelledby="who-heading">
        <h2 id="who-heading" className="sr-only">
          Who it is for
        </h2>
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <p className="eyebrow">For data providers</p>
            <p className="mt-3 text-lg leading-relaxed">
              Earn from tables you cannot share: patient outcomes, fraud labels, loan performance. Your raw records stay in your environment, buyers never receive a copy, and you are paid when a job settles.
            </p>
          </div>
          <div>
            <p className="eyebrow">For ML buyers</p>
            <p className="mt-3 text-lg leading-relaxed">
              Check a dataset&apos;s shape and signal before paying, build your pipeline against the preview, and get a model trained on the real data. If the run fails, you are not charged.
            </p>
          </div>
        </div>
      </section>

      <section id="design" className="scroll-mt-20 border-t border-line" aria-labelledby="design-heading">
        <div className="wrap py-14 sm:py-20">
          <p className="eyebrow">Design</p>
          <h2 id="design-heading" className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">
            Three environments, one rule: raw rows only move into a verified clean room
          </h2>

          <div className="mt-10 grid gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-3">
            {[
              { name: "Provider network", items: ["Raw database", "Edge node: introspection, preview generation, attestation check"], note: "Raw rows live here" },
              { name: "Broker", items: ["Catalog: schema and synthetic preview", "Job ledger and escrow state machine"], note: "Never holds raw rows" },
              { name: "Clean room", items: ["Buyer algorithm, measured at boot", "No network egress, numbers-only output"], note: "Destroyed after each job" },
            ].map((z) => (
              <div key={z.name} className="bg-bg p-5">
                <p className="font-semibold">{z.name}</p>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  {z.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <p className="mt-4 font-mono text-xs text-accent">{z.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
            Job states follow the broker&apos;s state machine: PENDING_ESCROW, PROVISIONING, COMPUTING, then SETTLED or FAILED. Escrow is captured only on SETTLED and voided on FAILED.
          </p>

          <h3 className="mt-14 text-lg font-semibold">What runs in this MVP, and what the production design uses</h3>
          <div className="mt-4 overflow-x-auto rounded border border-line">
            <table className="table min-w-[40rem]">
              <thead>
                <tr>
                  <th scope="col">Part</th>
                  <th scope="col">In this MVP</th>
                  <th scope="col">Production design</th>
                </tr>
              </thead>
              <tbody>
                {STATUS.map((s) => (
                  <tr key={s.part}>
                    <td className="font-medium">{s.part}</td>
                    <td className="text-muted">{s.mvp}</td>
                    <td className="text-muted">{s.production}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="faq-heading">
        <div className="wrap py-14 sm:py-20">
          <h2 id="faq-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Questions
          </h2>
          <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-2 leading-relaxed text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-12">
            <Link href="/marketplace/" className="btn btn-primary">
              Open the marketplace
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

