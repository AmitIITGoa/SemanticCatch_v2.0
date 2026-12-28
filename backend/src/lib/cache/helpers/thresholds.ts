export const REUSE_THRESHOLD = Number(process.env.SEMANTIC_CACHE_REUSE_THRESHOLD ?? 0.9);
export const ADAPT_THRESHOLD = Number(process.env.SEMANTIC_CACHE_ADAPT_THRESHOLD ?? 0.5);
export const DEFAULT_TTL = Number(process.env.SEMANTIC_CACHE_DEFAULT_TTL_SECONDS ?? 10800); // 3 hours
export const TOP_K = 5;

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

// Keep thresholds in a sane range; adapt must stay below reuse
export function clampThresholds(reuse?: number, adapt?: number) {
  const reuseThreshold = isNum(reuse) ? Math.min(0.99, Math.max(0.55, reuse)) : REUSE_THRESHOLD;
  const max = reuseThreshold - 0.02;
  const adaptThreshold = isNum(adapt)
    ? Math.min(max, Math.max(0.4, adapt))
    : Math.min(max, ADAPT_THRESHOLD);
  return { reuseThreshold, adaptThreshold };
}
