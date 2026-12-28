"use client";

import { useState } from "react";
import { ChatHeader } from "./ChatHeader";
import { Composer } from "./Composer";
import { MessageList } from "./MessageList";
import { TuningPopover } from "./TuningPopover";
import type { ModelOption, UiChatMessage } from "./types";
import styles from "./ChatPanel.module.css";

interface ChatPanelProps {
  models: ModelOption[];
  ollamaConnected: boolean;
  selectedModel: string;
  onSelectModel: (model: string) => void;
  adaptModel: string;
  onSelectAdaptModel: (model: string) => void;
  reuseThreshold: number;
  onChangeReuseThreshold: (v: number) => void;
  adaptThreshold: number;
  onChangeAdaptThreshold: (v: number) => void;
  temperature: number;
  onChangeTemperature: (v: number) => void;
  bypassCache: boolean;
  onToggleBypass: (v: boolean) => void;
  multiTurnMode: boolean;
  onToggleMultiTurnMode: (v: boolean) => void;
  systemPrompt: string;
  onChangeSystemPrompt: (v: string) => void;
  messages: UiChatMessage[];
  isLoading: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onNewChat: () => void;
  onLogout: () => void;
  onOpenSidebar?: () => void;
}

export function ChatPanel(props: ChatPanelProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const lastMessage = props.messages[props.messages.length - 1];
  const suggestions =
    !props.isLoading && lastMessage?.role === "assistant" ? lastMessage.suggestions ?? [] : [];

  return (
    <div className={styles.root}>
      <ChatHeader
        models={props.models}
        ollamaConnected={props.ollamaConnected}
        selectedModel={props.selectedModel}
        onSelectModel={props.onSelectModel}
        multiTurnMode={props.multiTurnMode}
        onToggleMultiTurnMode={props.onToggleMultiTurnMode}
        bypassCache={props.bypassCache}
        onToggleBypass={props.onToggleBypass}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        onNewChat={props.onNewChat}
        onLogout={props.onLogout}
        onOpenSidebar={props.onOpenSidebar}
        settingsPanel={
          settingsOpen && (
            <TuningPopover
              models={props.models}
              adaptModel={props.adaptModel}
              onSelectAdaptModel={props.onSelectAdaptModel}
              temperature={props.temperature}
              onChangeTemperature={props.onChangeTemperature}
              reuseThreshold={props.reuseThreshold}
              onChangeReuseThreshold={props.onChangeReuseThreshold}
              adaptThreshold={props.adaptThreshold}
              onChangeAdaptThreshold={props.onChangeAdaptThreshold}
              bypassCache={props.bypassCache}
              onToggleBypass={props.onToggleBypass}
              multiTurnMode={props.multiTurnMode}
              onToggleMultiTurnMode={props.onToggleMultiTurnMode}
              systemPrompt={props.systemPrompt}
              onChangeSystemPrompt={props.onChangeSystemPrompt}
            />
          )
        }
      />

      <MessageList
        messages={props.messages}
        isLoading={props.isLoading}
        onBackgroundClick={() => setSettingsOpen(false)}
      />

      <Composer
        isLoading={props.isLoading}
        suggestions={suggestions}
        reuseThreshold={props.reuseThreshold}
        adaptThreshold={props.adaptThreshold}
        onSendMessage={props.onSendMessage}
      />
    </div>
  );
}
