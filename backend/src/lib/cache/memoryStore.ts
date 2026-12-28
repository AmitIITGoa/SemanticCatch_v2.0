import crypto from "crypto";
import type {
  CacheStatsSnapshot,
  CacheStore,
  CacheTotals,
  NewCacheEntry,
  StoredCacheEntry,
} from "./store";
import { MAX_LOGS, emptyTotals, rankMatches, tallyLog } from "./storeShared";
import type { CacheEntry, RequestLogEntry, SimilarityMatch } from "./types";

// Local, in-process store (fallback when REDIS_URL is not set): lost on restart.
export class MemoryCacheStore implements CacheStore {
  private entries: CacheEntry[] = [];
  private logs: RequestLogEntry[] = []; // newest first
  private totals: CacheTotals = emptyTotals();

  private pruneExpired(): void {
    const now = Date.now();
    this.entries = this.entries.filter((e) => e.expiresAt === null || e.expiresAt > now);
  }

  async insert(entry: NewCacheEntry): Promise<CacheEntry> {
    const saved: CacheEntry = {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      hitCount: 0,
      lastHitAt: null,
    };
    this.entries.push(saved);
    return saved;
  }

  async query(
    embedding: number[],
    namespace: string,
    embeddingModel: string,
    topK = 5
  ): Promise<SimilarityMatch[]> {
    this.pruneExpired();
    return rankMatches(
      this.entries.filter((e) => e.namespace === namespace),
      embedding,
      embeddingModel,
      topK
    );
  }

  async incrementHit(entryId: string): Promise<void> {
    const e = this.entries.find((x) => x.id === entryId);
    if (e) {
      e.hitCount += 1;
      e.lastHitAt = Date.now();
    }
  }

  async delete(entryId: string): Promise<boolean> {
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== entryId);
    return this.entries.length < before;
  }

  async flushNamespace(namespace: string): Promise<number> {
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.namespace !== namespace);
    return before - this.entries.length;
  }

  async flushAll(resetStats = false): Promise<number> {
    const n = this.entries.length;
    this.entries = [];
    if (resetStats) {
      this.logs = [];
      this.totals = emptyTotals();
    }
    return n;
  }

  async listEntries(): Promise<StoredCacheEntry[]> {
    this.pruneExpired();
    return this.entries.map(({ embedding: _embedding, ...rest }) => rest);
  }

  async recordLog(log: RequestLogEntry): Promise<void> {
    this.logs.unshift(log);
    if (this.logs.length > MAX_LOGS) this.logs.length = MAX_LOGS;
    tallyLog(this.totals, log);
  }

  async getStatsSnapshot(): Promise<CacheStatsSnapshot> {
    this.pruneExpired();
    return {
      totals: { ...this.totals },
      logs: [...this.logs],
      totalEntries: this.entries.length,
      activeNamespaces: new Set(this.entries.map((e) => e.namespace)).size,
    };
  }
}
