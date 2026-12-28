import type { CacheStatsSnapshot, CacheStore, NewCacheEntry, StoredCacheEntry } from "./store";
import type { RequestLogEntry, SimilarityMatch } from "./types";

function isRedisFailure(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as Error;
  const msg = e.message ?? "";
  return (
    e.name === "MaxRetriesPerRequestError" ||
    msg.includes("ECONNREFUSED") ||
    msg.includes("ENOTFOUND") ||
    msg.includes("Connection is closed") ||
    msg.includes("Stream isn't writeable")
  );
}

/** Tries Redis first; on connection errors, switches to in-memory for the process lifetime. */
export class FallbackCacheStore implements CacheStore {
  private useMemory = false;
  private warned = false;

  constructor(
    private redis: CacheStore,
    private memory: CacheStore
  ) {}

  private active(): CacheStore {
    return this.useMemory ? this.memory : this.redis;
  }

  private async run<T>(op: (store: CacheStore) => Promise<T>): Promise<T> {
    if (this.useMemory) return op(this.memory);
    try {
      return await op(this.redis);
    } catch (err) {
      if (!isRedisFailure(err)) throw err;
      if (!this.warned) {
        this.warned = true;
        console.warn(
          "[cache] Redis is unreachable — using in-memory cache. Start Redis or unset REDIS_URL."
        );
      }
      this.useMemory = true;
      return op(this.memory);
    }
  }

  insert(entry: NewCacheEntry) {
    return this.run((s) => s.insert(entry));
  }

  query(embedding: number[], namespace: string, embeddingModel: string, topK?: number) {
    return this.run((s) => s.query(embedding, namespace, embeddingModel, topK));
  }

  incrementHit(entryId: string) {
    return this.run((s) => s.incrementHit(entryId));
  }

  delete(entryId: string) {
    return this.run((s) => s.delete(entryId));
  }

  flushNamespace(namespace: string) {
    return this.run((s) => s.flushNamespace(namespace));
  }

  flushAll(resetStats?: boolean) {
    return this.run((s) => s.flushAll(resetStats));
  }

  listEntries() {
    return this.run((s) => s.listEntries());
  }

  recordLog(log: RequestLogEntry) {
    return this.run((s) => s.recordLog(log));
  }

  getStatsSnapshot(): Promise<CacheStatsSnapshot> {
    return this.run((s) => s.getStatsSnapshot());
  }
}