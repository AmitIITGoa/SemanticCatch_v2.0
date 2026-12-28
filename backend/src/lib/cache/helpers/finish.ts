import crypto from "crypto";
import { CacheStore } from "../store";
import {
  CacheAnalytics,
  CachePath,
  RequestLogEntry,
  RoutedChatResponse,
  TokenUsage,
} from "../types";
import { ZERO_TOKENS } from "./tokens";
import { safe } from "./safe";

// Values shared by every exit path of a single request
export interface FinishContext {
  store: CacheStore;
  getAnalytics: () => Promise<CacheAnalytics>;
  start: number;
  promptText: string;
  namespace: string;
  reuseThreshold: number;
  adaptThreshold: number;
  ttlTier: string;
}

// Values that differ per exit path
export interface FinishArgs {
  path: CachePath;
  content: string;
  model: string;
  adaptModel?: string;
  score: number | null;
  matched?: { id: string | null; prompt?: string } | null;
  ttlTier?: string;
  reason?: string;
  used: TokenUsage;
  saved?: TokenUsage;
}

// Logs the request and builds the response (shared by every path)
export async function finishRequest(
  ctx: FinishContext,
  r: FinishArgs
): Promise<RoutedChatResponse> {
  const latencyMs = Math.max(1, Math.round(performance.now() - ctx.start));
  const tokensSaved = r.saved ?? ZERO_TOKENS;
  const tier = r.ttlTier ?? ctx.ttlTier;
  const requestId = crypto.randomUUID();

  await safe("Record log", () =>
    ctx.store.recordLog({
      id: requestId,
      timestamp: Date.now(),
      promptText: ctx.promptText,
      matchedPromptText: r.matched?.prompt,
      matchedEntryId: r.matched?.id ?? null,
      model: r.model,
      adaptModel: r.adaptModel,
      namespace: ctx.namespace,
      path: r.path,
      similarityScore: r.score,
      reuseThreshold: ctx.reuseThreshold,
      adaptThreshold: ctx.adaptThreshold,
      latencyMs,
      tokensUsed: r.used,
      tokensSaved,
      ttlTier: tier,
      reason: r.reason,
    } satisfies RequestLogEntry)
  );

  return {
    content: r.content,
    model: r.model,
    adaptModel: r.adaptModel,
    path: r.path,
    similarityScore: r.score,
    reuseThreshold: ctx.reuseThreshold,
    adaptThreshold: ctx.adaptThreshold,
    namespace: ctx.namespace,
    matchedPrompt: r.matched?.prompt ?? null,
    matchedEntryId: r.matched?.id ?? null,
    ttlTier: tier,
    reason: r.reason,
    latencyMs,
    tokensUsed: r.used,
    tokensSaved,
    analytics: await ctx.getAnalytics(),
    requestId,
  };
}
