import { Layers } from "lucide-react";
import { cn } from "@/lib/cn";
import styles from "./BrandMark.module.css";

type BrandMarkVariant = "solid" | "outline";
type BrandMarkSize = "md" | "lg";

interface BrandMarkProps {
  variant?: BrandMarkVariant;
  size?: BrandMarkSize;
  className?: string;
}

export function BrandMark({ variant = "solid", size = "md", className }: BrandMarkProps) {
  return (
    <div className={cn(styles.mark, (variant === "solid" ? styles.filled : styles.bordered), styles[size], className)}>
      <Layers className={styles.icon} />
    </div>
  );
}
