import { BrandMark } from "@/components/ui";
import { MarkdownRenderer } from "@/components/markdown/MarkdownRenderer";
import { ResponseMeta } from "./ResponseMeta";
import type { UiChatMessage } from "./types";
import styles from "./AssistantMessage.module.css";

interface AssistantMessageProps {
  msg: UiChatMessage;
}

export function AssistantMessage({ msg }: AssistantMessageProps) {
  return (
    <div className={`sc-fade-up ${styles.row}`}>
      <BrandMark variant="outline" className={styles.avatar} />
      <div className={styles.body}>
        <MarkdownRenderer content={msg.content} />
        <ResponseMeta msg={msg} />
      </div>
    </div>
  );
}
