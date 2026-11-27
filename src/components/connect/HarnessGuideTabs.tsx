"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  buildMcpHarnessSnippets,
  HARNESS_TAB_ORDER,
  type HarnessTab,
  type McpServerName,
} from "@/lib/mcp-harness-guides";
import { cn } from "@/lib/utils";

interface HarnessGuideTabsProps {
  mcpUrl: string;
  activeToken: string | null;
  serverName?: McpServerName;
  title?: string;
  description?: string;
}

export function HarnessGuideTabs({
  mcpUrl,
  activeToken,
  serverName = "vibekit",
  title = "Langkah 2 · Hubungkan Agent Harness",
  description = "Pilih aplikasi AI agent yang kamu gunakan lalu salin konfigurasi MCP di bawah ini.",
}: HarnessGuideTabsProps) {
  const [tab, setTab] = useState<HarnessTab>("claude");
  const [copied, setCopied] = useState(false);
  const tabIdPrefix = useId();
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const snippets = buildMcpHarnessSnippets({
    serverName,
    mcpUrl,
    activeToken,
  });

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippets[tab].code);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopied(true);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      // ignore
    }
  }

  const activeSnippet = snippets[tab];

  return (
    <Card className="space-y-3 sm:space-y-4">
      <div>
        <h2 className="flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-semibold">
          <Terminal className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" aria-hidden="true" />
          {title}
        </h2>
        <p className="mt-1 text-[11px] sm:text-xs text-muted">{description}</p>
      </div>

      <div
        role="tablist"
        aria-label={`Pilih agent harness untuk server ${serverName}`}
        className="flex flex-nowrap overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap gap-1.5 sm:gap-2"
      >
        {HARNESS_TAB_ORDER.map((key) => {
          const selected = tab === key;
          return (
            <button
              key={key}
              id={`${tabIdPrefix}-tab-${key}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${tabIdPrefix}-panel-${key}`}
              onClick={() => {
                setTab(key);
                setCopied(false);
              }}
              className={cn(
                "inline-flex shrink-0 h-8 sm:h-auto items-center rounded-full border px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                selected
                  ? "border-accent bg-accent/15 text-foreground"
                  : "border-border bg-background text-muted hover:text-foreground",
              )}
            >
              {snippets[key].label}
            </button>
          );
        })}
      </div>

      <div
        id={`${tabIdPrefix}-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`${tabIdPrefix}-tab-${tab}`}
        className="space-y-2"
      >
        <div className="overflow-hidden rounded-[8px] sm:rounded-[10px] border border-border bg-background">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-2.5 py-1.5 sm:px-3.5 sm:py-2">
            <p className="text-[11px] sm:text-xs text-muted">{activeSnippet.note}</p>
            <Button
              size="compact"
              variant="secondary"
              onClick={copySnippet}
              className="h-7 sm:h-8 shrink-0 px-2 sm:px-2.5 text-[11px] sm:text-xs"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Salin
                </>
              )}
            </Button>
          </div>
          <pre className="overflow-x-auto p-2.5 sm:p-4 font-mono text-[11px] sm:text-xs text-foreground leading-relaxed">
            {activeSnippet.code}
          </pre>
        </div>
      </div>
    </Card>
  );
}

