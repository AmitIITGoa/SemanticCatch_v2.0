/**
 * Chat storage: Supabase (append/upsert per message via GraphQL) when configured,
 * else localStorage snapshot per thread.
 */
import type { UiChatMessage } from "@/components/chat/types";
import {
  beginNewChat as beginNewChatLocal,
  deleteChatSession as deleteChatSessionLocal,
  getOrCreateActiveChatId,
  listChatSessions as listChatSessionsLocal,
  loadChatMessages as loadChatMessagesLocal,
  saveChatMessages as saveChatMessagesLocal,
  setActiveChatId,
  type ChatSessionSummary,
} from "@/lib/chatSession";
import {
  createChatSessionInDb,
  deleteChatSessionInDb,
  fetchChatMessagesFromDb,
  fetchChatPersistenceEnabled,
  fetchChatSessionsFromDb,
  upsertChatMessageToDb,
} from "@/lib/chatGraphql";

let remoteEnabled: boolean | null = null;

export async function isDbChatEnabled(): Promise<boolean> {
  if (remoteEnabled !== null) return remoteEnabled;
  try {
    remoteEnabled = await fetchChatPersistenceEnabled();
  } catch {
    remoteEnabled = false;
  }
  return remoteEnabled;
}

export async function resolveInitialChat(): Promise<{ chatId: string; messages: UiChatMessage[] }> {
  if (await isDbChatEnabled()) {
    const sessions = await fetchChatSessionsFromDb();
    if (sessions.length > 0) {
      const active = getOrCreateActiveChatId();
      const match = sessions.find((s) => s.chatId === active);
      const chatId = match?.chatId ?? sessions[0].chatId;
      setActiveChatId(chatId);
      const messages = await fetchChatMessagesFromDb(chatId);
      return { chatId, messages };
    }
    const chatId = await createChatSessionInDb();
    setActiveChatId(chatId);
    return { chatId, messages: [] };
  }

  const chatId = getOrCreateActiveChatId();
  return { chatId, messages: loadChatMessagesLocal(chatId) };
}

export async function listChats(): Promise<ChatSessionSummary[]> {
  if (await isDbChatEnabled()) {
    return fetchChatSessionsFromDb();
  }
  return listChatSessionsLocal();
}

export async function loadMessages(chatId: string): Promise<UiChatMessage[]> {
  if (await isDbChatEnabled()) {
    return fetchChatMessagesFromDb(chatId);
  }
  return loadChatMessagesLocal(chatId);
}

/** Insert one new message (user or assistant). */
export async function appendChatMessage(chatId: string, message: UiChatMessage): Promise<void> {
  if (await isDbChatEnabled()) {
    await upsertChatMessageToDb(chatId, message);
    return;
  }
  const prev = loadChatMessagesLocal(chatId);
  saveChatMessagesLocal(chatId, [...prev, message]);
}

/** Update an existing message row (e.g. assistant metadata / suggestions). */
export async function updateChatMessage(chatId: string, message: UiChatMessage): Promise<void> {
  if (await isDbChatEnabled()) {
    await upsertChatMessageToDb(chatId, message);
    return;
  }
  const prev = loadChatMessagesLocal(chatId);
  saveChatMessagesLocal(
    chatId,
    prev.map((m) => (m.id === message.id ? message : m))
  );
}

export async function startNewChat(): Promise<string> {
  if (await isDbChatEnabled()) {
    const chatId = await createChatSessionInDb();
    setActiveChatId(chatId);
    return chatId;
  }
  return beginNewChatLocal();
}

export async function removeChat(chatId: string): Promise<void> {
  if (await isDbChatEnabled()) {
    await deleteChatSessionInDb(chatId);
    return;
  }
  deleteChatSessionLocal(chatId);
}

export function selectChat(chatId: string) {
  setActiveChatId(chatId);
}