import crypto from "crypto";
import Redis from "ioredis";
import type {
  CacheStatsSnapshot,
  CacheStore,
  CacheTotals,
  NewCacheEntry,
  StoredCacheEntry,
} from "./store";
import { MAX_LOGS, emptyTotals, rankMatches, tallyLog } from "./storeShared";
import type { CacheEntry, RequestLogEntry, SimilarityMatch } from "./types";

// Redis keys:
//   sc:e:<id>      JSON entry, expires with its own TTL
//   sc:ids         set of all entry ids        (stale ids are pruned lazily)
//   sc:ns:<ns>     set of entry ids per namespace
//   sc:totals      hash of running counters
//   sc:logs        capped list of recent request logs (newest first)
const entryKey = (id: string) => `sc:e:${id}`;
const nsKey = (ns: string) => `sc:ns:${ns}`;
const IDS = "sc:ids";
const TOTALS = "sc:totals";
const LOGS = "sc:logs";

export class RedisCacheStore implements CacheStore {
  private redis: Redis;

  constructor(url: string) {
    // Fail fast when Redis is down (no long retry loops blocking GraphQL).
    this.redis = new Redis(url, {
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
      connectTimeout: 5_000,
      retryStrategy: (attempt) => (attempt > 3 ? null : Math.min(attempt * 200, 1_000)),
    });
    this.redis.on("error", (err) => console.error("[redis]", err.message));
  }

  /** Loads entries for `ids`; ids whose key already expired are removed from the index sets. */
  private async load(ids: string[], indexKeys: string[]): Promise<CacheEntry[]> {
    if (ids.length === 0) return [];
    const raw = await this.redis.mget(ids.map(entryKey));
    const entries: CacheEntry[] = [];
    const stale: string[] = [];
    raw.forEach((json, i) => (json ? entries.push(JSON.parse(json)) : stale.push(ids[i])));
    if (stale.length > 0) {
      await Promise.all(indexKeys.map((k) => this.redis.srem(k, ...stale)));
    }
    return entries;
  }

  async insert(entry: NewCacheEntry): Promise<CacheEntry> {
    const saved: CacheEntry = {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      hitCount: 0,
      lastHitAt: null,
    };
    // Redis deletes the key itself when the entry's TTL (default 3h) runs out,
    // so no manual pruning is needed; index sets are cleaned lazily in load().
    const ttlMs = saved.expiresAt === null ? 0 : saved.expiresAt - Date.now();
    const tx = this.redis.multi();
    if (ttlMs > 0) tx.set(entryKey(saved.id), JSON.stringify(saved), "PX", ttlMs);
    else if (saved.expiresAt === null) tx.set(entryKey(saved.id), JSON.stringify(saved));
    tx.sadd(IDS, saved.id).sadd(nsKey(saved.namespace), saved.id);
    await tx.exec();
    return saved;
  }

  async query(
    embedding: number[],
    namespace: string,
    embeddingModel: string,
    topK = 5
  ): Promise<SimilarityMatch[]> {
    // Fetch only this namespace's entries, then rank by cosine similarity in Node
    const ids = await this.redis.smembers(nsKey(namespace));
    const entries = await this.load(ids, [nsKey(namespace), IDS]);
    return rankMatches(entries, embedding, embeddingModel, topK);
  }

  async incrementHit(entryId: string): Promise<void> {
    const json = await this.redis.get(entryKey(entryId));
    if (!json) return;
    const e: CacheEntry = JSON.parse(json);
    e.hitCount += 1;
    e.lastHitAt = Date.now();
    await this.redis.set(entryKey(entryId), JSON.stringify(e), "KEEPTTL");
  }

  async delete(entryId: string): Promise<boolean> {
    const json = await this.redis.get(entryKey(entryId));
    if (!json) return false;
    const e: CacheEntry = JSON.parse(json);
    await this.redis
      .multi()
      .del(entryKey(entryId))
      .srem(IDS, entryId)
      .srem(nsKey(e.namespace), entryId)
      .exec();
    return true;
  }

  async flushNamespace(namespace: string): Promise<number> {
    const ids = await this.redis.smembers(nsKey(namespace));
    const live = await this.load(ids, [nsKey(namespace), IDS]);
    if (ids.length > 0) {
      await this.redis
        .multi()
        .del(...ids.map(entryKey))
        .srem(IDS, ...ids)
        .del(nsKey(namespace))
        .exec();
    }
    return live.length;
  }

  async flushAll(resetStats = false): Promise<number> {
    const entries = await this.load(await this.redis.smembers(IDS), [IDS]);
    const keys = [
      ...entries.map((e) => entryKey(e.id)),
      ...new Set(entries.map((e) => nsKey(e.namespace))),
      IDS,
      ...(resetStats ? [TOTALS, LOGS] : []),
    ];
    await this.redis.del(...keys);
    return entries.length;
  }

  async listEntries(): Promise<StoredCacheEntry[]> {
    const entries = await this.load(await this.redis.smembers(IDS), [IDS]);
    return entries.map(({ embedding: _embedding, ...rest }) => rest);
  }

  async recordLog(log: RequestLogEntry): Promise<void> {
    // Compute this request's counter increments, then apply them atomically
    // with HINCRBYFLOAT so concurrent requests don't overwrite each other.
    const delta = emptyTotals();
    tallyLog(delta, log);
    const tx = this.redis.multi();
    for (const [field, value] of Object.entries(delta)) {
      if (value !== 0) tx.hincrbyfloat(TOTALS, field, value);
    }
    tx.lpush(LOGS, JSON.stringify(log)).ltrim(LOGS, 0, MAX_LOGS - 1);
    await tx.exec();
  }

  async getStatsSnapshot(): Promise<CacheStatsSnapshot> {
    const [rawTotals, rawLogs, entries] = await Promise.all([
      this.redis.hgetall(TOTALS),
      this.redis.lrange(LOGS, 0, MAX_LOGS - 1),
      this.listEntries(),
    ]);
    const totals = emptyTotals();
    for (const key of Object.keys(totals) as Array<keyof CacheTotals>) {
      totals[key] = Number(rawTotals[key] ?? 0);
    }
    return {
      totals,
      logs: rawLogs.map((l) => JSON.parse(l)),
      totalEntries: entries.length,
      activeNamespaces: new Set(entries.map((e) => e.namespace)).size,
    };
  }
}
