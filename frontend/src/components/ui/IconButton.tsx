import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./IconButton.module.css";

type IconButtonVariant = "ghost" | "solid";
type IconButtonTone = "default" | "danger" | "warn";
type IconButtonSize = "xs" | "sm" | "md";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  tone?: IconButtonTone;
  size?: IconButtonSize;
}

export function IconButton({
  label,
  icon,
  variant = "ghost",
  tone = "default",
  size = "md",
  title,
  type = "button",
  className,
  ...rest
}: IconButtonProps) {
  const variantClass =
    variant === "solid" ? styles.solid : cn(styles.ghost, styles[size], styles[tone]);

  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      className={cn(variantClass, className)}
      {...rest}
    >
      {icon}
    </button>
  );
}
