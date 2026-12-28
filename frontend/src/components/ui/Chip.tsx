import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./Chip.module.css";

type ChipSize = "sm" | "md";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: ChipSize;
}

export function Chip({ size = "md", type = "button", className, ...rest }: ChipProps) {
  return <button type={type} className={cn(styles.chip, styles[size], className)} {...rest} />;
}
