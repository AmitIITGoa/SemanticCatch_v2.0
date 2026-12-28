import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./Button.module.css";

type ButtonVariant = "ghost" | "tab";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  active?: boolean;
}

export function Button({
  variant = "ghost",
  active = false,
  type = "button",
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(styles.base, styles[variant], active && styles.active, className)}
      {...rest}
    />
  );
}
