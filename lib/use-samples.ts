"use client";

import { useEffect, useState } from "react";
import { buildSample, type SampleBundle } from "./catalog";
import { SAMPLE_DATASETS } from "./samples";
import { introspect } from "./schema";

let cache: SampleBundle[] | null = null;

// Builds the sample listings (introspection, synthesis, fidelity) once per
// page load, after first paint so the skeleton shows instead of a freeze.
export function useSamples(): SampleBundle[] | null {
  const [samples, setSamples] = useState<SampleBundle[] | null>(cache);
  useEffect(() => {
    if (cache) return;
    const t = setTimeout(() => {
      cache = SAMPLE_DATASETS.map((s) => buildSample(s, introspect));
      setSamples(cache);
    }, 30);
    return () => clearTimeout(t);
  }, []);
  return samples;
}
