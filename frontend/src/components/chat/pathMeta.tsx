import type { ReactNode } from "react";
import { GitBranch, RefreshCw, Sparkles, Zap } from "lucide-react";
import type { CachePath } from "@/lib/types";

export type PathTone = "accent" | "warn" | "muted";

interface PathMeta {
  label: string;
  tone: PathTone;
  icon: ReactNode;
}

const ICON_CLASS = "h-3.5 w-3.5";

export const PATH_META: Record<CachePath, PathMeta> = {
  REUSE: { label: "Reused from cache", tone: "accent", icon: <Zap className={ICON_CLASS} /> },
  ADAPT: { label: "Adapted from cache", tone: "warn", icon: <GitBranch className={ICON_CLASS} /> },
  ADAPT_REJECTED: {
    label: "Fresh response generated",
    tone: "accent",
    icon: <Sparkles className={ICON_CLASS} />,
  },
  GENERATE: { label: "Generated", tone: "muted", icon: <RefreshCw className={ICON_CLASS} /> },
  BYPASS: { label: "Cache bypassed", tone: "muted", icon: <RefreshCw className={ICON_CLASS} /> },
};
