import { Clock, Layers, Trash2 } from "lucide-react";
import type { CacheEntry } from "@/lib/types";
import { IconButton, Tag } from "@/components/ui";
import { formatTtlRemaining } from "./format";
import styles from "./CacheEntryCard.module.css";

type PublicCacheEntry = Omit<CacheEntry, "embedding">;

interface CacheEntryCardProps {
  entry: PublicCacheEntry;
  onDelete: (id: string) => Promise<void>;
}

export function CacheEntryCard({ entry, onDelete }: CacheEntryCardProps) {
  return (
    <div className={styles.card}>
      <div className={styles.top}>
        <p className={styles.prompt}>{entry.promptText}</p>
        <IconButton
          label="Delete entry"
          icon={<Trash2 className={styles.deleteIcon} />}
          tone="danger"
          size="xs"
          onClick={() => onDelete(entry.id)}
          className={styles.delete}
        />
      </div>
      <p className={styles.response}>{entry.responseText}</p>
      <div className={styles.tags}>
        <Tag tone="ink" mono>
          {entry.model}
        </Tag>
        <Tag icon={<Layers className={styles.tagIcon} />} mono>
          {entry.namespace.slice(0, 8)}
        </Tag>
        <Tag tone="accent">
          {entry.hitCount} {entry.hitCount === 1 ? "hit" : "hits"}
        </Tag>
        <Tag>{entry.tokens.totalTokens} tok</Tag>
        <Tag icon={<Clock className={styles.tagIcon} />}>
          {entry.ttlTier} ({formatTtlRemaining(entry.expiresAt)})
        </Tag>
      </div>
    </div>
  );
}
