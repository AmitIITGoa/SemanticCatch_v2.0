import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./StatCard.module.css";

interface StatCardProps {
  label: string;
  value: string;
  sub: string;
  icon: ReactNode;
  highlight?: boolean;
}

export function StatCard({ label, value, sub, icon, highlight = false }: StatCardProps) {
  return (
    <div className={cn(styles.card, highlight && styles.highlight)}>
      <div className={styles.header}>
        <span>{label}</span>
        <span className={styles.icon}>{icon}</span>
      </div>
      <div className={styles.value}>{value}</div>
      <div className={styles.sub}>{sub}</div>
    </div>
  );
}
