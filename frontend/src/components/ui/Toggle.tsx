import { cn } from "@/lib/cn";
import styles from "./Toggle.module.css";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  title?: string;
}

export function Toggle({ checked, onChange, label, title }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      title={title}
      onClick={() => onChange(!checked)}
      className={styles.toggle}
    >
      <span className={cn(styles.track, checked && styles.trackOn)}>
        <span className={cn(styles.thumb, checked && styles.thumbOn)} />
      </span>
      {label}
    </button>
  );
}
