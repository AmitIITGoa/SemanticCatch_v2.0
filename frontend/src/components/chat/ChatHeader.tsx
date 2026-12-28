import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleUserRound, LogOut, Menu, SlidersHorizontal, SquarePen } from "lucide-react";
import { Button, IconButton, Select, StatusPill, Toggle } from "@/components/ui";
import { ModelOptions } from "./ModelOptions";
import type { ModelOption } from "./types";
import styles from "./ChatHeader.module.css";

interface ChatHeaderProps {
  models: ModelOption[];
  ollamaConnected: boolean;
  selectedModel: string;
  onSelectModel: (model: string) => void;
  multiTurnMode: boolean;
  onToggleMultiTurnMode: (v: boolean) => void;
  bypassCache: boolean;
  onToggleBypass: (v: boolean) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onNewChat: () => void;
  onLogout: () => void;
  onOpenSidebar?: () => void;
  /** Rendered inside the header so it can anchor to it (the tuning popover). */
  settingsPanel?: ReactNode;
}

export function ChatHeader(props: ChatHeaderProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;

    function closeProfileMenu(event: MouseEvent) {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }

    document.addEventListener("mousedown", closeProfileMenu);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeProfileMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen]);

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        {props.onOpenSidebar && (
          <IconButton
            label="Open sidebar"
            icon={<Menu className={styles.menuIcon} />}
            onClick={props.onOpenSidebar}
            className={styles.menuButton}
          />
        )}
        <label className="sr-only" htmlFor="main-model">
          Main model
        </label>
        <Select
          id="main-model"
          variant="bare"
          value={props.selectedModel}
          onChange={(e) => props.onSelectModel(e.target.value)}
          title="Main model (Path C – Generate)"
        >
          <ModelOptions models={props.models} current={props.selectedModel} />
        </Select>
        <StatusPill ok={props.ollamaConnected} okLabel="Ollama connected" badLabel="Ollama offline" />
      </div>

      <div className={styles.actions}>
        <div className={styles.toggles}>
          <Toggle
            checked={props.multiTurnMode}
            onChange={props.onToggleMultiTurnMode}
            label="Multi-turn"
            title="Send full chat history; the Safety Gate skips caching multi-turn follow-ups"
          />
          <Toggle
            checked={props.bypassCache}
            onChange={props.onToggleBypass}
            label="Bypass cache"
            title="Skip the semantic cache and always generate"
          />
        </div>
        <Button active={props.settingsOpen} aria-expanded={props.settingsOpen} onClick={props.onToggleSettings}>
          <SlidersHorizontal className={styles.actionIcon} />
          <span className={styles.tuningLabel}>Tuning</span>
        </Button>
        <Button onClick={props.onNewChat} title="Start a new chat" className={styles.newChat}>
          <SquarePen className={styles.actionIcon} />
          New
        </Button>
        <div className={styles.profileMenu} ref={profileMenuRef}>
          <IconButton
            label="Open profile menu"
            icon={<CircleUserRound className={styles.profileIcon} />}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            onClick={() => setProfileOpen((open) => !open)}
          />
          {profileOpen && (
            <div className={styles.profileDropdown} role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  props.onLogout();
                }}
              >
                <LogOut aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {props.settingsPanel}
    </header>
  );
}
