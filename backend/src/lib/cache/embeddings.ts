import { embedWithOllama } from "../ollama";

const EMBEDDING_DIM = 384;
const LOCAL_EMBED_MODEL_NAME = "local-semantic-v2";

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "do", "does", "did", "can", "could", "will", "would", "should", "may", "might",
  "what", "which", "who", "whom", "whose", "when", "where", "why", "how",
  "explain", "describe", "tell", "me", "about", "give", "show", "write", "make",
  "please", "pls", "help", "to", "of", "in", "for", "on", "with", "at", "by", "from",
  "that", "this", "these", "those", "it", "its", "i", "you", "we", "they",
  "work", "works", "working", "concept", "overview", "summary",
  "all", "any", "some", "every", "each", "most", "best", "top", "good", "great",
  "become", "becoming", "get", "getting", "want", "need", "needed", "know", "learn",
  "list", "name", "main", "key", "important", "essential", "basic", "basics",
  "hi", "hello", "hey",
]);

const SYNONYM_MAP: Record<string, string> = {
  req: "require",
  reqs: "require",
  require: "require",
  required: "require",
  requirement: "require",
  requirements: "require",
  necessary: "require",
  needed: "require",
  dev: "develop",
  devs: "develop",
  develop: "develop",
  developer: "develop",
  developers: "develop",
  development: "develop",
  developement: "develop",
  developing: "develop",
  skill: "skill",
  skills: "skill",
  ability: "skill",
  abilities: "skill",
  competency: "skill",
  competencies: "skill",
  js: "javascript",
  ts: "typescript",
  py: "python",
  algo: "algorithm",
  algos: "algorithm",
  algorithms: "algorithm",
  db: "database",
  databases: "database",
  ml: "machine_learning",
  ai: "artificial_intelligence",
  func: "function",
  functions: "function",
  fn: "function",
  code: "code",
  coding: "code",
  program: "program",
  programming: "program",
};

function stemToken(token: string): string {
  if (SYNONYM_MAP[token]) return SYNONYM_MAP[token];
  if (token.length <= 3) return token;
  if (token.endsWith("ing") && token.length > 5) return token.slice(0, -3);
  if (token.endsWith("ies") && token.length > 4) return token.slice(0, -3) + "y";
  if (token.endsWith("es") && token.length > 4) return token.slice(0, -2);
  if (token.endsWith("ed") && token.length > 4) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
}

function fnv1aHash(str: string, seed = 2166136261): number {
  let hash = seed;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function addHashedFeature(vec: Float64Array, feature: string, weight: number): void {
  const h1 = fnv1aHash(feature, 2166136261);
  const h2 = fnv1aHash(feature, 2166136267);
  const idx = h1 % EMBEDDING_DIM;
  const sign = (h2 & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
}

function computeLocalEmbedding(text: string): number[] {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+#.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return [];

  const rawTokens = normalized.split(" ").filter(Boolean);
  const contentTokens = rawTokens
    .filter((t) => !STOP_WORDS.has(t))
    .map(stemToken);

  const tokensToUse =
    contentTokens.length > 0 ? contentTokens : rawTokens.map(stemToken);

  const uniqueTokens = Array.from(new Set(tokensToUse));
  const vec = new Float64Array(EMBEDDING_DIM);

  for (let i = 0; i < uniqueTokens.length; i++) {
    const tok = uniqueTokens[i];
    addHashedFeature(vec, `w:${tok}`, 3.5);

    if (tok.length >= 3) {
      for (let c = 0; c <= tok.length - 3; c++) {
        addHashedFeature(vec, `c3:${tok.slice(c, c + 3)}`, 0.4);
      }
    }
  }

  for (let i = 0; i + 1 < tokensToUse.length; i++) {
    if (tokensToUse[i] !== tokensToUse[i + 1]) {
      addHashedFeature(vec, `b:${tokensToUse[i]}_${tokensToUse[i + 1]}`, 1.0);
    }
  }

  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return [];

  const result = new Array<number>(EMBEDDING_DIM);
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    result[i] = vec[i] / norm;
  }
  return result;
}

/**
 * Embeds text using Ollama's POST /api/embed when OLLAMA_EMBED_MODEL is configured
 * and available; otherwise falls back to the local 384-dim semantic embedder.
 */
export async function embedText(
  text: string
): Promise<{ embedding: number[]; embeddingModel: string }> {
  const cleaned = text.trim();
  if (!cleaned) {
    return { embedding: [], embeddingModel: LOCAL_EMBED_MODEL_NAME };
  }

  const ollamaEmbedModel = process.env.OLLAMA_EMBED_MODEL?.trim();
  if (ollamaEmbedModel) {
    const vec = await embedWithOllama(ollamaEmbedModel, cleaned);
    if (vec && vec.length > 0) {
      return { embedding: vec, embeddingModel: ollamaEmbedModel };
    }
  }

  return {
    embedding: computeLocalEmbedding(cleaned),
    embeddingModel: LOCAL_EMBED_MODEL_NAME,
  };
}
