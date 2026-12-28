import type { CacheTotals } from "./store";
import type { CacheEntry, RequestLogEntry, SimilarityMatch } from "./types";

// Logic shared by every CacheStore implementation (memory, Redis)

export const MAX_LOGS = 200;

export const emptyTotals = (): CacheTotals => ({
  totalRequests: 0,
  reuseCount: 0,
  adaptCount: 0,
  adaptRejectedCount: 0,
  generateCount: 0,
  bypassCount: 0,
  tokensUsedPrompt: 0,
  tokensUsedCompletion: 0,
  tokensSavedPrompt: 0,
  tokensSavedCompletion: 0,
  reuseLatencySumMs: 0,
  adaptLatencySumMs: 0,
  generateLatencySumMs: 0,
});

function cosine(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

/** Best `topK` entries (already filtered to the right namespace) by cosine similarity. */
export function rankMatches(
  entries: CacheEntry[],
  embedding: number[],
  embeddingModel: string,
  topK: number
): SimilarityMatch[] {
  return entries
    .filter((e) => e.embeddingModel === embeddingModel)
    .map((e) => ({
      id: e.id,
      score: cosine(embedding, e.embedding),
      promptText: e.promptText,
      responseText: e.responseText,
      tokens: e.tokens,
      hitCount: e.hitCount,
      createdAt: e.createdAt,
      expiresAt: e.expiresAt,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/** Adds one request log into running totals (mutates `t`). */
export function tallyLog(t: CacheTotals, log: RequestLogEntry): void {
  t.totalRequests += 1;
  t.tokensUsedPrompt += log.tokensUsed.promptTokens;
  t.tokensUsedCompletion += log.tokensUsed.completionTokens;
  t.tokensSavedPrompt += log.tokensSaved.promptTokens;
  t.tokensSavedCompletion += log.tokensSaved.completionTokens;

  switch (log.path) {
    case "REUSE":
      t.reuseCount++;
      t.reuseLatencySumMs += log.latencyMs;
      break;
    case "ADAPT":
      t.adaptCount++;
      t.adaptLatencySumMs += log.latencyMs;
      break;
    case "ADAPT_REJECTED":
      t.adaptRejectedCount++;
      t.generateLatencySumMs += log.latencyMs;
      break;
    case "GENERATE":
      t.generateCount++;
      t.generateLatencySumMs += log.latencyMs;
      break;
    case "BYPASS":
      t.bypassCount++;
      break;
  }
}
