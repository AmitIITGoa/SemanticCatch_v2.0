import { callOllamaChat } from "../ollama";
import { TokenUsage } from "./types";

const ZERO_TOKENS: TokenUsage = {
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
};

export interface AdaptCandidate {
  question: string;
  answer: string;
  score?: number;
}

export interface AdaptResult {
  accepted: boolean;
  adaptedAnswer: string;
  model: string;
  tokens: TokenUsage;
  latencyMs: number;
  reason?: string;
}

/**
 * Path B: Uses a smaller/faster model to adapt up to top-K cached answers to a new question
 * using ONLY facts present in the provided cached entries.
 * If the model replies "NO", returns empty, or fails/times out, accepted=false
 * so the router escalates to the main model (Path C).
 */
export async function adaptCachedAnswer(params: {
  candidates: AdaptCandidate[];
  newQuestion: string;
  adaptModel: string;
  timeoutMs?: number;
}): Promise<AdaptResult> {
  const formattedCandidates = params.candidates
    .map((c, idx) => {
      const scoreNote =
        typeof c.score === "number" ? ` (similarity ${c.score.toFixed(2)})` : "";
      return [
        `[Cached Entry ${idx + 1}${scoreNote}]`,
        `Question: ${c.question}`,
        `Answer: ${c.answer}`,
      ].join("\n");
    })
    .join("\n\n");

  const prompt = [
    formattedCandidates,
    `New question: ${params.newQuestion}`,
    `Answer the new question using ONLY facts in the cached entries above. If they do not fully cover it, reply only: NO`,
  ].join("\n\n");

  const start = performance.now();
  try {
    const res = await callOllamaChat({
      model: params.adaptModel,
      messages: [
        {
          role: "system",
          content:
            "You adapt cached answers strictly using only facts from the provided cached entries. Never invent facts. If the provided cached entries do not fully cover the new question, reply only: NO",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
      timeoutMs: params.timeoutMs ?? 15000,
    });

    const trimmed = res.content.trim();
    const latencyMs = Math.max(1, Math.round(performance.now() - start));

    if (!trimmed || /^no\b[.!]?$/i.test(trimmed)) {
      return {
        accepted: false,
        adaptedAnswer: "",
        model: res.model,
        tokens: res.tokens,
        latencyMs,
        reason: "Small model replied NO (old answer does not fully cover new question)",
      };
    }

    return {
      accepted: true,
      adaptedAnswer: trimmed,
      model: res.model,
      tokens: res.tokens,
      latencyMs,
    };
  } catch (err) {
    return {
      accepted: false,
      adaptedAnswer: "",
      model: params.adaptModel,
      tokens: ZERO_TOKENS,
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      reason: err instanceof Error ? err.message : "Adapt step failed or timed out",
    };
  }
}
