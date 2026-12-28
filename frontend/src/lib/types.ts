export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export type CachePath =
  | "REUSE"
  | "ADAPT"
  | "ADAPT_REJECTED"
  | "GENERATE"
  | "BYPASS";

export interface CacheEntry {
  id: string;
  namespace: string;
  model: string;
  temperature: number;
  maxTokens: number | null;
  systemPromptHash: string;
  promptText: string;
  responseText: string;
  embeddingModel: string;
  tokens: TokenUsage;
  createdAt: number;
  expiresAt: number | null;
  ttlSeconds: number;
  ttlTier: "factual" | "standard" | "volatile" | "nocache";
  hitCount: number;
  lastHitAt: number | null;
}

export interface CacheAnalytics {
  totalRequests: number;
  reuseCount: number;
  adaptCount: number;
  adaptRejectedCount: number;
  generateCount: number;
  bypassCount: number;
  adaptRejectionRate: number;
  hitRate: number;
  tokensUsedTotal: number;
  tokensUsedPrompt: number;
  tokensUsedCompletion: number;
  tokensSavedTotal: number;
  tokensSavedPrompt: number;
  tokensSavedCompletion: number;
  tokenSavingsPercent: number;
  avgReuseLatencyMs: number;
  avgAdaptLatencyMs: number;
  avgGenerateLatencyMs: number;
  totalEntries: number;
  activeNamespaces: number;
}
