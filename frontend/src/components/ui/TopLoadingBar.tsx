"use client";

import styles from "./TopLoadingBar.module.css";

interface TopLoadingBarProps {
  active: boolean;
}

export function TopLoadingBar({ active }: TopLoadingBarProps) {
  if (!active) return null;

  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label="Loading"
      aria-valuetext="Loading"
    >
      <span className={styles.bar} />
    </div>
  );
}
