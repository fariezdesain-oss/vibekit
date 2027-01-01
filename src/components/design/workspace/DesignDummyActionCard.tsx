"use client";

import {
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  MousePointerClick,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buildStitchAgentPrompt, type CanvasTool } from "@/design/canvas-flow";
import {
  buildDummyActionPreviewEntries,
  resolveDummyTargetPage,
  type DummyActionPayload,
} from "@/design/inspector-helpers";
import type { DesignPageViewItem } from "@/design/types";

interface DesignDummyActionCardProps {
  projectId: string;
  activeTool: CanvasTool;
  localPages: readonly DesignPageViewItem[];
  activeDummyAction: {
    pageKey: string;
    action: DummyActionPayload;
  };
  onClose: () => void;
  onCommentAction: (pageKey: string, action: DummyActionPayload) => void;
  onJumpToPage: (targetKey: string) => void;
}

export function DesignDummyActionCard({
  projectId,
  activeTool,
  localPages,
  activeDummyAction,
  onClose,
  onCommentAction,
  onJumpToPage,
}: DesignDummyActionCardProps) {
  const [copiedMissingPrompt, setCopiedMissingPrompt] = useState(false);
  const copiedMissingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedMissingTimerRef.current !== null) {
        window.clearTimeout(copiedMissingTimerRef.current);
      }
    };
  }, []);

  const resolved = resolveDummyTargetPage(
    activeDummyAction.action,
    localPages,
    activeDummyAction.pageKey,
  );
  const dummyEntries = buildDummyActionPreviewEntries(activeDummyAction.action);
  const sourcePage = localPages.find(
    (p) => p.key === activeDummyAction.pageKey,
  );

  return (
    <div
      role="region"
      data-canvas-overlay="true"
      aria-label="Simulasi interaksi tombol UI"
      className="absolute bottom-3 left-1/2 z-20 max-h-[calc(100%-7.5rem)] w-[min(34rem,calc(100%-1.5rem))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-[14px] border border-accent/50 bg-surface/95 p-3.5 text-xs shadow-xl space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <MousePointerClick
              className="h-3.5 w-3.5 text-accent shrink-0"
              aria-hidden="true"
            />
            Simulasi Tombol UI (Data Dummy)
          </p>
          <p className="text-[11px] text-muted truncate">
            Dari halaman: {sourcePage?.title ?? activeDummyAction.pageKey}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup simulasi aksi"
          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-7 sm:min-w-7 shrink-0 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-[8px] border border-border bg-background p-2.5 space-y-1">
        <p className="font-medium text-foreground">
          Tombol: &ldquo;{activeDummyAction.action.label}&rdquo;
        </p>
        <p className="text-[11px] text-accent">{resolved.routeSummary}</p>
        {!resolved.targetPage &&
          !activeDummyAction.action.target?.startsWith("#") &&
          activeTool === "prototype" && (
            <p className="text-[11px] text-warning">
              Tombol ini belum mengarah ke layar atau modal tujuan yang terdaftar.
            </p>
          )}
      </div>

      <div className="rounded-[8px] border border-border bg-background p-2.5 space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
          Data Dummy yang Disimulasikan
        </p>
        <dl className="space-y-0.5 text-[11px]">
          {dummyEntries.map((entry, idx) => (
            <div
              key={`${entry.label}-${idx}`}
              className="flex items-center justify-between gap-2"
            >
              <dt className="text-muted truncate">{entry.label}:</dt>
              <dd className="font-mono text-foreground truncate">
                {entry.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          size="xs"
          variant="secondary"
          className="min-h-[44px] sm:min-h-7"
          onClick={() =>
            onCommentAction(activeDummyAction.pageKey, activeDummyAction.action)
          }
        >
          <MessageSquare className="h-3 w-3" aria-hidden="true" />
          Komentari Tombol Ini
        </Button>

        {!resolved.targetPage && (
          <Button
            size="xs"
            variant="secondary"
            className="min-h-[44px] sm:min-h-7"
            onClick={() => {
              const promptText = buildStitchAgentPrompt({
                projectId,
                pageKey: activeDummyAction.pageKey,
                pageTitle: sourcePage?.title ?? activeDummyAction.pageKey,
                instruction: `Buat halaman tujuan untuk tombol "${activeDummyAction.action.label}"`,
                targetRouteToCreate:
                  activeDummyAction.action.target ??
                  `tujuan dari "${activeDummyAction.action.label}"`,
              });
              void navigator.clipboard
                ?.writeText(promptText)
                .then(() => {
                  setCopiedMissingPrompt(true);
                  if (copiedMissingTimerRef.current !== null) {
                    window.clearTimeout(copiedMissingTimerRef.current);
                  }
                  copiedMissingTimerRef.current = window.setTimeout(
                    () => setCopiedMissingPrompt(false),
                    1800,
                  );
                })
                .catch(() => {});
            }}
          >
            {copiedMissingPrompt ? (
              <>
                <Check className="h-3 w-3 text-success" aria-hidden="true" />
                Prompt disalin
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                Salin prompt buat halaman ini
              </>
            )}
          </Button>
        )}

        {resolved.targetPage && (
          <Button
            size="xs"
            variant="primary"
            className="min-h-[44px] sm:min-h-7"
            onClick={() => onJumpToPage(resolved.targetPage!.key)}
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            Lompat ke Layar Tujuan
          </Button>
        )}
      </div>
    </div>
  );
}
