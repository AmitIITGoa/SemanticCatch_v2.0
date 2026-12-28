import { RangeField, Select, TextInput, Toggle } from "@/components/ui";
import { ModelOptions } from "./ModelOptions";
import type { ModelOption } from "./types";
import styles from "./TuningPopover.module.css";

interface TuningPopoverProps {
  models: ModelOption[];
  adaptModel: string;
  onSelectAdaptModel: (model: string) => void;
  temperature: number;
  onChangeTemperature: (v: number) => void;
  reuseThreshold: number;
  onChangeReuseThreshold: (v: number) => void;
  adaptThreshold: number;
  onChangeAdaptThreshold: (v: number) => void;
  bypassCache: boolean;
  onToggleBypass: (v: boolean) => void;
  multiTurnMode: boolean;
  onToggleMultiTurnMode: (v: boolean) => void;
  systemPrompt: string;
  onChangeSystemPrompt: (v: string) => void;
}

export function TuningPopover(props: TuningPopoverProps) {
  const { reuseThreshold, adaptThreshold } = props;

  return (
    <div className={styles.root}>
      <div className={styles.mobileToggles}>
        <Toggle checked={props.multiTurnMode} onChange={props.onToggleMultiTurnMode} label="Multi-turn" />
        <Toggle checked={props.bypassCache} onChange={props.onToggleBypass} label="Bypass" />
      </div>

      <div className={styles.fields}>
        <div>
          <label className={styles.label} htmlFor="adapt-model">
            Adapt model (Path B)
          </label>
          <Select
            id="adapt-model"
            value={props.adaptModel}
            onChange={(e) => props.onSelectAdaptModel(e.target.value)}
            className={styles.adaptSelect}
          >
            <ModelOptions models={props.models} current={props.adaptModel} />
          </Select>
        </div>

        <RangeField
          label="Temperature"
          value={props.temperature}
          onChange={props.onChangeTemperature}
          min={0}
          max={1}
          step={0.05}
        />

        <RangeField
          label="Reuse threshold"
          tone="accent"
          value={reuseThreshold}
          onChange={props.onChangeReuseThreshold}
          min={0.75}
          max={0.98}
          step={0.01}
          hint={<>Score ≥ {reuseThreshold.toFixed(2)} returns the saved answer (0 tokens).</>}
        />

        <RangeField
          label="Adapt threshold"
          tone="warn"
          value={adaptThreshold}
          onChange={props.onChangeAdaptThreshold}
          min={0.5}
          max={Math.max(0.55, reuseThreshold - 0.02)}
          step={0.01}
          hint={
            <>
              {adaptThreshold.toFixed(2)} to &lt;{reuseThreshold.toFixed(2)} adapts via the small
              model.
            </>
          }
        />

        <div className={styles.fullRow}>
          <label className={styles.label} htmlFor="system-prompt">
            System prompt (hashed into cache namespace)
          </label>
          <TextInput
            id="system-prompt"
            value={props.systemPrompt}
            onChange={(e) => props.onChangeSystemPrompt(e.target.value)}
            placeholder="You are a concise, helpful AI assistant."
            className={styles.promptInput}
          />
        </div>
      </div>
    </div>
  );
}
