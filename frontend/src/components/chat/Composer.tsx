import { useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";
import { Chip, IconButton, TextArea } from "@/components/ui";
import styles from "./Composer.module.css";

interface ComposerProps {
  isLoading: boolean;
  /** Follow-up questions generated for the latest answer. */
  suggestions: string[];
  reuseThreshold: number;
  adaptThreshold: number;
  onSendMessage: (text: string) => Promise<void>;
}

export function Composer({
  isLoading,
  suggestions,
  reuseThreshold,
  adaptThreshold,
  onSendMessage,
}: ComposerProps) {
  const [input, setInput] = useState("");

  const submit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    await onSendMessage(trimmed);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className={styles.root}>
      <div className={styles.inner}>
        {suggestions.length > 0 && (
          <div className={styles.quickPrompts}>
            {suggestions.map((question) => (
              <Chip
                key={question}
                size="sm"
                disabled={isLoading}
                onClick={() => onSendMessage(question)}
                className={styles.quickChip}
              >
                {question}
              </Chip>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message SemanticCache"
            disabled={isLoading}
          />
          <IconButton
            type="submit"
            variant="solid"
            label="Send message"
            icon={<ArrowUp className={styles.sendIcon} strokeWidth={2.5} />}
            disabled={isLoading || !input.trim()}
          />
        </form>

        <p className={styles.footnote}>
          Reuse ≥ {reuseThreshold.toFixed(2)} · Adapt {adaptThreshold.toFixed(2)}–
          {reuseThreshold.toFixed(2)} · Generate below. Responses may be inaccurate.
        </p>
      </div>
    </div>
  );
}
