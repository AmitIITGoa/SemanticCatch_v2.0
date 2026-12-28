import { BrainCircuit, Lightbulb, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/ui";
import styles from "./WelcomeScreen.module.css";

export function WelcomeScreen() {
  return (
    <div className={`sc-fade-up ${styles.root}`}>
      <BrandMark size="lg" />
      <h2 className={styles.title}>Welcome! What shall we explore?</h2>
      <p className={styles.subtitle}>
        Bring your questions, ideas, and curiosity—AI is here to help you turn them into
        something meaningful.
      </p>

      <div className={styles.highlights} aria-label="Ways AI can help">
        <div className={styles.highlight}>
          <Lightbulb aria-hidden="true" />
          <span>Explore ideas</span>
        </div>
        <div className={styles.highlight}>
          <BrainCircuit aria-hidden="true" />
          <span>Learn clearly</span>
        </div>
        <div className={styles.highlight}>
          <Sparkles aria-hidden="true" />
          <span>Create confidently</span>
        </div>
      </div>
    </div>
  );
}
