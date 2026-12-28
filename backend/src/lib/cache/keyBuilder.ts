import crypto from "crypto";
import { CacheKey, ChatMessage } from "./types";

/**
 * Extracts the concatenated system prompt from a list of chat messages.
 */
export function extractSystemPrompt(messages: ChatMessage[]): string {
  return messages
    .filter((m) => m.role === "system")
    .map((m) => m.content.trim())
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Extracts the latest user message text used for semantic embedding lookup.
 */
export function extractUserPrompt(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") {
      return messages[i].content.trim();
    }
  }
  return "";
}

/**
 * Serializes all non-system messages before the latest user message.
 * The hash of this context isolates multi-turn cache entries so the same
 * follow-up in two different conversations cannot reuse the wrong answer.
 */
export function extractConversationContext(messages: ChatMessage[]): string {
  let latestUserIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") {
      latestUserIndex = i;
      break;
    }
  }

  if (latestUserIndex <= 0) return "";

  return messages
    .slice(0, latestUserIndex)
    .filter((m) => m.role !== "system" && m.content.trim())
    .map((m) => `${m.role}: ${m.content.trim()}`)
    .join("\n\n");
}

/**
 * Normalizes temperature to 2 decimal places so 0.7 and 0.70 share the same namespace.
 */
export function normalizeTemperature(temperature?: number): number {
  const val = typeof temperature === "number" && Number.isFinite(temperature) ? temperature : 0.7;
  return Math.round(val * 100) / 100;
}

/**
 * Hashes a string with SHA-256.
 */
export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Builds an isolated CacheKey and deterministic 16-char hex namespace
 * from model, temperature, maxTokens, and system prompt.
 */
export function buildCacheKey(params: {
  model: string;
  temperature?: number;
  maxTokens?: number | null;
  systemPrompt?: string;
  conversationContext?: string;
}): CacheKey {
  const model = params.model.trim();
  const temperature = normalizeTemperature(params.temperature);
  const maxTokens =
    typeof params.maxTokens === "number" && Number.isFinite(params.maxTokens) && params.maxTokens > 0
      ? Math.floor(params.maxTokens)
      : null;
  const normalizedSystem = (params.systemPrompt ?? "").trim();
  const systemPromptHash = sha256(normalizedSystem);
  const normalizedConversationContext = (
    params.conversationContext ?? ""
  ).trim();

  const payload = JSON.stringify({
    model,
    temperature,
    maxTokens,
    systemPromptHash,
    ...(normalizedConversationContext
      ? { conversationContextHash: sha256(normalizedConversationContext) }
      : {}),
  });

  const namespace = sha256(payload).slice(0, 16);

  return {
    model,
    temperature,
    maxTokens,
    systemPromptHash,
    namespace,
  };
}
