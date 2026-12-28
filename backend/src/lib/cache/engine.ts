import { defaultModel } from "../groq";
import { adaptCachedAnswer } from "./adapter";
import { embedText } from "./embeddings";
import { isSafeToCache, passesReuseChecks } from "./gate";
import {
  DEFAULT_TTL,
  TOP_K,
  ZERO_TOKENS,
  FinishContext,
  addTokens,
  avg,
  callLlm,
  clampThresholds,
  finishRequest,
  pct,
  safe,
  subtractTokens,
} from "./helpers";
import {
  buildCacheKey,
  extractConversationContext,
  extractSystemPrompt,
  extractUserPrompt,
} from "./keyBuilder";
import { getVectorStore } from "./store";
import { classifyTtl } from "./ttlClassifier";
import { CacheAnalytics, ChatMessage, RoutedChatResponse, SimilarityMatch } from "./types";

export type { RoutedChatResponse } from "./types";

const DEFAULT_ADAPT_MODEL = process.env.ADAPT_MODEL?.trim() || defaultModel();

interface ChatParams {
  messages: ChatMessage[];
  model: string;
  adaptModel?: string;
  temperature?: number;
  maxTokens?: number | null;
  reuseThreshold?: number;
  adaptThreshold?: number;
  bypassCache?: boolean;
}

export class CacheEngine {
  private store = getVectorStore();

  async routeChatRequest(params: ChatParams): Promise<RoutedChatResponse> {
    const promptText = extractUserPrompt(params.messages);
    const cacheKey = buildCacheKey({
      model: params.model,
      temperature: params.temperature,
      maxTokens: params.maxTokens,
      systemPrompt: extractSystemPrompt(params.messages),
      conversationContext: extractConversationContext(params.messages),
    });
    const { reuseThreshold, adaptThreshold } = clampThresholds(
      params.reuseThreshold,
      params.adaptThreshold
    );
    const adaptModel = params.adaptModel?.trim() || DEFAULT_ADAPT_MODEL;
    const ttlTier = classifyTtl(promptText).tier;

    // Shared context used by every exit path (see helpers/finish.ts)
    const ctx: FinishContext = {
      store: this.store,
      getAnalytics: () => this.getAnalytics(),
      start: performance.now(),
      promptText,
      namespace: cacheKey.namespace,
      reuseThreshold,
      adaptThreshold,
      ttlTier,
    };

    // 1. Safety gate / manual bypass -> straight to LLM, nothing cached
    const safety = params.bypassCache
      ? { safe: false, reason: "Cache bypassed by user" }
      : isSafeToCache(params.messages);

    if (!safety.safe) {
      const llm = await callLlm(params);
      return finishRequest(ctx, {
        path: params.bypassCache ? "BYPASS" : "GENERATE",
        content: llm.content,
        model: llm.model,
        score: null,
        ttlTier: params.bypassCache ? "bypass" : "nocache",
        reason: safety.reason,
        used: llm.tokens,
      });
    }

    // 2. Embed + similarity search
    const { embedding, embeddingModel } = await embedText(promptText);
    let matches: SimilarityMatch[] = [];
    if (embedding.length > 0) {
      try {
        matches = await this.store.query(embedding, cacheKey.namespace, embeddingModel, TOP_K);
      } catch (err) {
        console.error("Cache lookup failed, falling back to LLM:", err);
      }
    }
    const best = matches[0] ?? null;
    const score = best?.score ?? 0;
    const matched = best && { id: best.id, prompt: best.promptText };
    let reason: string | undefined;

    // 3. REUSE: close match that passes safety checks
    if (best && score >= reuseThreshold) {
      const check = passesReuseChecks(best.promptText, promptText);
      if (check.safe) {
        await safe("Record hit", () => this.store.incrementHit(best.id));
        return finishRequest(ctx, {
          path: "REUSE",
          content: best.responseText,
          model: params.model,
          score,
          matched,
          used: ZERO_TOKENS,
          saved: best.tokens,
        });
      }
      reason = `Reuse check failed (${check.reason}); routed to Adapt`;
    }

    // 4. ADAPT: small model rewrites cached answers for the new question
    let adaptSpent = ZERO_TOKENS;
    let adaptRejected = false;
    const candidates = matches.filter((m) => m.score >= adaptThreshold);

    if (best && candidates.length > 0) {
      const adapted = await adaptCachedAnswer({
        candidates: candidates.map((m) => ({
          question: m.promptText,
          answer: m.responseText,
          score: m.score,
        })),
        newQuestion: promptText,
        adaptModel,
      });
      adaptSpent = adapted.tokens;

      if (adapted.accepted) {
        await safe("Record hit", () => this.store.incrementHit(best.id));
        const ttl = classifyTtl(promptText, DEFAULT_TTL);
        await safe("Store adapted entry", () =>
          this.store.insert({
            namespace: cacheKey.namespace,
            model: cacheKey.model,
            temperature: cacheKey.temperature,
            maxTokens: cacheKey.maxTokens,
            systemPromptHash: cacheKey.systemPromptHash,
            promptText,
            responseText: adapted.adaptedAnswer,
            embedding,
            embeddingModel,
            tokens: adapted.tokens,
            expiresAt: ttl.ttlSeconds > 0 ? Date.now() + ttl.ttlSeconds * 1000 : null,
            ttlSeconds: ttl.ttlSeconds,
            ttlTier: ttl.tier,
          })
        );
        return finishRequest(ctx, {
          path: "ADAPT",
          content: adapted.adaptedAnswer,
          model: params.model,
          adaptModel: adapted.model,
          score,
          matched,
          reason,
          used: adapted.tokens,
          saved: subtractTokens(best.tokens, adapted.tokens),
        });
      }
      adaptRejected = true;
      reason = adapted.reason ?? "Small model rejected adaptation";
    }

    // 5. GENERATE: ask the main model, then cache the answer
    const llm = await callLlm(params);
    let savedId: string | null = null;

    if (llm.content.trim() && embedding.length > 0) {
      const ttl = classifyTtl(promptText, DEFAULT_TTL);
      await safe("Store entry", async () => {
        const saved = await this.store.insert({
          namespace: cacheKey.namespace,
          model: cacheKey.model,
          temperature: cacheKey.temperature,
          maxTokens: cacheKey.maxTokens,
          systemPromptHash: cacheKey.systemPromptHash,
          promptText,
          responseText: llm.content,
          embedding,
          embeddingModel,
          tokens: llm.tokens,
          expiresAt: ttl.ttlSeconds > 0 ? Date.now() + ttl.ttlSeconds * 1000 : null,
          ttlSeconds: ttl.ttlSeconds,
          ttlTier: ttl.tier,
        });
        savedId = saved.id;
      });
    }

    return finishRequest(ctx, {
      path: adaptRejected ? "ADAPT_REJECTED" : "GENERATE",
      content: llm.content,
      model: llm.model,
      adaptModel: adaptRejected ? adaptModel : undefined,
      score,
      matched: { id: savedId, prompt: best?.promptText },
      reason,
      used: addTokens(adaptSpent, llm.tokens),
    });
  }

  async getAnalytics(): Promise<CacheAnalytics> {
    const { totals: t, logs, totalEntries, activeNamespaces } =
      await this.store.getStatsSnapshot();

    const used = t.tokensUsedPrompt + t.tokensUsedCompletion;
    const saved = t.tokensSavedPrompt + t.tokensSavedCompletion;
    const adaptAttempts = t.adaptCount + t.adaptRejectedCount;
    const misses = t.generateCount + t.adaptRejectedCount;

    return {
      totalRequests: t.totalRequests,
      reuseCount: t.reuseCount,
      adaptCount: t.adaptCount,
      adaptRejectedCount: t.adaptRejectedCount,
      generateCount: t.generateCount,
      bypassCount: t.bypassCount,
      adaptRejectionRate: pct(t.adaptRejectedCount, adaptAttempts),
      hitRate: pct(t.reuseCount + t.adaptCount, t.totalRequests),
      tokensUsedTotal: used,
      tokensUsedPrompt: t.tokensUsedPrompt,
      tokensUsedCompletion: t.tokensUsedCompletion,
      tokensSavedTotal: saved,
      tokensSavedPrompt: t.tokensSavedPrompt,
      tokensSavedCompletion: t.tokensSavedCompletion,
      tokenSavingsPercent: pct(saved, used + saved),
      avgReuseLatencyMs: avg(t.reuseLatencySumMs, t.reuseCount),
      avgAdaptLatencyMs: avg(t.adaptLatencySumMs, t.adaptCount),
      avgGenerateLatencyMs: avg(t.generateLatencySumMs, misses),
      totalEntries,
      activeNamespaces,
      recentLogs: logs,
    };
  }

  listEntries() {
    return this.store.listEntries();
  }

  deleteEntry(id: string) {
    return this.store.delete(id);
  }

  flushNamespace(namespace: string) {
    return this.store.flushNamespace(namespace);
  }

  flushAll(resetStats = false) {
    return this.store.flushAll(resetStats);
  }
}

export const cacheEngine = new CacheEngine();
