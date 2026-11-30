// Output policy for the clean room. Only a small, numbers-only object may
// leave: this bounds how much of the raw data a buyer's code can smuggle out
// as a "model".

export const OUTPUT_LIMITS = {
  maxNumbers: 256,
  maxKeyChars: 4096,
  maxDepth: 4,
  keyPattern: /^[A-Za-z0-9_.:=\- ]{1,80}$/,
};

export interface PolicyResult {
  ok: boolean;
  numbers: number;
  keyChars: number;
  violations: string[];
}

export function checkOutput(output: unknown): PolicyResult {
  const violations: string[] = [];
  let numbers = 0;
  let keyChars = 0;

  const walk = (v: unknown, path: string, depth: number) => {
    if (violations.length > 4) return;
    if (depth > OUTPUT_LIMITS.maxDepth) {
      violations.push(`${path} is nested deeper than ${OUTPUT_LIMITS.maxDepth} levels`);
      return;
    }
    if (typeof v === "number") {
      if (!Number.isFinite(v)) violations.push(`${path} is not a finite number`);
      numbers++;
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${path}[${i}]`, depth + 1));
      return;
    }
    if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
      for (const [k, x] of Object.entries(v)) {
        keyChars += k.length;
        if (!OUTPUT_LIMITS.keyPattern.test(k)) violations.push(`key "${k.slice(0, 24)}" at ${path} has characters outside the allowed set`);
        walk(x, `${path}.${k}`, depth + 1);
      }
      return;
    }
    const kind = v === null ? "null" : typeof v;
    violations.push(`${path} is a ${kind}; only numbers can leave the clean room`);
  };

  if (!output || typeof output !== "object" || Array.isArray(output)) {
    violations.push("train() must return an object such as { weights, metrics }");
  } else {
    walk(output, "output", 0);
  }
  if (numbers > OUTPUT_LIMITS.maxNumbers) violations.push(`output holds ${numbers} numbers; the limit is ${OUTPUT_LIMITS.maxNumbers}`);
  if (keyChars > OUTPUT_LIMITS.maxKeyChars) violations.push(`output keys total ${keyChars} characters; the limit is ${OUTPUT_LIMITS.maxKeyChars}`);
  return { ok: violations.length === 0, numbers, keyChars, violations };
}
