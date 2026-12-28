import { callOllamaChat } from "./ollama";

// Pull a JSON array of strings out of the model's reply
function parseSuggestions(text: string): string[] {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const arr: unknown = JSON.parse(match[0]);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
  } catch {
    return [];
  }
}

export async function suggestFollowUps(
  question: string,
  answer: string,
  model: string
): Promise<string[]> {
  const res = await callOllamaChat({
    model,
    // Reasoning models can exhaust this small token budget in their hidden
    // thinking field and return empty content. Suggestions only need JSON.
    think: false,
    temperature: 0.7,
    maxTokens: 150,
    messages: [
      {
        role: "system",
        content:
          "Suggest 3 short follow-up questions the user might ask next. " +
          "Reply ONLY with a JSON array of 3 strings.",
      },
      { role: "user", content: `Question: ${question}\n\nAnswer: ${answer.slice(0, 1500)}` },
    ],
  });
  return parseSuggestions(res.content);
}