import { createSchema } from "graphql-yoga";
import { cacheEngine } from "../lib/cache/engine";
import { CacheAnalytics, ChatMessage } from "../lib/cache/types";
import {
  requireUser,
  type GraphQLContext,
} from "../lib/supabase/auth";

/** Internal stats may include request logs; never expose those on the GraphQL API. */
function publicAnalytics(analytics: CacheAnalytics): Omit<CacheAnalytics, "recentLogs"> {
  const { recentLogs, ...rest } = analytics;
  void recentLogs;
  return rest;
}
import { defaultModel } from "../lib/groq";
import { listOllamaModels } from "../lib/ollama";
import { suggestFollowUps } from "../lib/suggestions";
import {
  chatPersistenceEnabled,
  createChatSession,
  deleteChatSession,
  getChatMessages,
  listChatSessions,
  upsertChatMessage,
} from "../lib/supabase";

interface ChatInputArgs {
  input: {
    messages: ChatMessage[];
    model?: string | null;
    adaptModel?: string | null;
    temperature?: number | null;
    maxTokens?: number | null;
    reuseThreshold?: number | null;
    adaptThreshold?: number | null;
    bypassCache?: boolean | null;
  };
}

interface PersistedMessageInput {
  id: string;
  role: string;
  content: string;
  requestId?: string | null;
  metadataJson?: string | null;
}

const typeDefs = /* GraphQL */ `
  type SuggestionsResult {
    questions: [String!]!
    error: String
  }

  enum MessageRole {
    system
    user
    assistant
  }

  enum CachePath {
    REUSE
    ADAPT
    ADAPT_REJECTED
    GENERATE
    BYPASS
  }

  enum TtlTier {
    factual
    standard
    volatile
    nocache
  }

  type TokenUsage {
    promptTokens: Int!
    completionTokens: Int!
    totalTokens: Int!
  }

  type OllamaModelInfo {
    name: String!
    size: Float!
    modifiedAt: String!
    parameterSize: String
    family: String
  }

  type ModelsResult {
    connected: Boolean!
    models: [OllamaModelInfo!]!
    baseUrl: String!
    error: String
  }

  type CacheEntry {
    id: ID!
    namespace: String!
    model: String!
    temperature: Float!
    maxTokens: Int
    systemPromptHash: String!
    promptText: String!
    responseText: String!
    embeddingModel: String!
    tokens: TokenUsage!
    createdAt: Float!
    expiresAt: Float
    ttlSeconds: Int!
    ttlTier: TtlTier!
    hitCount: Int!
    lastHitAt: Float
  }

  type CacheAnalytics {
    totalRequests: Int!
    reuseCount: Int!
    adaptCount: Int!
    adaptRejectedCount: Int!
    generateCount: Int!
    bypassCount: Int!
    adaptRejectionRate: Float!
    hitRate: Float!
    tokensUsedTotal: Int!
    tokensUsedPrompt: Int!
    tokensUsedCompletion: Int!
    tokensSavedTotal: Int!
    tokensSavedPrompt: Int!
    tokensSavedCompletion: Int!
    tokenSavingsPercent: Float!
    avgReuseLatencyMs: Float!
    avgAdaptLatencyMs: Float!
    avgGenerateLatencyMs: Float!
    totalEntries: Int!
    activeNamespaces: Int!
  }

  type CacheState {
    analytics: CacheAnalytics!
    entries: [CacheEntry!]!
  }

  type ChatCacheMetadata {
    path: CachePath!
    similarityScore: Float
    reuseThreshold: Float!
    adaptThreshold: Float!
    namespace: String!
    matchedPrompt: String
    matchedEntryId: String
    ttlTier: String!
    reason: String
  }

  type ChatResponse {
    content: String!
    model: String!
    adaptModel: String
    requestId: ID!
    cache: ChatCacheMetadata!
    latencyMs: Float!
    tokensUsed: TokenUsage!
    tokensSaved: TokenUsage!
    analytics: CacheAnalytics!
  }

  type DeleteEntryResult {
    deleted: Boolean!
    analytics: CacheAnalytics!
    entries: [CacheEntry!]!
  }

  type FlushCacheResult {
    removed: Int!
    resetStats: Boolean!
    analytics: CacheAnalytics!
    entries: [CacheEntry!]!
  }

  input ChatMessageInput {
    role: MessageRole!
    content: String!
  }

  input ChatInput {
    messages: [ChatMessageInput!]!
    model: String
    adaptModel: String
    temperature: Float
    maxTokens: Int
    reuseThreshold: Float
    adaptThreshold: Float
    bypassCache: Boolean
  }

  type ChatPersistence {
    enabled: Boolean!
  }

  type ChatSession {
    chatId: ID!
    title: String!
    updatedAt: Float!
    messageCount: Int!
  }

  type PersistedChatMessage {
    id: ID!
    role: MessageRole!
    content: String!
    requestId: String
    metadataJson: String!
  }

  input PersistedChatMessageInput {
    id: ID!
    role: MessageRole!
    content: String!
    requestId: String
    metadataJson: String
  }

  type Query {
    health: String!
    chatPersistence: ChatPersistence!
    chatSessions: [ChatSession!]!
    chatMessages(chatId: ID!): [PersistedChatMessage!]!
    models: ModelsResult!
    cacheState: CacheState!
    suggestQuestions(question: String!, answer: String!, model: String): SuggestionsResult!
  }

  type Mutation {
    chat(input: ChatInput!): ChatResponse!
    deleteCacheEntry(id: ID!): DeleteEntryResult!
    flushNamespace(namespace: String!): FlushCacheResult!
    flushCache(resetStats: Boolean = false): FlushCacheResult!
    createChatSession: ID!
    upsertChatMessage(chatId: ID!, message: PersistedChatMessageInput!): Boolean!
    deleteChatSession(chatId: ID!): Boolean!
  }
`;

export const schema = createSchema<GraphQLContext>({
  typeDefs,
  resolvers: {
    Query: {
      health: () => "ok",

      chatPersistence: () => ({ enabled: chatPersistenceEnabled() }),

      chatSessions: (
        _parent: unknown,
        _args: unknown,
        context: GraphQLContext
      ) => {
        const user = requireUser(context);
        return listChatSessions(user.id);
      },

      chatMessages: async (
        _parent: unknown,
        { chatId }: { chatId: string },
        context: GraphQLContext
      ) => {
        const user = requireUser(context);
        return (await getChatMessages(user.id, chatId)).map((m) => ({
          ...m,
          metadataJson: JSON.stringify(m.metadata),
        }));
      },

      models: async (
        _parent: unknown,
        _args: unknown,
        context: GraphQLContext
      ) => {
        requireUser(context);
        return listOllamaModels();
      },

      suggestQuestions: async (
        _parent: unknown,
        { question, answer, model }: { question: string; answer: string; model?: string | null },
        context: GraphQLContext
      ) => {
        requireUser(context);
        try {
          const m = (model ?? defaultModel()).trim();
          return { questions: await suggestFollowUps(question, answer, m), error: null };
        } catch (err) {
          // suggestions are optional, never fail the UI
          return { questions: [], error: err instanceof Error ? err.message : "failed" };
        }
      },

      cacheState: async (
        _parent: unknown,
        _args: unknown,
        context: GraphQLContext
      ) => {
        requireUser(context);
        return {
          analytics: publicAnalytics(await cacheEngine.getAnalytics()),
          entries: await cacheEngine.listEntries(),
        };
      },
    },

    Mutation: {
      // Chat history (Supabase). The semantic cache itself lives in Redis, not here.
      createChatSession: (
        _parent: unknown,
        _args: unknown,
        context: GraphQLContext
      ) => {
        const user = requireUser(context);
        return createChatSession(user.id);
      },

      upsertChatMessage: async (
        _parent: unknown,
        { chatId, message }: { chatId: string; message: PersistedMessageInput },
        context: GraphQLContext
      ) => {
        const user = requireUser(context);
        if (message.role !== "user" && message.role !== "assistant") {
          throw new Error("Only user and assistant messages can be persisted");
        }
        await upsertChatMessage(user.id, chatId, {
          id: message.id,
          role: message.role,
          content: message.content,
          requestId: message.requestId ?? undefined,
          metadata: message.metadataJson ? JSON.parse(message.metadataJson) : {},
        });
        return true;
      },

      deleteChatSession: async (
        _parent: unknown,
        { chatId }: { chatId: string },
        context: GraphQLContext
      ) => {
        const user = requireUser(context);
        await deleteChatSession(user.id, chatId);
        return true;
      },

      chat: async (
        _parent: unknown,
        { input }: ChatInputArgs,
        context: GraphQLContext
      ) => {
        requireUser(context);
        const messages = Array.isArray(input.messages) ? input.messages : [];
        if (messages.length === 0) {
          throw new Error("messages array is required");
        }

        const model = (
          input.model ?? defaultModel()
        ).trim();

        const result = await cacheEngine.routeChatRequest({
          messages,
          model,
          adaptModel: input.adaptModel ?? undefined,
          temperature: input.temperature ?? undefined,
          maxTokens: input.maxTokens ?? undefined,
          reuseThreshold: input.reuseThreshold ?? undefined,
          adaptThreshold: input.adaptThreshold ?? undefined,
          bypassCache: Boolean(input.bypassCache),
        });

        return {
          content: result.content,
          model: result.model,
          adaptModel: result.adaptModel ?? null,
          requestId: result.requestId,
          cache: {
            path: result.path,
            similarityScore: result.similarityScore,
            reuseThreshold: result.reuseThreshold,
            adaptThreshold: result.adaptThreshold,
            namespace: result.namespace,
            matchedPrompt: result.matchedPrompt,
            matchedEntryId: result.matchedEntryId,
            ttlTier: result.ttlTier,
            reason: result.reason ?? null,
          },
          latencyMs: result.latencyMs,
          tokensUsed: result.tokensUsed,
          tokensSaved: result.tokensSaved,
          analytics: publicAnalytics(result.analytics),
        };
      },

      deleteCacheEntry: async (
        _parent: unknown,
        { id }: { id: string },
        context: GraphQLContext
      ) => {
        requireUser(context);
        const deleted = await cacheEngine.deleteEntry(id);
        return {
          deleted,
          analytics: publicAnalytics(await cacheEngine.getAnalytics()),
          entries: await cacheEngine.listEntries(),
        };
      },

      flushNamespace: async (
        _parent: unknown,
        { namespace }: { namespace: string },
        context: GraphQLContext
      ) => {
        requireUser(context);
        const removed = await cacheEngine.flushNamespace(namespace);
        return {
          removed,
          resetStats: false,
          analytics: publicAnalytics(await cacheEngine.getAnalytics()),
          entries: await cacheEngine.listEntries(),
        };
      },
      
      flushCache: async (
        _parent: unknown,
        { resetStats = false }: { resetStats?: boolean | null },
        context: GraphQLContext
      ) => {
        requireUser(context);
        const shouldReset = Boolean(resetStats);
        const removed = await cacheEngine.flushAll(shouldReset);
        return {
          removed,
          resetStats: shouldReset,
          analytics: publicAnalytics(await cacheEngine.getAnalytics()),
          entries: await cacheEngine.listEntries(),
        };
      },
    },
  },
});
