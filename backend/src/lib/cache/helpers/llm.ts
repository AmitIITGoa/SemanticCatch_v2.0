import { callOllamaChat } from "../../ollama";
import { ChatMessage } from "../types";

interface LlmParams {
  messages: ChatMessage[];
  model: string;
  temperature?: number;
  maxTokens?: number | null;
}

// Calls the main model (routes to Groq or Ollama internally)
export const callLlm = (params: LlmParams) =>
  callOllamaChat({
    model: params.model,
    messages: params.messages,
    temperature: params.temperature,
    maxTokens: params.maxTokens,
  });
