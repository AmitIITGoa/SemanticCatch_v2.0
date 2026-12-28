import type { UiChatMessage } from "@/components/chat/types";

const ACTIVE_CHAT_KEY = "semantic-cache:active-chat-id";
const SESSIONS_KEY = "semantic-cache:sessions";

export interface StoredSession {
  chatId: string;
  messages: UiChatMessage[];
  updatedAt: number;
}

export interface ChatSessionSummary {
  chatId: string;
  title: string;
  updatedAt: number;
  messageCount: number;
}

function readSessions(): Record<string, StoredSession> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredSession>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSessions(sessions: Record<string, StoredSession>) {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

function sessionTitle(messages: UiChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser?.content.trim()) return "New chat";
  const text = firstUser.content.trim();
  return text.length > 48 ? `${text.slice(0, 48)}…` : text;
}

export function getOrCreateActiveChatId(): string {
  let chatId = localStorage.getItem(ACTIVE_CHAT_KEY);
  if (!chatId) {
    chatId = crypto.randomUUID();
    localStorage.setItem(ACTIVE_CHAT_KEY, chatId);
  }
  return chatId;
}

/** New chat window: new id, empty thread (saved locally once you send a message). */
export function beginNewChat(): string {
  const chatId = crypto.randomUUID();
  localStorage.setItem(ACTIVE_CHAT_KEY, chatId);
  return chatId;
}

export function setActiveChatId(chatId: string) {
  localStorage.setItem(ACTIVE_CHAT_KEY, chatId);
}

export function loadChatMessages(chatId: string): UiChatMessage[] {
  const session = readSessions()[chatId];
  return Array.isArray(session?.messages) ? session.messages : [];
}

export function saveChatMessages(chatId: string, messages: UiChatMessage[]) {
  const sessions = readSessions();
  if (messages.length === 0) {
    delete sessions[chatId];
    writeSessions(sessions);
    return;
  }
  sessions[chatId] = {
    chatId,
    messages,
    updatedAt: Date.now(),
  };
  writeSessions(sessions);
}

export function listChatSessions(): ChatSessionSummary[] {
  const sessions = readSessions();
  return Object.values(sessions)
    .filter((s) => s.messages.length > 0)
    .map((s) => ({
      chatId: s.chatId,
      title: sessionTitle(s.messages),
      updatedAt: s.updatedAt,
      messageCount: s.messages.length,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteChatSession(chatId: string) {
  const sessions = readSessions();
  delete sessions[chatId];
  writeSessions(sessions);
  if (localStorage.getItem(ACTIVE_CHAT_KEY) === chatId) {
    localStorage.removeItem(ACTIVE_CHAT_KEY);
  }
}