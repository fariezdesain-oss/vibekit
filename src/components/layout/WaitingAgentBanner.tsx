"use client";

import { Check, Copy, Loader2, WifiOff } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface WaitingAgentBannerProps {
  projectId: string;
  title: string;
  description: string;
  promptText?: string;
  isDisconnected?: boolean;
}

export function WaitingAgentBanner({
  projectId,
  title,
  description,
  promptText,
  isDisconnected = false,
}: WaitingAgentBannerProps) {
  const [copied, setCopied] = useState(false);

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
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          Koneksi terputus, mencoba lagi…
        </div>
      )}

      <Card className="border-accent/35 bg-surface/90">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              {title}
            </div>
            <p className="text-sm text-muted">{description}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-xs text-muted">
            <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
            Sinkronisasi otomatis 3 dtk
          </span>
        </div>

        <div className="mt-4 rounded-[10px] border border-border bg-background p-3">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-muted">
              Prompt untuk ditempel ke AI agent kamu:
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              className="h-7 px-2.5 text-xs"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-success" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin Prompt
                </>
              )}
            </Button>
          </div>
          <code className="block font-mono text-xs text-foreground break-words select-all">
            {defaultPrompt}
          </code>
        </div>
      </Card>
    </div>
  );
}

