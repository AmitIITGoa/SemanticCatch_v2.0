import { ChatMessage, TokenUsage } from "./cache/types";
import { callGroqChat, hasGroqKey, isGroqModel, listGroqModels } from "./groq";

const OLLAMA_BASE_URL = (
  process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434"
).replace(/\/$/, "");

export interface OllamaModelInfo {
  name: string;
  size: number;
  modifiedAt: string;
  parameterSize?: string;
  family?: string;
}

export interface OllamaChatResult {
  content: string;
  model: string;
  tokens: TokenUsage;
  durationMs: number;
  doneReason: string;
}

// Lists Groq models (if a key is set) plus local Ollama models; connected if either works
export async function listOllamaModels(): Promise<{
  connected: boolean;
  models: OllamaModelInfo[];
  baseUrl: string;
  error?: string;
}> {
  const [local, groq] = await Promise.all([listLocalOllamaModels(), listGroqModels()]);
  return {
    connected: local.connected || groq.length > 0,
    models: [...groq, ...local.models],
    baseUrl: hasGroqKey() ? `Groq + ${local.baseUrl}` : local.baseUrl,
    error: local.connected || groq.length > 0 ? undefined : local.error,
  };
}

async function listLocalOllamaModels(): Promise<{
  connected: boolean;
  models: OllamaModelInfo[];
  baseUrl: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      method: "GET",
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        connected: false,
        models: [],
        baseUrl: OLLAMA_BASE_URL,
        error: `Ollama returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      models?: Array<{
        name: string;
        size: number;
        modified_at: string;
        details?: { parameter_size?: string; family?: string };
      }>;
    };

    const models: OllamaModelInfo[] = (data.models ?? []).map((m) => ({
      name: m.name,
      size: m.size,
      modifiedAt: m.modified_at,
      parameterSize: m.details?.parameter_size,
      family: m.details?.family,
    }));

    return {
      connected: true,
      models,
      baseUrl: OLLAMA_BASE_URL,
    };
  } catch (err) {
    return {
      connected: false,
      models: [],
      baseUrl: OLLAMA_BASE_URL,
      error: err instanceof Error ? err.message : "Failed to connect to Ollama",
    };
  }
}

export async function embedWithOllama(
  model: string,
  input: string
): Promise<number[] | null> {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as {
      embeddings?: number[][];
      embedding?: number[];
    };

    if (Array.isArray(data.embeddings) && Array.isArray(data.embeddings[0])) {
      return data.embeddings[0];
    }
    if (Array.isArray(data.embedding)) {
      return data.embedding;
    }
    return null;
  } catch {
    return null;
  }
}

export async function callOllamaChat(params: {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number | null;
  timeoutMs?: number;
  think?: boolean;
}): Promise<OllamaChatResult> {
  if (isGroqModel(params.model)) {
    return callGroqChat(params);
  }

  const options: Record<string, number> = {};
  if (typeof params.temperature === "number") {
    options.temperature = params.temperature;
  }
  if (typeof params.maxTokens === "number" && params.maxTokens > 0) {
    options.num_predict = params.maxTokens;
  }

  const start = performance.now();
  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      stream: false,
      ...(typeof params.think === "boolean" ? { think: params.think } : {}),
      options,
    }),
    signal: params.timeoutMs ? AbortSignal.timeout(params.timeoutMs) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama error (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    model: string;
    message?: { role: string; content: string };
    done_reason?: string;
    prompt_eval_count?: number;
    eval_count?: number;
    total_duration?: number;
  };

  const elapsedMs = Math.round(performance.now() - start);
  const promptTokens = data.prompt_eval_count ?? 0;
  const completionTokens = data.eval_count ?? 0;

  return {
    content: data.message?.content ?? "",
    model: data.model ?? params.model,
    tokens: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
    },
    durationMs: data.total_duration
      ? Math.round(data.total_duration / 1_000_000)
      : elapsedMs,
    doneReason: data.done_reason ?? "stop",
  };
}
