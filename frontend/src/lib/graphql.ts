import type {
  CacheAnalytics,
  CacheEntry,
  CachePath,
  ChatMessage,
  TokenUsage,
} from "@/lib/types";
import { supabase } from "@/lib/supabase/client";

export const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:4000/graphql";

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

export async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session?.access_token
        ? {
            Authorization: `Bearer ${session.access_token}`,
          }
        : {}),
    },
    cache: "no-store",
    body: JSON.stringify({ query, variables }),
  });
  const payload = (await res.json()) as GraphQLResponse<T>;
  if (!res.ok || (payload.errors && payload.errors.length > 0)) {
    const message =
      payload.errors?.map((e) => e.message).join("; ") ?? `HTTP ${res.status}`;
    throw new Error(message);
  }

  if (!payload.data) {
    throw new Error("Empty GraphQL response");
  }

  return payload.data;
}

const ANALYTICS_FIELDS = `
  totalRequests
  reuseCount
  adaptCount
  adaptRejectedCount
  generateCount
  bypassCount
  adaptRejectionRate
  hitRate
  tokensUsedTotal
  tokensUsedPrompt
  tokensUsedCompletion
  tokensSavedTotal
  tokensSavedPrompt
  tokensSavedCompletion
  tokenSavingsPercent
  avgReuseLatencyMs
  avgAdaptLatencyMs
  avgGenerateLatencyMs
  totalEntries
  activeNamespaces
`;

const ENTRY_FIELDS = `
  id
  namespace
  model
  temperature
  maxTokens
  systemPromptHash
  promptText
  responseText
  embeddingModel
  tokens {
    promptTokens
    completionTokens
    totalTokens
  }
  createdAt
  expiresAt
  ttlSeconds
  ttlTier
  hitCount
  lastHitAt
`;

export interface ModelsQueryResult {
  connected: boolean;
  models: Array<{
    name: string;
    size: number;
    modifiedAt: string;
    parameterSize?: string | null;
    family?: string | null;
  }>;
  baseUrl: string;
  error?: string | null;
}

export async function fetchModels(): Promise<ModelsQueryResult> {
  const data = await graphqlRequest<{ models: ModelsQueryResult }>(`
    query Models {
      models {
        connected
        baseUrl
        error
        models {
          name
          size
          modifiedAt
          parameterSize
          family
        }
      }
    }
  `);
  return data.models;
}

export async function fetchCacheState(): Promise<{
  analytics: CacheAnalytics;
  entries: CacheEntry[];
}> {
  const data = await graphqlRequest<{
    cacheState: { analytics: CacheAnalytics; entries: CacheEntry[] };
  }>(`
    query CacheState {
      cacheState {
        analytics {
          ${ANALYTICS_FIELDS}
        }
        entries {
          ${ENTRY_FIELDS}
        }
      }
    }
  `);
  return data.cacheState;
}

export interface SendChatVariables {
  messages: ChatMessage[];
  model?: string;
  adaptModel?: string;
  temperature?: number;
  maxTokens?: number | null;
  reuseThreshold?: number;
  adaptThreshold?: number;
  bypassCache?: boolean;
}

export interface ChatMutationResult {
  content: string;
  model: string;
  adaptModel?: string | null;
  requestId: string;
  cache: {
    path: CachePath;
    similarityScore: number | null;
    reuseThreshold: number;
    adaptThreshold: number;
    namespace: string;
    matchedPrompt: string | null;
    matchedEntryId: string | null;
    ttlTier: string;
    reason?: string | null;
  };
  latencyMs: number;
  tokensUsed: TokenUsage;
  tokensSaved: TokenUsage;
  analytics: CacheAnalytics;
}

export async function sendChatMutation(
  input: SendChatVariables
): Promise<ChatMutationResult> {
  const data = await graphqlRequest<{ chat: ChatMutationResult }>(
    `
      mutation Chat($input: ChatInput!) {
        chat(input: $input) {
          content
          model
          adaptModel
          requestId
          latencyMs
          tokensUsed {
            promptTokens
            completionTokens
            totalTokens
          }
          tokensSaved {
            promptTokens
            completionTokens
            totalTokens
          }
          cache {
            path
            similarityScore
            reuseThreshold
            adaptThreshold
            namespace
            matchedPrompt
            matchedEntryId
            ttlTier
            reason
          }
          analytics {
            ${ANALYTICS_FIELDS}
          }
        }
      }
    `,
    { input }
  );
  return data.chat;
}

export async function deleteCacheEntryMutation(id: string): Promise<{
  deleted: boolean;
  analytics: CacheAnalytics;
  entries: CacheEntry[];
}> {
  const data = await graphqlRequest<{
    deleteCacheEntry: {
      deleted: boolean;
      analytics: CacheAnalytics;
      entries: CacheEntry[];
    };
  }>(
    `
      mutation DeleteCacheEntry($id: ID!) {
        deleteCacheEntry(id: $id) {
          deleted
          analytics {
            ${ANALYTICS_FIELDS}
          }
          entries {
            ${ENTRY_FIELDS}
          }
        }
      }
    `,
    { id }
  );
  return data.deleteCacheEntry;
}

export async function flushCacheMutation(resetStats: boolean): Promise<{
  removed: number;
  resetStats: boolean;
  analytics: CacheAnalytics;
  entries: CacheEntry[];
}> {
  const data = await graphqlRequest<{
    flushCache: {
      removed: number;
      resetStats: boolean;
      analytics: CacheAnalytics;
      entries: CacheEntry[];
    };
  }>(
    `
      mutation FlushCache($resetStats: Boolean) {
        flushCache(resetStats: $resetStats) {
          removed
          resetStats
          analytics {
            ${ANALYTICS_FIELDS}
          }
          entries {
            ${ENTRY_FIELDS}
          }
        }
      }
    `,
    { resetStats }
  );
  return data.flushCache;
}

export async function fetchSuggestions(
  question: string,
  answer: string,
  model?: string
): Promise<string[]> {
  const data = await graphqlRequest<{ suggestQuestions: { questions: string[] } }>(
    `query Suggest($question: String!, $answer: String!, $model: String) {
       suggestQuestions(question: $question, answer: $answer, model: $model) {
         questions
       }
     }`,
    { question, answer, model }
  );
  return data.suggestQuestions.questions;
}
