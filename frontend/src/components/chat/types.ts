import type { CachePath, TokenUsage } from "@/lib/types";

export interface UiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Server-issued id for this assistant turn (support / debugging). */
  requestId?: string;
  model?: string;
  adaptModel?: string;
  latencyMs?: number;
  suggestions?: string[];
  tokensUsed?: TokenUsage;
  tokensSaved?: TokenUsage;
  cache?: {
    path: CachePath;
    similarityScore: number | null;
    reuseThreshold: number;
    adaptThreshold: number;
    namespace: string;
    matchedPrompt: string | null;
    ttlTier: string;
    reason?: string;
  };
}

export interface ModelOption {
  name: string;
  parameterSize?: string;
}
