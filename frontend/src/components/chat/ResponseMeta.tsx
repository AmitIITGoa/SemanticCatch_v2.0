import { cn } from "@/lib/cn";
import { PATH_META } from "./pathMeta";
import type { UiChatMessage } from "./types";
import styles from "./ResponseMeta.module.css";

interface ResponseMetaProps {
  msg: UiChatMessage;
}

export function ResponseMeta({ msg }: ResponseMetaProps) {
  const cache = msg.cache;
  if (!cache) return null;

  const meta = PATH_META[cache.path];
  const score =
    cache.similarityScore !== null ? `${(cache.similarityScore * 100).toFixed(1)}% match` : null;
  const modelName = cache.path === "ADAPT" ? msg.adaptModel ?? msg.model : msg.model;
  const savedTokens = msg.tokensSaved?.totalTokens ?? 0;

  return (
    <div className={styles.root}>
      <div className={styles.top}>
        <span className={cn(styles.path, styles[meta.tone])}>
          {meta.icon}
          {meta.label}
          {score && <span className={styles.score}>· {score}</span>}
        </span>
        <span className={styles.latency}>
          {modelName ? `${modelName} · ` : ""}
          {msg.latencyMs} ms
        </span>
      </div>

      <div className={styles.tokens}>
        <span>
          Tokens used <span className={styles.strong}>{msg.tokensUsed?.totalTokens ?? 0}</span>
          {cache.path !== "REUSE" && msg.tokensUsed && (
            <span className={styles.faint}>
              {" "}
              ({msg.tokensUsed.promptTokens} in / {msg.tokensUsed.completionTokens} out)
            </span>
          )}
        </span>
        <span>
          Tokens saved{" "}
          <span className={cn(styles.strong, savedTokens > 0 && styles.saved)}>{savedTokens}</span>
        </span>
      </div>

    </div>
  );
}
