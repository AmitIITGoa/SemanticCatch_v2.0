import { getSupabase, isSupabaseConfigured } from "./client";

export interface DbChatSummary {
  chatId: string;
  title: string;
  updatedAt: number;
  messageCount: number;
}

export interface DbChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  requestId?: string | null;
  metadata: Record<string, unknown>;
  sortOrder: number;
}

function titleFromContent(content: string): string {
  const text = content.trim();
  if (!text) return "New chat";
  return text.length > 48 ? `${text.slice(0, 48)}…` : text;
}

export function chatPersistenceEnabled(): boolean {
  return isSupabaseConfigured() && getSupabase() !== null;
}

export async function listChatSessions(userId: string): Promise<DbChatSummary[]> {
  const db = getSupabase();
  if (!db) return [];

  const { data, error } = await db
    .from("chats")
    .select("id, title, updated_at, chat_messages(count)")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((chat) => ({
      chatId: chat.id,
      title: chat.title,
      updatedAt: new Date(chat.updated_at).getTime(),
      messageCount: (chat.chat_messages as unknown as Array<{ count: number }>)[0]?.count ?? 0,
    }))
    .filter((s) => s.messageCount > 0);
}

export async function createChatSession(userId: string): Promise<string> {
  const db = getSupabase();
  if (!db) throw new Error("Supabase is not configured");

  const { data, error } = await db
    .from("chats")
    .insert({
      title: "New chat",
      user_id: userId,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return data.id;
}

async function assertChatOwnership(userId: string, chatId: string): Promise<void> {
  const db = getSupabase();
  if (!db) throw new Error("Supabase is not configured");

  const { data, error } = await db
    .from("chats")
    .select("id")
    .eq("id", chatId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Chat not found");
}

export async function getChatMessages(
  userId: string,
  chatId: string
): Promise<DbChatMessage[]> {
  await assertChatOwnership(userId, chatId);

  const db = getSupabase();
  if (!db) return [];

  const { data, error } = await db
    .from("chat_messages")
    .select("id, role, content, request_id, metadata, sort_order")
    .eq("chat_id", chatId)
    .order("sort_order", { ascending: true });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => ({
    id: row.id,
    role: row.role as DbChatMessage["role"],
    content: row.content,
    requestId: row.request_id,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    sortOrder: row.sort_order,
  }));
}

export interface ChatMessageWrite {
  id: string;
  role: "user" | "assistant";
  content: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
}

/** One row at a time: INSERT new messages, UPDATE existing (e.g. assistant metadata). */
export async function upsertChatMessage(
  userId: string,
  chatId: string,
  message: ChatMessageWrite
): Promise<void> {
  await assertChatOwnership(userId, chatId);

  const db = getSupabase();
  if (!db) throw new Error("Supabase is not configured");

  const now = new Date().toISOString();

  const { data: existing, error: findErr } = await db
    .from("chat_messages")
    .select("id, chat_id")
    .eq("id", message.id)
    .maybeSingle();
  if (findErr) throw new Error(findErr.message);

  if (existing) {
    if (existing.chat_id !== chatId) {
      throw new Error("Message does not belong to this chat");
    }

    const { error } = await db
      .from("chat_messages")
      .update({
        content: message.content,
        request_id: message.requestId ?? null,
        metadata: message.metadata ?? {},
      })
      .eq("id", message.id)
      .eq("chat_id", chatId);
    if (error) throw new Error(error.message);

    const { error: chatErr } = await db
      .from("chats")
      .update({ updated_at: now })
      .eq("id", chatId)
      .eq("user_id", userId);
    if (chatErr) throw new Error(chatErr.message);
    return;
  }

  const { count, error: countErr } = await db
    .from("chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("chat_id", chatId);
  if (countErr) throw new Error(countErr.message);

  const sortOrder = count ?? 0;

  const { error: insErr } = await db.from("chat_messages").insert({
    id: message.id,
    chat_id: chatId,
    role: message.role,
    content: message.content,
    request_id: message.requestId ?? null,
    metadata: message.metadata ?? {},
    sort_order: sortOrder,
  });
  if (insErr) throw new Error(insErr.message);

  const { error: chatErr } = await db
    .from("chats")
    .update({ updated_at: now })
    .eq("id", chatId)
    .eq("user_id", userId);
  if (chatErr) throw new Error(chatErr.message);

  if (message.role === "user") {
    const { data: firstUserMessage, error: firstUserErr } = await db
      .from("chat_messages")
      .select("content")
      .eq("chat_id", chatId)
      .eq("role", "user")
      .order("sort_order", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (firstUserErr) throw new Error(firstUserErr.message);

    const { error: titleErr } = await db
      .from("chats")
      .update({ title: titleFromContent(firstUserMessage?.content ?? message.content) })
      .eq("id", chatId)
      .eq("user_id", userId)
      .eq("title", "New chat");
    if (titleErr) throw new Error(titleErr.message);
  }
}

export async function deleteChatSession(userId: string, chatId: string): Promise<void> {
  const db = getSupabase();
  if (!db) throw new Error("Supabase is not configured");

  const { error } = await db
    .from("chats")
    .delete()
    .eq("id", chatId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}