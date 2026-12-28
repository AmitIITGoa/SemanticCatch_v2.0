import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./RangeField.module.css";

type RangeFieldTone = "ink" | "accent" | "warn";

interface RangeFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  tone?: RangeFieldTone;
  hint?: ReactNode;
}

export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  tone = "ink",
  hint,
}: RangeFieldProps) {
  const id = useId();

  return (
    <div>
      <div className={styles.header}>
        <label htmlFor={id}>{label}</label>
        <span className={cn(styles.value, styles[tone])}>{value.toFixed(2)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={styles.input}
      />
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
