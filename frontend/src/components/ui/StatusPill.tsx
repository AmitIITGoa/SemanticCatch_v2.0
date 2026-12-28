import { cn } from "@/lib/cn";
import styles from "./StatusPill.module.css";

interface StatusPillProps {
  ok: boolean;
  okLabel: string;
  badLabel: string;
}

export function StatusPill({ ok, okLabel, badLabel }: StatusPillProps) {
  return (
    <span className={cn(styles.pill, ok ? styles.ok : styles.bad)}>
      <span className={cn(styles.dot, ok ? styles.dotOk : styles.dotBad)} />
      {ok ? okLabel : badLabel}
    </span>
  );
}
