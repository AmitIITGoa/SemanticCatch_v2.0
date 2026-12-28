"use client";

import { Database, RotateCcw, Trash2 } from "lucide-react";
import type { CacheAnalytics, CacheEntry } from "@/lib/types";
import { EmptyState, IconButton } from "@/components/ui";
import { CacheEntryCard } from "./CacheEntryCard";
import styles from "./CacheInspector.module.css";

type PublicCacheEntry = Omit<CacheEntry, "embedding">;

interface CacheInspectorProps {
  analytics: CacheAnalytics;
  entries: PublicCacheEntry[];
  onDeleteEntry: (id: string) => Promise<void>;
  onFlushAll: (resetStats: boolean) => Promise<void>;
}

export function CacheInspector({ entries, onDeleteEntry, onFlushAll }: CacheInspectorProps) {
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <div className={styles.tabs}>
          <span className={styles.tabLabel}>
            <Database className={styles.tabIcon} />
            Cache ({entries.length})
          </span>
        </div>

        <IconButton
          label="Flush all cached vectors"
          icon={<Trash2 className={styles.actionIcon} />}
          tone="danger"
          onClick={() => onFlushAll(false)}
        />
        <IconButton
          label="Flush cache and reset token counters"
          icon={<RotateCcw className={styles.actionIcon} />}
          tone="warn"
          onClick={() => onFlushAll(true)}
        />
      </div>

      <div className={styles.body}>
        {entries.length === 0 ? (
          <EmptyState
            icon={Database}
            title="No cache entries yet"
            description="Ask a standalone question to populate the store."
          />
        ) : (
          entries.map((entry) => <CacheEntryCard key={entry.id} entry={entry} onDelete={onDeleteEntry} />)
        )}
      </div>
    </div>
  );
}