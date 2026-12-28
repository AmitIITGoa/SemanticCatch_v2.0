"use client";

import { MessageSquare, Trash2 } from "lucide-react";
import type { ChatSessionSummary } from "@/lib/chatSession";
import { EmptyState, IconButton } from "@/components/ui";
import styles from "./ChatHistory.module.css";

interface ChatHistoryProps {
  sessions: ChatSessionSummary[];
  activeChatId: string;
  onSelectChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
}

function formatWhen(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(ts);
}

export function ChatHistory({
  sessions,
  activeChatId,
  onSelectChat,
  onDeleteChat,
}: ChatHistoryProps) {
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <span className={styles.heading}>
          <MessageSquare className={styles.headingIcon} />
          History
        </span>
      </div>

      <div className={styles.list}>
        {sessions.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No chats yet"
            description="Send a message or start a new chat."
          />
        ) : (
          sessions.map((session) => {
            const active = session.chatId === activeChatId;
            return (
              <div
                key={session.chatId}
                className={active ? `${styles.row} ${styles.active}` : styles.row}
              >
                <button
                  type="button"
                  className={styles.select}
                  onClick={() => onSelectChat(session.chatId)}
                >
                  <span className={styles.title}>{session.title}</span>
                  <span className={styles.meta}>
                    <span>{formatWhen(session.updatedAt)}</span>
                  </span>
                </button>
                <IconButton
                  label="Delete chat"
                  icon={<Trash2 className={styles.deleteIcon} />}
                  size="xs"
                  tone="danger"
                  onClick={() => onDeleteChat(session.chatId)}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}