"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { CacheAnalytics, ChatMessage } from "@/lib/types";
import {
  fetchCacheState,
  fetchModels,
  fetchSuggestions,
  sendChatMutation,
} from "@/lib/graphql";
import {
  appendChatMessage,
  listChats,
  loadMessages,
  removeChat,
  resolveInitialChat,
  selectChat,
  startNewChat,
  updateChatMessage,
} from "@/lib/chatPersistence";
import type { ChatSessionSummary } from "@/lib/chatSession";
import { supabase } from "@/lib/supabase/client";
import { ChatPanel } from "@/components/chat/ChatPanel";
import type { UiChatMessage } from "@/components/chat/types";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopLoadingBar } from "@/components/ui";
import styles from "./page.module.css";

const EMPTY_ANALYTICS: CacheAnalytics = {
  totalRequests: 0,
  reuseCount: 0,
  adaptCount: 0,
  adaptRejectedCount: 0,
  generateCount: 0,
  bypassCount: 0,
  adaptRejectionRate: 0,
  hitRate: 0,
  tokensUsedTotal: 0,
  tokensUsedPrompt: 0,
  tokensUsedCompletion: 0,
  tokensSavedTotal: 0,
  tokensSavedPrompt: 0,
  tokensSavedCompletion: 0,
  tokenSavingsPercent: 0,
  avgReuseLatencyMs: 0,
  avgAdaptLatencyMs: 0,
  avgGenerateLatencyMs: 0,
  totalEntries: 0,
  activeNamespaces: 0,
};

function ChatWorkspace({ onLogout }: { onLogout: () => Promise<void> }) {
  const [models, setModels] = useState<Array<{ name: string; parameterSize?: string }>>([]);
  const [ollamaConnected, setOllamaConnected] = useState(false);
  const [selectedModel, setSelectedModel] = useState("groq:openai/gpt-oss-20b");
  const [adaptModel, setAdaptModel] = useState("groq:openai/gpt-oss-20b");
  const [reuseThreshold, setReuseThreshold] = useState(0.90);
  const [adaptThreshold, setAdaptThreshold] = useState(0.50);
  const [temperature, setTemperature] = useState(0.7);
  const [bypassCache, setBypassCache] = useState(false);
  const [multiTurnMode, setMultiTurnMode] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a concise, helpful AI assistant."
  );

  const [chatId, setChatId] = useState("");
  const [chatSessions, setChatSessions] = useState<ChatSessionSummary[]>([]);
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [analytics, setAnalytics] = useState<CacheAnalytics>(EMPTY_ANALYTICS);

  const refreshChatSessions = useCallback(async () => {
    try {
      setChatSessions(await listChats());
    } catch (err) {
      console.error("Failed to list chats:", err);
    }
  }, []);

  const refreshAnalytics = useCallback(async () => {
    try {
      const data = await fetchCacheState();
      setAnalytics(data.analytics);
    } catch (err) {
      console.error("Failed to fetch cache stats:", err);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const { chatId: id, messages: initial } = await resolveInitialChat();
        setChatId(id);
        setMessages(initial);
        await refreshChatSessions();
      } catch (err) {
        console.error("Failed to load chat:", err);
      }
    })();
  }, [refreshChatSessions]);

  useEffect(() => {
    async function init() {
      try {
        const data = await fetchModels();
        setOllamaConnected(data.connected);
        setModels(
          data.models.map((m) => ({
            name: m.name,
            parameterSize: m.parameterSize ?? undefined,
          }))
        );
        if (data.models.length > 0) {
          const preferred =
            data.models.find((m) => m.name === "groq:openai/gpt-oss-20b") ??
            data.models.find((m) => m.name.startsWith("groq:")) ??
            data.models.find((m) => m.name.includes("gemma4")) ??
            data.models[0];
          setSelectedModel(preferred.name);
          setAdaptModel(preferred.name);
        }
      } catch (err) {
        console.error("Failed to load Ollama models:", err);
      }
      await refreshAnalytics();
    }
    init();
  }, [refreshAnalytics]);

  const openChat = async (id: string) => {
    setActionLoading(true);
    selectChat(id);
    setChatId(id);
    try {
      setMessages(await loadMessages(id));
    } catch (err) {
      console.error("Failed to load messages:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartNewChat = async () => {
    setActionLoading(true);
    try {
      const id = await startNewChat();
      setChatId(id);
      setMessages([]);
      await refreshChatSessions();
    } catch (err) {
      console.error("Failed to start chat:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteChat = async (id: string) => {
    setActionLoading(true);
    try {
      await removeChat(id);
      await refreshChatSessions();
      if (id === chatId) {
        const remaining = await listChats();
        if (remaining.length > 0) {
          await openChat(remaining[0].chatId);
        } else {
          await handleStartNewChat();
        }
      }
    } catch (err) {
      console.error("Failed to delete chat:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogout = async () => {
    setActionLoading(true);
    try {
      await onLogout();
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendMessage = async (text: string) => {
    const userMsg: UiChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsLoading(true);

    try {
      await appendChatMessage(chatId, userMsg);
      await refreshChatSessions();

      const apiMessages: ChatMessage[] = [];
      if (systemPrompt.trim()) {
        apiMessages.push({ role: "system", content: systemPrompt.trim() });
      }
      if (multiTurnMode) {
        for (const m of nextMessages) {
          apiMessages.push({ role: m.role, content: m.content });
        }
      } else {
        apiMessages.push({ role: "user", content: text });
      }

      const data = await sendChatMutation({
        messages: apiMessages,
        model: selectedModel,
        adaptModel,
        temperature,
        reuseThreshold,
        adaptThreshold,
        bypassCache,
      });

      const assistantMsg: UiChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.content,
        requestId: data.requestId,
        model: data.model,
        adaptModel: data.adaptModel ?? undefined,
        latencyMs: data.latencyMs,
        tokensUsed: data.tokensUsed,
        tokensSaved: data.tokensSaved,
        cache: {
          path: data.cache.path,
          similarityScore: data.cache.similarityScore,
          reuseThreshold: data.cache.reuseThreshold,
          adaptThreshold: data.cache.adaptThreshold,
          namespace: data.cache.namespace,
          matchedPrompt: data.cache.matchedPrompt,
          ttlTier: data.cache.ttlTier,
          reason: data.cache.reason ?? undefined,
        },
      };

      setMessages((prev) => [...prev, assistantMsg]);

      try {
        await appendChatMessage(chatId, assistantMsg);
        await refreshChatSessions();
      } catch (err) {
        console.error("Failed to persist assistant message:", err);
      }

      void fetchSuggestions(text, data.content, adaptModel || selectedModel)
        .then((suggestions) => {
          const withSuggestions = { ...assistantMsg, suggestions };
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsg.id ? withSuggestions : m))
          );
          void updateChatMessage(chatId, withSuggestions).catch((err) =>
            console.error("Failed to persist suggestions:", err)
          );
        })
        .catch(() => {});

      if (data.analytics) {
        setAnalytics(data.analytics);
      } else {
        await refreshAnalytics();
      }
    } catch (err) {
      const errorMsg: UiChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: `Error: ${err instanceof Error ? err.message : "Failed to reach backend"}`,
      };
      setMessages((prev) => [...prev, errorMsg]);
      void appendChatMessage(chatId, errorMsg).catch((e) =>
        console.error("Failed to persist error message:", e)
      );
    } finally {
      setIsLoading(false);
    }
  };

  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className={styles.shell}>
      <TopLoadingBar active={actionLoading} />
      <Sidebar
        analytics={analytics}
        chatSessions={chatSessions}
        activeChatId={chatId}
        onSelectChat={(id) => {
          void openChat(id);
          setSidebarOpen(false);
        }}
        onDeleteChat={(id) => void handleDeleteChat(id)}
        mobileOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className={styles.main}>
        <ChatPanel
          models={models}
          ollamaConnected={ollamaConnected}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
          adaptModel={adaptModel}
          onSelectAdaptModel={setAdaptModel}
          reuseThreshold={reuseThreshold}
          onChangeReuseThreshold={setReuseThreshold}
          adaptThreshold={adaptThreshold}
          onChangeAdaptThreshold={setAdaptThreshold}
          temperature={temperature}
          onChangeTemperature={setTemperature}
          bypassCache={bypassCache}
          onToggleBypass={setBypassCache}
          multiTurnMode={multiTurnMode}
          onToggleMultiTurnMode={setMultiTurnMode}
          systemPrompt={systemPrompt}
          onChangeSystemPrompt={setSystemPrompt}
          messages={messages}
          isLoading={isLoading}
          onSendMessage={handleSendMessage}
          onNewChat={() => void handleStartNewChat()}
          onLogout={() => void handleLogout()}
          onOpenSidebar={() => setSidebarOpen(true)}
        />
      </main>
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error || !data.session) {
        setIsAuthenticated(false);
        router.replace("/auth");
        return;
      }

      setIsAuthenticated(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (!session) {
        setIsAuthenticated(false);
        router.replace("/auth");
        return;
      }

      setIsAuthenticated(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  if (isAuthenticated !== true) {
    return (
      <main className={styles.authLoading}>
        {isAuthenticated === false ? "Redirecting to sign in…" : "Checking your session…"}
      </main>
    );
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Failed to sign out:", error);
    }

    router.replace("/auth");
  }

  return <ChatWorkspace onLogout={handleLogout} />;
}