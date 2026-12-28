import { TokenUsage } from "../types";

export const ZERO_TOKENS: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

export const addTokens = (a: TokenUsage, b: TokenUsage): TokenUsage => ({
  promptTokens: a.promptTokens + b.promptTokens,
  completionTokens: a.completionTokens + b.completionTokens,
  totalTokens: a.totalTokens + b.totalTokens,
});

// baseline - spent, floored at 0
export const subtractTokens = (baseline: TokenUsage, spent: TokenUsage): TokenUsage => {
  const promptTokens = Math.max(0, baseline.promptTokens - spent.promptTokens);
  const completionTokens = Math.max(0, baseline.completionTokens - spent.completionTokens);
  return { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens };
};
