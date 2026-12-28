import styles from "./UserMessage.module.css";

interface UserMessageProps {
  content: string;
}

export function UserMessage({ content }: UserMessageProps) {
  return (
    <div className={`sc-fade-up ${styles.row}`}>
      <div className={styles.bubble}>{content}</div>
    </div>
  );
}
