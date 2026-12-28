import { useEffect, useRef, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./TextArea.module.css";

const MAX_HEIGHT_PX = 200;

/** Textarea that grows with its content up to MAX_HEIGHT_PX. */
export function TextArea({
  className,
  value,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  return <textarea ref={ref} rows={1} value={value} className={cn(styles.textarea, className)} {...rest} />;
}
