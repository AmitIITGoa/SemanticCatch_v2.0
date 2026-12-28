export interface TtlClassification {
  tier: "factual" | "standard" | "volatile" | "nocache";
  ttlSeconds: number;
  reason: string;
}

const VOLATILE_PATTERNS = [
  /\b(today|tonight|now|currently|right now|latest|breaking|live|real-time|realtime)\b/i,
  /\b(weather|temperature outside|stock price|crypto price|bitcoin price|exchange rate|score)\b/i,
  /\b(this week|this month|this year|yesterday|tomorrow)\b/i,
];

const FACTUAL_PATTERNS = [
  /\b(what is|explain|define|how does|difference between|compare|tutorial|example of|syntax)\b/i,
  /\b(algorithm|data structure|python|javascript|typescript|react|next\.?js|sql|docker|kubernetes)\b/i,
  /\b(write a function|implement|refactor|code|regex|formula)\b/i,
];

/**
 * Classifies a user prompt into a TTL tier so time-sensitive queries expire quickly
 * while stable factual/coding queries stay cached longer.
 */
export function classifyTtl(prompt: string, defaultTtlSeconds = 10800): TtlClassification {
  const trimmed = prompt.trim();

  if (VOLATILE_PATTERNS.some((re) => re.test(trimmed))) {
    return {
      tier: "volatile",
      ttlSeconds: 300, // 5 minutes
      reason: "Time-sensitive / dynamic query detected",
    };
  }

  if (FACTUAL_PATTERNS.some((re) => re.test(trimmed))) {
    return {
      tier: "factual",
      ttlSeconds: defaultTtlSeconds,
      reason: "Stable factual or technical query",
    };
  }

  return {
    tier: "standard",
    ttlSeconds: defaultTtlSeconds,
    reason: "Standard query TTL",
  };
}
