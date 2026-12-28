import type { ModelOption } from "./types";

interface ModelOptionsProps {
  models: ModelOption[];
  current: string;
}

/** `<option>` list for a model `<select>`; falls back to the current value when no models are loaded. */
export function ModelOptions({ models, current }: ModelOptionsProps) {
  if (models.length === 0) return <option value={current}>{current}</option>;

  return (
    <>
      {models.map((m) => (
        <option key={m.name} value={m.name}>
          {m.name} {m.parameterSize ? `(${m.parameterSize})` : ""}
        </option>
      ))}
    </>
  );
}
