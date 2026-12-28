import type { CacheAnalytics } from "@/lib/types";
import { cn } from "@/lib/cn";
import styles from "./RoutingBar.module.css";

interface RoutingBarProps {
  analytics: CacheAnalytics;
}

function formatMs(v: number): string {
  return v > 0 ? `${Math.round(v)}ms` : "—";
}

interface LegendItemProps {
  label: string;
  count: number;
  avgLatencyMs: number;
  dotClass: string;
}

function LegendItem({ label, count, avgLatencyMs, dotClass }: LegendItemProps) {
  return (
    <div>
      <div className={styles.legendLabel}>
        <span className={cn(styles.dot, dotClass)} /> {label}
      </div>
      <div className={styles.legendValue}>
        {count}
        <span className={styles.legendLatency}>{formatMs(avgLatencyMs)}</span>
      </div>
    </div>
  );
}

/** Stacked bar + legend showing how requests were routed (reuse / adapt / generate). */
export function RoutingBar({ analytics }: RoutingBarProps) {
  const generateCount = analytics.generateCount + analytics.adaptRejectedCount;
  const total = Math.max(1, analytics.reuseCount + analytics.adaptCount + generateCount);
  const pct = (n: number) => `${(n / total) * 100}%`;

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <span>Routing</span>
        <span className={styles.rejected}>
          Rejected adapts: {analytics.adaptRejectedCount} ({analytics.adaptRejectionRate.toFixed(0)}%)
        </span>
      </div>

      <div className={styles.bar}>
        <div className={cn(styles.segment, styles.reuse)} style={{ width: pct(analytics.reuseCount) }} />
        <div className={cn(styles.segment, styles.adapt)} style={{ width: pct(analytics.adaptCount) }} />
        <div className={cn(styles.segment, styles.generate)} style={{ width: pct(generateCount) }} />
      </div>

      <div className={styles.legend}>
        <LegendItem
          label="Reuse"
          count={analytics.reuseCount}
          avgLatencyMs={analytics.avgReuseLatencyMs}
          dotClass={styles.reuse}
        />
        <LegendItem
          label="Adapt"
          count={analytics.adaptCount}
          avgLatencyMs={analytics.avgAdaptLatencyMs}
          dotClass={styles.adapt}
        />
        <LegendItem
          label="Generate"
          count={generateCount}
          avgLatencyMs={analytics.avgGenerateLatencyMs}
          dotClass={styles.generate}
        />
      </div>
    </div>
  );
}
