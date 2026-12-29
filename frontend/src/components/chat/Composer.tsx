import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Mic, Square } from "lucide-react";
import { Chip, IconButton, TextArea } from "@/components/ui";
import styles from "./Composer.module.css";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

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
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseInputRef = useRef("");

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setVoiceSupported(Boolean(win.SpeechRecognition ?? win.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || "en-US";
    baseInputRef.current = input.trimEnd();
    recognitionRef.current = recognition;

    recognition.onresult = (e) => {
      let spoken = "";
      for (let i = 0; i < e.results.length; i += 1) {
        spoken += e.results[i][0]?.transcript ?? "";
      }
      const prefix = baseInputRef.current;
      const trimmed = spoken.trim();
      setInput(prefix && trimmed ? `${prefix} ${trimmed}` : prefix || trimmed);
    };

    recognition.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setVoiceError("Microphone access denied.");
      } else if (e.error !== "aborted" && e.error !== "no-speech") {
        setVoiceError(`Voice error: ${e.error}`);
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    setVoiceError(null);
    setListening(true);
    recognition.start();
  };

  const submit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    if (listening) recognitionRef.current?.stop();
    setInput("");
    setVoiceError(null);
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
            placeholder={listening ? "Listening…" : "Message SemanticCache"}
            disabled={isLoading}
          />
          {voiceSupported && (
            <IconButton
              label={listening ? "Stop voice input" : "Voice input"}
              icon={
                listening ? (
                  <Square className={styles.stopIcon} fill="currentColor" />
                ) : (
                  <Mic className={styles.sendIcon} />
                )
              }
              onClick={toggleVoice}
              disabled={isLoading}
              className={listening ? styles.micListening : styles.micButton}
            />
          )}
          <IconButton
            type="submit"
            variant="solid"
            label="Send message"
            icon={<ArrowUp className={styles.sendIcon} strokeWidth={2.5} />}
            disabled={isLoading || !input.trim()}
          />
        </form>

        {voiceError && (
          <p className={styles.voiceError} role="alert">
            {voiceError}
          </p>
        )}

        <p className={styles.footnote}>
          Reuse ≥ {reuseThreshold.toFixed(2)} · Adapt {adaptThreshold.toFixed(2)}–
          {reuseThreshold.toFixed(2)} · Generate below. Responses may be inaccurate.
        </p>
      </div>
    </div>
  );
}
