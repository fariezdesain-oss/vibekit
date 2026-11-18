"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  WifiOff,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AgentWaitStatus } from "@/lib/agent-progress";
import { cn } from "@/lib/utils";

interface WaitingAgentBannerProps {
  projectId: string;
  title: string;
  description: string;
  status?: AgentWaitStatus;
  statusLabel?: string;
  promptText?: string;
  showPrompt?: boolean;
  compact?: boolean;
  collapsible?: boolean;
  action?: ReactNode;
  isDisconnected?: boolean;
}

export function WaitingAgentBanner({
  projectId,
  title,
  description,
  status = "loading",
  statusLabel,
  promptText,
  showPrompt,
  compact = false,
  collapsible = true,
  action,
  isDisconnected = false,
}: WaitingAgentBannerProps) {
  const [copied, setCopied] = useState(false);

  const shouldShowPrompt = showPrompt ?? status === "loading";
  const [prevShouldShowPrompt, setPrevShouldShowPrompt] =
    useState(shouldShowPrompt);
  const [minimized, setMinimized] = useState(false);

  if (shouldShowPrompt !== prevShouldShowPrompt) {
    setPrevShouldShowPrompt(shouldShowPrompt);
    if (shouldShowPrompt) {
      setMinimized(false);
    }
  }
  const resolvedLabel =
    statusLabel ??
    (status === "completed"
      ? "Selesai"
      : status === "blocked"
        ? "Butuh tindakan"
        : "Sinkronisasi otomatis 3 dtk");

  const defaultPrompt =
    promptText ??
    `Gunakan tool VibeKit. Lanjutkan project ${projectId}: panggil get_project_status, lalu ikuti LANGKAH_BERIKUTNYA.`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(defaultPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  }

  return (
    <div className="space-y-3">
      {isDisconnected && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-warning/40 bg-warning/10 px-3.5 py-2 text-xs text-warning"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Koneksi terputus, mencoba lagi...
        </div>
      )}

      <Card
        role="status"
        aria-live="polite"
        className={cn(
          minimized ? "px-3.5 py-2" : compact ? "px-4 py-3" : "",
          status === "completed" && "border-success/45 bg-success/10",
          status === "blocked" && "border-warning/45 bg-warning/10",
          status === "loading" && "border-accent/35 bg-surface/90",
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              {status === "completed" ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-success"
                  aria-hidden="true"
                />
              ) : status === "blocked" ? (
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
              ) : (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-accent"
                  aria-hidden="true"
                />
              )}
              <span className="truncate">{title}</span>
            </div>
            {!minimized && (
              <p className="text-xs sm:text-sm text-muted">{description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                status === "completed" &&
                  "border-success/40 bg-surface text-success",
                status === "blocked" &&
                  "border-warning/40 bg-surface text-warning",
                status === "loading" &&
                  "border-border bg-surface-elevated text-muted",
              )}
            >
              {status === "completed" ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : status === "blocked" ? (
                <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
              ) : (
                <span
                  className="h-2 w-2 rounded-full bg-accent animate-pulse"
                  aria-hidden="true"
                />
              )}
              {resolvedLabel}
            </span>
            {action}
            {collapsible && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                aria-expanded={!minimized}
                aria-label={minimized ? "Tampilkan banner prompt" : "Minimize banner prompt"}
                onClick={() => setMinimized((prev) => !prev)}
              >
                {minimized ? (
                  <>
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    Tampilkan
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3 w-3" aria-hidden="true" />
                    Minimize
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {!minimized && shouldShowPrompt && (
          <div className="mt-4 rounded-[10px] border border-border bg-background p-3">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-medium text-muted">
                Prompt untuk ditempel ke AI agent kamu:
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                className="h-8 sm:h-7 px-2.5 text-xs"
              >
                {copied ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-success"
                      aria-hidden="true"
                    />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Salin Prompt
                  </>
                )}
              </Button>
            </div>
            <code className="block font-mono text-xs text-foreground break-words select-all">
              {defaultPrompt}
            </code>
          </div>
        )}
      </Card>
    </div>
  );
}
