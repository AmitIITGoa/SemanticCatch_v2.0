import { graphqlRequest as request } from "@/lib/graphql";
import type { UiChatMessage } from "@/components/chat/types";
import type { ChatSessionSummary } from "@/lib/chatSession";

export async function fetchChatPersistenceEnabled(): Promise<boolean> {
  const data = await request<{ chatPersistence: { enabled: boolean } }>(`
    query ChatPersistence {
      chatPersistence { enabled }
    }
  `);
  return data.chatPersistence.enabled;
}

export async function fetchChatSessionsFromDb(): Promise<ChatSessionSummary[]> {
  const data = await request<{ chatSessions: ChatSessionSummary[] }>(`
    query ChatSessions {
      chatSessions {
        chatId
        title
        updatedAt
        messageCount
      }
    }
  `);
  return data.chatSessions;
}

export async function fetchChatMessagesFromDb(chatId: string): Promise<UiChatMessage[]> {
  const data = await request<{
    chatMessages: Array<{
      id: string;
      role: "user" | "assistant" | "system";
      content: string;
      requestId?: string | null;
      metadataJson: string;
    }>;
  }>(
    `
    query ChatMessages($chatId: ID!) {
      chatMessages(chatId: $chatId) {
        id
        role
        content
        requestId
        metadataJson
      }
    }
  `,
    { chatId }
  );

  return data.chatMessages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => {
      let meta: Partial<UiChatMessage> = {};
      try {
        meta = JSON.parse(m.metadataJson) as Partial<UiChatMessage>;
      } catch {
        meta = {};
      }
      return {
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        requestId: m.requestId ?? meta.requestId,
        model: meta.model,
        adaptModel: meta.adaptModel,
        latencyMs: meta.latencyMs,
        suggestions: meta.suggestions,
        tokensUsed: meta.tokensUsed,
        tokensSaved: meta.tokensSaved,
        cache: meta.cache,
      };
    });
}

function toPersisted(msg: UiChatMessage) {
  const { id, role, content, requestId, ...rest } = msg;
  return {
    id,
    role,
    content,
    requestId: requestId ?? null,
    metadataJson: JSON.stringify(rest),
  };
}

export async function createChatSessionInDb(): Promise<string> {
  const data = await request<{ createChatSession: string }>(`
    mutation CreateChatSession {
      createChatSession
    }
  `);
  return data.createChatSession;
}

export async function upsertChatMessageToDb(chatId: string, message: UiChatMessage): Promise<void> {
  await request<{ upsertChatMessage: boolean }>(
    `
    mutation UpsertChatMessage($chatId: ID!, $message: PersistedChatMessageInput!) {
      upsertChatMessage(chatId: $chatId, message: $message)
    }
  `,
    { chatId, message: toPersisted(message) }
  );
}

export async function deleteChatSessionInDb(chatId: string): Promise<void> {
  await request<{ deleteChatSession: boolean }>(
    `
    mutation DeleteChatSession($chatId: ID!) {
      deleteChatSession(chatId: $chatId)
    }
  `,
    { chatId }
  );
}