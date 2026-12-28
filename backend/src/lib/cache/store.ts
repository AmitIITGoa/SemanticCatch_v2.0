import { FallbackCacheStore } from "./fallbackStore";
import { MemoryCacheStore } from "./memoryStore";
import { RedisCacheStore } from "./redisStore";
import type {
  CacheEntry,
  RequestLogEntry,
  SimilarityMatch,
} from "./types";

export interface CacheTotals {
  totalRequests: number;
  reuseCount: number;
  adaptCount: number;
  adaptRejectedCount: number;
  generateCount: number;
  bypassCount: number;
  tokensUsedPrompt: number;
  tokensUsedCompletion: number;
  tokensSavedPrompt: number;
  tokensSavedCompletion: number;
  reuseLatencySumMs: number;
  adaptLatencySumMs: number;
  generateLatencySumMs: number;
}

export type NewCacheEntry = Omit<
  CacheEntry,
  "id" | "createdAt" | "hitCount" | "lastHitAt"
>;

export type StoredCacheEntry = Omit<CacheEntry, "embedding">;

export interface CacheStatsSnapshot {
  totals: CacheTotals;
  logs: RequestLogEntry[];
  totalEntries: number;
  activeNamespaces: number;
}

export interface CacheStore {
  insert(entry: NewCacheEntry): Promise<CacheEntry>;
  query(
    embedding: number[],
    namespace: string,
    embeddingModel: string,
    topK?: number
  ): Promise<SimilarityMatch[]>;
  incrementHit(entryId: string): Promise<void>;
  delete(entryId: string): Promise<boolean>;
  flushNamespace(namespace: string): Promise<number>;
  flushAll(resetStats?: boolean): Promise<number>;
  listEntries(): Promise<StoredCacheEntry[]>;
  recordLog(log: RequestLogEntry): Promise<void>;
  getStatsSnapshot(): Promise<CacheStatsSnapshot>;
}

// REDIS_URL set → Redis with in-memory fallback if the server is not running.
const redisUrl = process.env.REDIS_URL?.trim();
const memory = new MemoryCacheStore();
const store: CacheStore = redisUrl
  ? new FallbackCacheStore(new RedisCacheStore(redisUrl), memory)
  : memory;

export function getVectorStore(): CacheStore {
  return store;
}
