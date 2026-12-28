import { Cpu, Gauge, Globe2, TrendingDown, Zap } from "lucide-react";
import type { CacheAnalytics } from "@/lib/types";
import { RoutingBar } from "./RoutingBar";
import { StatCard } from "./StatCard";
import styles from "./TokenTelemetryBar.module.css";

interface TokenTelemetryBarProps {
  analytics: CacheAnalytics;
}

export function TokenTelemetryBar({ analytics }: TokenTelemetryBarProps) {
  const totalTokens = analytics.tokensUsedTotal + analytics.tokensSavedTotal;

  return (
    <div className={styles.root}>
      <div className={styles.scope}>
        <Globe2 aria-hidden="true" />
        <span>Global analytics · All users</span>
      </div>
      <div className={styles.cards}>
        <StatCard
          label="Tokens used"
          value={analytics.tokensUsedTotal.toLocaleString()}
          sub={`${analytics.tokensUsedPrompt.toLocaleString()} in · ${analytics.tokensUsedCompletion.toLocaleString()} out`}
          icon={<Cpu className={styles.icon} />}
        />
        <StatCard
          label="Tokens saved"
          value={analytics.tokensSavedTotal.toLocaleString()}
          sub={`of ${totalTokens.toLocaleString()} total`}
          icon={<Zap className={styles.icon} />}
          highlight
        />
        <StatCard
          label="Reduction"
          value={`${analytics.tokenSavingsPercent.toFixed(1)}%`}
          sub="vs. no cache"
          icon={<TrendingDown className={styles.icon} />}
        />
        <StatCard
          label="Hit rate"
          value={`${analytics.hitRate.toFixed(0)}%`}
          sub={`${analytics.totalRequests} requests`}
          icon={<Gauge className={styles.icon} />}
        />
      </div>

      <RoutingBar analytics={analytics} />
    </div>
  );
}
