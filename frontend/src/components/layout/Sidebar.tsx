import { X } from "lucide-react";
import type { CacheAnalytics } from "@/lib/types";
import type { ChatSessionSummary } from "@/lib/chatSession";
import { BrandMark, IconButton } from "@/components/ui";
import { ChatHistory } from "@/components/chat/ChatHistory";
import { TokenTelemetryBar } from "@/components/cache/TokenTelemetryBar";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  analytics: CacheAnalytics;
  chatSessions: ChatSessionSummary[];
  activeChatId: string;
  onSelectChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  mobileOpen: boolean;
  onClose: () => void;
}

function SidebarContent({
  analytics,
  chatSessions,
  activeChatId,
  onSelectChat,
  onDeleteChat,
  onClose,
}: Omit<SidebarProps, "mobileOpen">) {
  return (
    <>
      <div className={styles.header}>
        <div className={styles.brand}>
          <BrandMark />
          <div className={styles.brandText}>
            <h1 className={styles.title}>SemanticCache</h1>
            <p className={styles.tagline}>Cost-optimised LLM router</p>
          </div>
        </div>
        <IconButton
          label="Close sidebar"
          icon={<X className={styles.closeIcon} />}
          size="sm"
          onClick={onClose}
          className={styles.closeButton}
        />
      </div>

      <div className={styles.telemetry}>
        <TokenTelemetryBar analytics={analytics} />
      </div>

      <div className={styles.inspector}>
        <ChatHistory
          sessions={chatSessions}
          activeChatId={activeChatId}
          onSelectChat={onSelectChat}
          onDeleteChat={onDeleteChat}
        />
      </div>
    </>
  );
}

/** Desktop: fixed column. Mobile: slide-in drawer controlled by `mobileOpen`. */
export function Sidebar({ mobileOpen, ...content }: SidebarProps) {
  return (
    <>
      <aside className={styles.desktop}>
        <SidebarContent {...content} />
      </aside>

      {mobileOpen && (
        <div className={styles.drawerRoot}>
          <div className={styles.backdrop} onClick={content.onClose} aria-hidden="true" />
          <aside className={styles.drawer}>
            <SidebarContent {...content} />
          </aside>
        </div>
      )}
    </>
  );
}