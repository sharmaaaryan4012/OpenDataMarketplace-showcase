import type { Row, Table } from "./csv.ts";
import { mulberry32, normal, pick, weighted, type Rng } from "./random.ts";

// Demo datasets generated on the fly from a fixed seed. They contain no real
// people. Each has realistic dependence between columns, a label worth
// predicting, and personal-data columns the introspector should withhold.

const FIRST = ["Maya", "Liam", "Ana", "Noah", "Priya", "Owen", "Leila", "Mateo", "Grace", "Ravi", "Chloe", "Daniel", "Amara", "Ethan", "Sofia", "Kenji", "Nora", "Isaac", "Zara", "Lucas", "Hana", "Omar", "Elena", "Theo", "Ines", "Caleb", "Mei", "Jonas", "Aisha", "Felix"];
const LAST = ["Patel", "Nguyen", "Garcia", "Okafor", "Kim", "Silva", "Novak", "Haddad", "Brennan", "Ivanova", "Mensah", "Lindqvist", "Moreau", "Tanaka", "Reyes", "Schmidt", "Abara", "Kowalski", "Duarte", "Fischer", "Rahman", "Costa", "Walsh", "Yilmaz", "Sato", "Ortiz", "Bauer", "Chen", "Adeyemi", "Larsen"];

function person(rng: Rng): [string, string] {
  const f = pick(rng, FIRST);
  const l = pick(rng, LAST);
  return [`${f} ${l}`, `${f}.${l}${Math.floor(rng() * 90 + 10)}@example.com`.toLowerCase()];
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round = (x: number, d = 0) => Math.round(x * 10 ** d) / 10 ** d;

export interface SampleDataset {
  id: string;
  title: string;
  provider: string;
  domain: string;
  summary: string;
  suggestedTarget: string;
  priceUsd: number;
  build: () => Table;
}

function hospital(n: number, seed: number): Table {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  for (let i = 0; i < n; i++) {
    const [name, email] = person(rng);
    const age = Math.round(clamp(62 + normal(rng) * 14, 18, 97));
    const diagnosis = weighted(rng, ["circulatory", "respiratory", "diabetes", "digestive", "injury", "other"], [30, 16, 14, 12, 10, 18]);
    const prior = Math.min(9, Math.floor(-Math.log(1 - rng()) * (0.6 + (age - 40) / 60)));
    const los = Math.round(clamp(Math.exp(1.2 + 0.25 * normal(rng) + 0.04 * prior + (diagnosis === "injury" ? 0.3 : 0)), 1, 30));
    const hba1c = diagnosis === "diabetes" || rng() < 0.15 ? round(clamp(7.4 + normal(rng) * 1.3, 4.8, 13), 1) : null;
    const insulin = hba1c !== null && hba1c > 7.5 ? weighted(rng, ["steady", "up", "down"], [5, 3, 1]) : weighted(rng, ["none", "steady"], [8, 2]);
    const discharge = weighted(rng, ["home", "home_health", "skilled_nursing", "rehab"], [age > 80 ? 3 : 7, 2, age > 75 ? 3 : 1, 1]);
    const logit = -2.6 + 0.022 * (age - 60) + 0.38 * prior + 0.05 * los + (hba1c !== null ? 0.18 * (hba1c - 7) : 0) + (discharge === "skilled_nursing" ? 0.5 : 0);
    rows.push({
      patient_id: `P${(100000 + i).toString()}`,
      patient_name: name,
      email,
      age,
      sex: rng() < 0.52 ? "F" : "M",
      diagnosis_group: diagnosis,
      prior_admissions: prior,
      length_of_stay_days: los,
      hba1c,
      insulin,
      discharge_to: discharge,
      readmitted_30d: rng() < sigmoid(logit) ? 1 : 0,
    });
  }
  return { columns: Object.keys(rows[0]), rows };
}

function transactions(n: number, seed: number): Table {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  for (let i = 0; i < n; i++) {
    const [name] = person(rng);
    const fraudish = rng() < 0.06;
    const category = weighted(rng, ["grocery", "fuel", "restaurant", "online_retail", "electronics", "travel", "gift_cards"], fraudish ? [1, 1, 1, 4, 3, 2, 3] : [26, 14, 18, 20, 6, 8, 2]);
    const hour = fraudish ? Math.floor(weighted(rng, [1, 3, 11, 20], [3, 4, 2, 2]) + rng() * 3) % 24 : Math.floor(clamp(14 + normal(rng) * 4.5, 0, 23.99));
    const amount = round(Math.exp((fraudish ? 4.6 : 3.4) + normal(rng) * (fraudish ? 0.9 : 0.8)), 2);
    const distance = round(Math.exp((fraudish ? 3.5 : 1.6) + normal(rng) * 1.1), 1);
    const foreign = rng() < (fraudish ? 0.35 : 0.04) ? 1 : 0;
    const present = rng() < (category === "online_retail" ? 0.02 : fraudish ? 0.2 : 0.85) ? 1 : 0;
    rows.push({
      txn_id: `T${(5000000 + i * 7).toString()}`,
      cardholder_name: name,
      amount_usd: amount,
      merchant_category: category,
      hour_of_day: hour,
      distance_from_home_km: distance,
      card_present: present,
      foreign_merchant: foreign,
      is_fraud: fraudish && rng() < 0.85 ? 1 : rng() < 0.004 ? 1 : 0,
    });
  }
  return { columns: Object.keys(rows[0]), rows };
}

function loans(n: number, seed: number): Table {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  const industries = ["restaurant", "retail", "construction", "professional_services", "healthcare", "manufacturing", "transport"];
  const states = ["TX", "CA", "IL", "NY", "FL", "GA", "OH", "WA", "CO", "NC"];
  for (let i = 0; i < n; i++) {
    const industry = pick(rng, industries);
    const years = Math.round(clamp(Math.exp(1.7 + normal(rng) * 0.75), 0, 45));
    const revenue = Math.round(Math.exp(6.1 + 0.03 * years + normal(rng) * 0.7));
    const credit = Math.round(clamp(690 + 4 * Math.min(years, 15) + normal(rng) * 48, 520, 830));
    const amount = Math.round(clamp(revenue * (0.12 + rng() * 0.25), 10, 2500));
    const term = weighted(rng, [12, 24, 36, 60, 120], [1, 3, 4, 3, 1]);
    const logit = -1.4 - 0.018 * (credit - 690) - 0.06 * years + 0.9 * (amount / revenue) + (industry === "restaurant" ? 0.5 : 0) + (industry === "construction" ? 0.3 : 0);
    rows.push({
      loan_id: `L-${(20000 + i).toString()}`,
      business_name: `${pick(rng, LAST)} ${pick(rng, ["Holdings", "and Sons", "Co", "Group", "Studio", "Works", "Partners"])}`,
      phone: `(${pick(rng, ["312", "512", "415", "646", "305"])}) 555-${(100 + Math.floor(rng() * 9900)).toString().padStart(4, "0")}`,
      industry,
      state: pick(rng, states),
      years_in_business: years,
      annual_revenue_k: revenue,
      loan_amount_k: amount,
      term_months: term,
      credit_score: credit,
      delinquent_90d: rng() < sigmoid(logit) ? 1 : 0,
    });
  }
  return { columns: Object.keys(rows[0]), rows };
}

function churn(n: number, seed: number): Table {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  for (let i = 0; i < n; i++) {
    const [name, email] = person(rng);
    const tenure = Math.round(clamp(Math.exp(2.6 + normal(rng) * 0.9), 1, 96));
    const plan = weighted(rng, ["basic", "standard", "premium"], [5, 4, 2]);
    const monthly = round((plan === "basic" ? 19 : plan === "standard" ? 39 : 79) + normal(rng) * 3, 2);
    const tickets = Math.min(12, Math.floor(-Math.log(1 - rng()) * 1.2));
    const logins = Math.round(clamp(18 - tickets + normal(rng) * 6 + Math.log(tenure) * 2, 0, 60));
    const logit = -0.8 - 0.035 * tenure + 0.35 * tickets - 0.06 * logins + (plan === "basic" ? 0.4 : 0);
    rows.push({
      customer_id: `C${(300000 + i).toString()}`,
      full_name: name,
      email,
      plan,
      monthly_fee_usd: monthly,
      tenure_months: tenure,
      logins_last_30d: logins,
      support_tickets_90d: tickets,
      region: weighted(rng, ["north_america", "europe", "asia_pacific", "latin_america"], [5, 3, 2, 1]),
      churned: rng() < sigmoid(logit) ? 1 : 0,
    });
  }
  return { columns: Object.keys(rows[0]), rows };
}

export const SAMPLE_DATASETS: SampleDataset[] = [
  {
    id: "sample-readmissions",
    title: "30-day hospital readmissions",
    provider: "Demo regional hospital network",
    domain: "Healthcare",
    summary: "Inpatient discharges with diagnosis group, prior admissions, length of stay, HbA1c and whether the patient was readmitted within 30 days.",
    suggestedTarget: "readmitted_30d",
    priceUsd: 400,
    build: () => hospital(2000, 11),
  },
  {
    id: "sample-card-fraud",
    title: "Card transactions with fraud labels",
    provider: "Demo card issuer",
    domain: "Financial services",
    summary: "Card transactions with merchant category, hour, distance from home, card-present flag and a confirmed fraud label.",
    suggestedTarget: "is_fraud",
    priceUsd: 650,
    build: () => transactions(2500, 23),
  },
  {
    id: "sample-sba-loans",
    title: "Small business loan performance",
    provider: "Demo community lender",
    domain: "Lending",
    summary: "Small business term loans with industry, time in business, revenue, credit score and 90-day delinquency outcome.",
    suggestedTarget: "delinquent_90d",
    priceUsd: 300,
    build: () => loans(1800, 37),
  },
];

// Raw file a visitor can load in the "List a dataset" flow.
export function exampleUploadTable(): Table {
  return churn(1500, 51);
}
