import styles from "./TypingIndicator.module.css";

interface TypingIndicatorProps {
  label: string;
}

export function TypingIndicator({ label }: TypingIndicatorProps) {
  return (
    <div className={styles.root}>
      <span className={styles.dots}>
        <span className="sc-dot" />
        <span className="sc-dot" />
        <span className="sc-dot" />
      </span>
      {label}
    </div>
  );
}
