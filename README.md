# TOUDM: The Open Universal Data Marketplace

A private data marketplace for proprietary tabular data. Buyers evaluate a dataset through a synthetic preview, then pay to train their model in a clean room the raw data never leaves. Only model weights come back.

[Live MVP](https://toudm.saaryan.com/) · [Marketplace](https://toudm.saaryan.com/marketplace/) · [Portfolio](https://www.saaryan.com/)

## Why

Hospitals, lenders and other enterprises hold valuable tables they cannot share: privacy law (HIPAA, GDPR, CCPA), piracy risk and re-identification risk all block it. Buyers, in turn, will not pay for data they cannot inspect. TOUDM separates discovery from execution. Buyers judge a statistically faithful synthetic preview, and the purchased computation runs next to the data instead of the data moving to the buyer.

## What the MVP does

The live site is a static Next.js app. Every step runs in the visitor's browser, so it costs nothing to host and nothing a visitor opens is uploaded.

1. **Introspect.** Parse a CSV, infer column types, ranges, levels and missing rates, and withhold identifier and personal-data columns (emails, phone numbers, national IDs, names, unique record IDs, high-cardinality text).
2. **Preview.** Fit a Gaussian copula to the kept columns and sample up to 1,000 synthetic rows. Any row identical to a raw record is dropped.
3. **Score.** Report per-column fidelity as 1 minus the Kolmogorov-Smirnov statistic (numeric) or 1 minus total variation distance (categorical), plus the mean gap in pairwise rank correlation.
4. **Run a job.** The buyer writes or picks an algorithm, tests it on the preview, then funds a simulated escrow hold. The job is locked to the SHA-256 digest of the code.
5. **Clean room.** A Web Worker boots the code and reports its digest. Raw rows are sent only if it matches. Network and messaging APIs inside the worker are replaced with blocking stubs, and the result must pass an output policy (numbers only, at most 256 of them). The worker is then terminated.
6. **Settle.** `PENDING_ESCROW -> PROVISIONING -> COMPUTING -> SETTLED`, or `FAILED` at any step, which voids the hold.

Three generated sample datasets ship with the site (hospital readmissions, card fraud, small business loans). They contain no real people.

### MVP versus production design

| Part | In this MVP | Production design |
| :--- | :--- | :--- |
| Schema introspection | Browser, on the chosen CSV | Flask edge node in the provider's network |
| Synthetic preview | Gaussian copula in the browser | TabDDPM diffusion model on the edge node |
| Catalog and ledger | Browser storage behind `MarketStore` | FastAPI broker with PostgreSQL 16 (no raw rows) |
| Escrow | Simulated hold, capture, void | Stripe Connect payment intents |
| Attestation | SHA-256 of booted code checked before data is sent | AWS-signed Nitro attestation document (PCR0, PCR1, PCR2) |
| Clean room | Sandboxed Web Worker plus output policy | AWS Nitro Enclave over AF_VSOCK with an eBPF egress filter |

The browser clean room demonstrates the protocol. It is not a hardware security boundary.

## Project structure

```text
app/                 Next.js App Router pages (home, marketplace, terms, privacy, 404, robots, sitemap)
components/          Site chrome, charts, live preview
components/market/   Catalog, list-a-dataset flow, job runner, job history
lib/                 Engine, framework-free TypeScript
  csv.ts             RFC 4180 parser and writer
  schema.ts          Column introspection and personal-data detection
  synth.ts           Gaussian copula synthesizer
  fidelity.ts        KS, TVD and rank-correlation fidelity
  cleanroom.ts       Web Worker clean room with attestation and egress stubs
  policy.ts          Output policy
  jobs.ts            Job and escrow state machine
  store.ts           MarketStore interface and browser implementation
  samples.ts         Seeded demo datasets
  templates.ts       Starter algorithms
tests/               node:test suite for the engine
public/              llms.txt, llms-full.txt, Open Graph image, icons
```

## Run it

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # engine tests
npm run build    # static export to out/
```

## Deploy

The build is a static export (`output: "export"`), so it deploys to Vercel's free tier with no configuration: import the repository, keep the defaults, and add the `toudm.saaryan.com` domain. The canonical URL lives in `lib/site.ts`.

## Next steps toward the full product

- Hosted broker (FastAPI on Render with Postgres) implementing `MarketStore`, so listings and jobs are shared between visitors.
- Provider edge node packaged as a container, with TabDDPM previews.
- Stripe Connect escrow in test mode.
- Nitro Enclave clean room with attestation verification and the eBPF egress filter.

## Author

Designed and built by [Aaryan Sharma](https://www.saaryan.com/).
