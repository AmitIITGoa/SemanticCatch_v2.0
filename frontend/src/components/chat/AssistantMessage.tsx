"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Square, Volume2 } from "lucide-react";
import { BrandMark, IconButton } from "@/components/ui";
import { MarkdownRenderer } from "@/components/markdown/MarkdownRenderer";
import { ResponseMeta } from "./ResponseMeta";
import type { UiChatMessage } from "./types";
import styles from "./AssistantMessage.module.css";

interface AssistantMessageProps {
  msg: UiChatMessage;
}

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " Code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_~>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function AssistantMessage({ msg }: AssistantMessageProps) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setTtsSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (utteranceRef.current && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        utteranceRef.current = null;
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable or denied
    }
  };

  const handleToggleSpeak = () => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;

    if (speaking) {
      utteranceRef.current = null;
      synth.cancel();
      setSpeaking(false);
      return;
    }

    synth.cancel();
    const spokenText = stripMarkdownForSpeech(msg.content);
    if (!spokenText) return;

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utteranceRef.current = utterance;
    utterance.onend = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setSpeaking(false);
      }
    };
    utterance.onerror = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setSpeaking(false);
      }
    };

    setSpeaking(true);
    synth.speak(utterance);
  };

  return (
    <div className={`sc-fade-up ${styles.row}`}>
      <BrandMark variant="outline" className={styles.avatar} />
      <div className={styles.body}>
        <MarkdownRenderer content={msg.content} />
        <ResponseMeta msg={msg} />
        <div className={styles.actions}>
          <IconButton
            size="sm"
            label={copied ? "Copied" : "Copy response"}
            icon={
              copied ? (
                <Check className={`${styles.actionIcon} ${styles.copied}`} />
              ) : (
                <Copy className={styles.actionIcon} />
              )
            }
            onClick={() => void handleCopy()}
          />
          {ttsSupported && (
            <IconButton
              size="sm"
              label={speaking ? "Stop reading" : "Read response"}
              icon={
                speaking ? (
                  <Square
                    className={`${styles.stopIcon} ${styles.speaking}`}
                    fill="currentColor"
                  />
                ) : (
                  <Volume2 className={styles.actionIcon} />
                )
              }
              onClick={handleToggleSpeak}
            />
          )}
        </div>
      </div>
    </div>
  );
}
