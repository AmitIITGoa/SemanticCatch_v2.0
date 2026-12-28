import { ChatMessage } from "./types";

export interface SafetyCheckResult {
  safe: boolean;
  reason?: string;
}

const SENSITIVE_PATTERNS = [
  /\b(password|passwd|secret|api[_ -]?key|access[_ -]?token|private[_ -]?key|ssn|social security)\b/i,
  /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/, // card-like numbers
];

const USER_DATA_PATTERNS = [
  /\b(my order|my account|my balance|my profile|my invoice|my subscription|my refund|my cart|my payment)\b/i,
  /\b(order\s*#?\d+|account\s*#?\d+|ticket\s*#?\d+)\b/i,
];

const LIVE_DATA_PATTERNS = [
  /\b(right now|current price|stock price|bitcoin price|weather today|weather in|live score|breaking news)\b/i,
];

const FOLLOWUP_PATTERNS = [
  /^(what about|how about|and that|why that|explain that|more on that|elaborate on that|continue|go on)\b/i,
  /\b(that one|the previous|above answer|you just said)\b/i,
];

const NEGATION_WORDS = new Set([
  "not", "no", "never", "without", "neither", "nor",
  "dont", "don't", "cant", "can't", "cannot", "wont", "won't",
  "isnt", "isn't", "arent", "aren't", "shouldnt", "shouldn't",
  "couldnt", "couldn't", "wouldnt", "wouldn't", "doesnt", "doesn't",
  "didnt", "didn't", "havent", "haven't", "hasnt", "hasn't",
]);

const OPPOSITE_PAIRS: Array<[string, string]> = [
  ["install", "uninstall"],
  ["enable", "disable"],
  ["add", "remove"],
  ["create", "delete"],
  ["start", "stop"],
  ["allow", "block"],
  ["upgrade", "downgrade"],
  ["login", "logout"],
  ["connect", "disconnect"],
  ["open", "close"],
  ["encrypt", "decrypt"],
  ["include", "exclude"],
  ["true", "false"],
  ["yes", "no"],
];

/**
 * Gate 1: Decides whether the cache may be used/populated at all for this request.
 * Prevents caching context-dependent follow-ups, personal account data, live data, or secrets.
 * Multi-turn requests are allowed because the cache namespace includes a hash of
 * their preceding conversation context.
 */
export function isSafeToCache(messages: ChatMessage[]): SafetyCheckResult {
  const userMessages = messages.filter((m) => m.role === "user");
  if (userMessages.length === 0) {
    return { safe: false, reason: "No user prompt provided" };
  }

  const prompt = userMessages[userMessages.length - 1].content.trim();
  if (!prompt) {
    return { safe: false, reason: "Empty prompt" };
  }

  const conversationUserText = userMessages
    .map((message) => message.content)
    .join("\n");

  if (SENSITIVE_PATTERNS.some((re) => re.test(conversationUserText))) {
    return {
      safe: false,
      reason: "Contains sensitive data (passwords, keys, or card numbers)",
    };
  }

  if (USER_DATA_PATTERNS.some((re) => re.test(conversationUserText))) {
    return {
      safe: false,
      reason: "Depends on user-specific account or order data",
    };
  }

  if (LIVE_DATA_PATTERNS.some((re) => re.test(conversationUserText))) {
    return {
      safe: false,
      reason: "Depends on live/real-time external data",
    };
  }

  if (FOLLOWUP_PATTERNS.some((re) => re.test(prompt))) {
    return {
      safe: false,
      reason: "Context-dependent follow-up phrasing",
    };
  }

  return { safe: true };
}

function extractNumbers(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?\b/g);
  return matches ? [...matches].sort() : [];
}

function extractTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s']/gu, " ")
      .split(/\s+/)
      .filter(Boolean)
  );
}

/**
 * Gate 2 (Path A Reuse Check): Verifies that numbers, negations, and opposite verbs
 * agree between the cached question and the new question before reusing verbatim.
 * If this returns safe=false, the router downgrades from Path A (REUSE) to Path B (ADAPT).
 */
export function passesReuseChecks(
  cachedQuestion: string,
  newQuestion: string
): SafetyCheckResult {
  // 1. Numbers must agree ("5 users" vs "50 users")
  const cachedNums = extractNumbers(cachedQuestion);
  const newNums = extractNumbers(newQuestion);
  if (
    cachedNums.length !== newNums.length ||
    cachedNums.some((n, i) => n !== newNums[i])
  ) {
    return {
      safe: false,
      reason: `Number mismatch (${cachedNums.join(",") || "none"} vs ${
        newNums.join(",") || "none"
      })`,
    };
  }

  const cachedTokens = extractTokens(cachedQuestion);
  const newTokens = extractTokens(newQuestion);

  // 2. Negations must agree ("can I" vs "can I not", "with" vs "without")
  const cachedNegs = [...cachedTokens].filter((t) => NEGATION_WORDS.has(t)).sort();
  const newNegs = [...newTokens].filter((t) => NEGATION_WORDS.has(t)).sort();
  if (
    cachedNegs.length !== newNegs.length ||
    cachedNegs.some((n, i) => n !== newNegs[i])
  ) {
    return {
      safe: false,
      reason: "Negation mismatch between cached and new question",
    };
  }

  // 3. Opposite/antonym pairs must not conflict ("install" vs "uninstall")
  for (const [a, b] of OPPOSITE_PAIRS) {
    const cachedHasA = cachedTokens.has(a);
    const cachedHasB = cachedTokens.has(b);
    const newHasA = newTokens.has(a);
    const newHasB = newTokens.has(b);

    if ((cachedHasA && newHasB) || (cachedHasB && newHasA)) {
      return {
        safe: false,
        reason: `Opposite terms detected ("${a}" vs "${b}")`,
      };
    }
  }

  return { safe: true };
}
