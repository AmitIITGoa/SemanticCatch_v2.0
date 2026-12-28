import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./Tag.module.css";

export type TagTone = "neutral" | "ink" | "accent" | "warn" | "danger";

interface TagProps {
  children: ReactNode;
  tone?: TagTone;
  icon?: ReactNode;
  mono?: boolean;
  bold?: boolean;
}

export function Tag({ children, tone = "neutral", icon, mono, bold }: TagProps) {
  return (
    <span className={cn(styles.tag, styles[tone], mono && styles.mono, bold && styles.bold)}>
      {icon}
      {children}
    </span>
  );
}
