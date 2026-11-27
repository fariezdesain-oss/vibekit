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
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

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
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopied(true);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  }

  return (
    <div className="space-y-1.5">
      {isDisconnected && (
        <div
          role="status"
          className="flex items-center gap-1.5 rounded-[8px] border border-warning/40 bg-warning/10 px-2.5 py-1 text-[10.5px] text-warning"
        >
          <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
          Koneksi terputus, mencoba lagi...
        </div>
      )}

      <Card
        role="status"
        aria-live="polite"
        className={cn(
          "rounded-[8px] sm:rounded-[8px]",
          minimized || compact
            ? "px-2.5 py-1.5 sm:px-3 sm:py-1.5"
            : "px-2.5 py-1.5 sm:px-3 sm:py-2",
          status === "completed" && "border-success/45 bg-success/10",
          status === "blocked" && "border-warning/45 bg-warning/10",
          status === "loading" && "border-accent/35 bg-surface/90",
        )}
      >
        <div className="flex flex-col gap-1.5 sm:gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-start sm:items-center gap-1.5 text-[11px] font-semibold leading-tight text-foreground">
              {status === "completed" ? (
                <CheckCircle2
                  className="mt-0.5 sm:mt-0 h-3 w-3 shrink-0 text-success"
                  aria-hidden="true"
                />
              ) : status === "blocked" ? (
                <AlertTriangle
                  className="mt-0.5 sm:mt-0 h-3 w-3 shrink-0 text-warning"
                  aria-hidden="true"
                />
              ) : (
                <Loader2
                  className="mt-0.5 sm:mt-0 h-3 w-3 shrink-0 animate-spin text-accent"
                  aria-hidden="true"
                />
              )}
              <span className="line-clamp-2 sm:truncate">{title}</span>
            </div>
            {!minimized && (
              <p className="text-[10.5px] leading-snug text-muted">
                {description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] font-medium leading-none",
                status === "completed" &&
                  "border-success/40 bg-surface text-success",
                status === "blocked" &&
                  "border-warning/40 bg-surface text-warning",
                status === "loading" &&
                  "border-border bg-surface-elevated text-muted",
              )}
            >
              {status === "completed" ? (
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              ) : status === "blocked" ? (
                <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
              ) : (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse"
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
                size="compact"
                className="h-6 sm:h-6 rounded-[6px] px-2 text-[10.5px]"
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
          <div className="mt-1.5 rounded-[6px] border border-border bg-background px-2.5 py-1.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10.5px] font-medium text-muted">
                Prompt untuk ditempel ke AI agent kamu:
              </span>
              <Button
                variant="secondary"
                size="compact"
                onClick={handleCopy}
                className="h-6 sm:h-6 rounded-[6px] px-2 text-[10.5px]"
              >
                {copied ? (
                  <>
                    <Check
                      className="h-3 w-3 text-success"
                      aria-hidden="true"
                    />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Salin Prompt
                  </>
                )}
              </Button>
            </div>
            <code className="block font-mono text-[10.5px] leading-relaxed text-foreground break-words select-all">
              {defaultPrompt}
            </code>
          </div>
        )}
      </Card>
    </div>
  );
}
