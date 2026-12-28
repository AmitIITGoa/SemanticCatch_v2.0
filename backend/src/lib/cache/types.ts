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

export interface CacheKey {
  model: string;
  temperature: number;
  maxTokens: number | null;
  systemPromptHash: string;
  namespace: string;
}

export interface CacheEntry {
  id: string;
  namespace: string;
  model: string;
  temperature: number;
  maxTokens: number | null;
  systemPromptHash: string;
  promptText: string;
  responseText: string;
  embedding: number[];
  embeddingModel: string;
  tokens: TokenUsage;
  createdAt: number;
  expiresAt: number | null;
  ttlSeconds: number;
  ttlTier: "factual" | "standard" | "volatile" | "nocache";
  hitCount: number;
  lastHitAt: number | null;
}

export interface SimilarityMatch {
  id: string;
  score: number;
  promptText: string;
  responseText: string;
  tokens: TokenUsage;
  hitCount: number;
  createdAt: number;
  expiresAt: number | null;
}

export interface RequestLogEntry {
  id: string;
  timestamp: number;
  promptText: string;
  matchedPromptText?: string;
  matchedEntryId: string | null;
  model: string;
  adaptModel?: string;
  namespace: string;
  path: CachePath;
  similarityScore: number | null;
  reuseThreshold: number;
  adaptThreshold: number;
  latencyMs: number;
  tokensUsed: TokenUsage;
  tokensSaved: TokenUsage;
  ttlTier: string;
  reason?: string;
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
  recentLogs: RequestLogEntry[];
}

export interface RoutedChatResponse {
  content: string;
  model: string;
  adaptModel?: string;
  path: CachePath;
  similarityScore: number | null;
  reuseThreshold: number;
  adaptThreshold: number;
  namespace: string;
  matchedPrompt: string | null;
  matchedEntryId: string | null;
  ttlTier: string;
  reason?: string;
  latencyMs: number;
  tokensUsed: TokenUsage;
  tokensSaved: TokenUsage;
  analytics: CacheAnalytics;
  /** Per-request id (also used for internal request logs). */
  requestId: string;
}
