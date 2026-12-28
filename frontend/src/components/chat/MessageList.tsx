import { useEffect, useRef } from "react";
import { BrandMark, TypingIndicator } from "@/components/ui";
import { AssistantMessage } from "./AssistantMessage";
import { UserMessage } from "./UserMessage";
import { WelcomeScreen } from "./WelcomeScreen";
import type { UiChatMessage } from "./types";
import styles from "./MessageList.module.css";

interface MessageListProps {
  messages: UiChatMessage[];
  isLoading: boolean;
  onBackgroundClick?: () => void;
}

export function MessageList({
  messages,
  isLoading,
  onBackgroundClick,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className={styles.scroller} onClick={onBackgroundClick}>
      <div className={styles.content}>
        {messages.length === 0 ? (
          <WelcomeScreen />
        ) : (
          <div className={styles.list}>
            {messages.map((msg) =>
              msg.role === "user" ? (
                <UserMessage key={msg.id} content={msg.content} />
              ) : (
                <AssistantMessage key={msg.id} msg={msg} />
              )
            )}

            {isLoading && (
              <div className={styles.loading}>
                <BrandMark variant="outline" />
                <TypingIndicator label="Routing request…" />
              </div>
            )}
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
