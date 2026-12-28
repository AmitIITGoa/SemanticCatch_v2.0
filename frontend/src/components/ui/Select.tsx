import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./Select.module.css";

type SelectVariant = "bare" | "boxed";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  variant?: SelectVariant;
}

export function Select({ variant = "boxed", className, ...rest }: SelectProps) {
  return <select className={cn(styles[variant], className)} {...rest} />;
}
