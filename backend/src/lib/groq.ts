import { ChatMessage, TokenUsage } from "./cache/types";

// Models are routed to Groq when their name starts with this prefix, e.g. "groq:openai/gpt-oss-20b"
export const GROQ_PREFIX = "groq:";

const GROQ_BASE_URL = (
  process.env.GROQ_BASE_URL ?? "https://api.groq.com/openai/v1"
).replace(/\/$/, "");

export const GROQ_DEFAULT_MODEL =
  process.env.GROQ_DEFAULT_MODEL?.trim() || "openai/gpt-oss-20b";

export const isGroqModel = (model: string) => model.startsWith(GROQ_PREFIX);
export const stripGroqPrefix = (model: string) =>
  isGroqModel(model) ? model.slice(GROQ_PREFIX.length) : model;

const apiKey = () => process.env.GROQ_API_KEY?.trim() ?? "";
export const hasGroqKey = () => apiKey().length > 0;

export interface GroqModelInfo {
  name: string;
  size: number;
  modifiedAt: string;
  parameterSize?: string;
  family?: string;
}

export async function listGroqModels(): Promise<GroqModelInfo[]> {
  if (!hasGroqKey()) return [];
  try {
    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${apiKey()}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{ id: string; created?: number; owned_by?: string; active?: boolean }>;
    };
    return (data.data ?? [])
      .filter((m) => m.active !== false)
      // skip speech / guard / tts models, keep chat-capable ones
      .filter((m) => !/whisper|tts|guard|orpheus/i.test(m.id))
      .map((m) => ({
        name: `${GROQ_PREFIX}${m.id}`,
        size: 0,
        modifiedAt: m.created ? new Date(m.created * 1000).toISOString() : "",
        parameterSize: "Groq",
        family: m.owned_by,
      }));
  } catch {
    return [];
  }
}

export async function callGroqChat(params: {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number | null;
  timeoutMs?: number;
}): Promise<{
  content: string;
  model: string;
  tokens: TokenUsage;
  durationMs: number;
  doneReason: string;
}> {
  if (!hasGroqKey()) throw new Error("GROQ_API_KEY is not set");

  const start = performance.now();
  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey()}`,
    },
    body: JSON.stringify({
      model: stripGroqPrefix(params.model),
      messages: params.messages,
      stream: false,
      ...(typeof params.temperature === "number" ? { temperature: params.temperature } : {}),
      ...(typeof params.maxTokens === "number" && params.maxTokens > 0
        ? { max_tokens: params.maxTokens }
        : {}),
    }),
    signal: params.timeoutMs ? AbortSignal.timeout(params.timeoutMs) : undefined,
  });

  if (!res.ok) {
    throw new Error(`Groq error (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };

  const promptTokens = data.usage?.prompt_tokens ?? 0;
  const completionTokens = data.usage?.completion_tokens ?? 0;

  return {
    content: data.choices?.[0]?.message?.content ?? "",
    model: `${GROQ_PREFIX}${data.model ?? stripGroqPrefix(params.model)}`,
    tokens: {
      promptTokens,
      completionTokens,
      totalTokens: data.usage?.total_tokens ?? promptTokens + completionTokens,
    },
    durationMs: Math.round(performance.now() - start),
    doneReason: data.choices?.[0]?.finish_reason ?? "stop",
  };
}

// Default model for the whole app: Groq when a key exists, otherwise local Ollama
export function defaultModel(): string {
  const configured = process.env.DEFAULT_MODEL?.trim();
  if (configured) return configured;
  if (hasGroqKey()) return `${GROQ_PREFIX}${GROQ_DEFAULT_MODEL}`;
  return process.env.OLLAMA_DEFAULT_MODEL?.trim() || "gemma4:e2b";
}
