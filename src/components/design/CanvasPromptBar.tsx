"use client";

import { Check, Copy, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import { Button } from "@/components/ui/button";
import {
  buildStitchAgentPrompt,
  type RevisionPopoverPosition,
} from "@/design/canvas-flow";
import {
  appendQuickRevisionChip,
  QUICK_REVISION_CHIPS,
  submitAreaComment,
  WHOLE_PAGE_COMMENT_VK_ID,
} from "@/design/comment-api";
import {
  describeSemanticAreaLabel,
  type SelectedElementPayload,
} from "@/design/inspector-helpers";
import { cn } from "@/lib/utils";

interface CanvasPromptBarProps {
  projectId: string;
  projectStatus?: string;
  selectedPage: DesignPageViewItem | null;
  pendingTarget: { pageKey: string; element: SelectedElementPayload } | null;
  draft: string;
  anchorPosition?: RevisionPopoverPosition | null;
  popoverRef?: RefObject<HTMLDivElement | null>;
  onDraftChange: (next: string) => void;
  onUpdateTargetElement: (element: SelectedElementPayload) => void;
  onClearSelection: () => void;
  onSubmitted: () => void;
}

export function CanvasPromptBar({
  projectId,
  projectStatus,
  selectedPage,
  pendingTarget,
  draft,
  anchorPosition = null,
  popoverRef,
  onDraftChange,
  onUpdateTargetElement,
  onClearSelection,
  onSubmitted,
}: CanvasPromptBarProps) {
  const [saving, setSaving] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const activePageKey = pendingTarget?.pageKey ?? selectedPage?.key ?? null;
  const [prevActivePageKey, setPrevActivePageKey] = useState(activePageKey);
  if (activePageKey !== prevActivePageKey) {
    setPrevActivePageKey(activePageKey);
    setError(null);
  }
  const activePageTitle =
    selectedPage && selectedPage.key === activePageKey
      ? selectedPage.title
      : activePageKey ?? "";
  const isCommentBlocked =
    selectedPage?.status === "planned" ||
    projectStatus === "planning" ||
    projectStatus === "plan_ready";

  if (!activePageKey) return null;

  const areaLabel = pendingTarget
    ? pendingTarget.element.area_label ??
      describeSemanticAreaLabel(pendingTarget.element.tag)
    : undefined;

  const ancestors = pendingTarget?.element.ancestors ?? [];

  const isAnchoredSide =
    Boolean(anchorPosition) && anchorPosition?.placement !== "bottom";

  async function handleSubmit() {
    if (saving || isCommentBlocked || !activePageKey || draft.trim().length < 2) {
      return;
    }
    setSaving(true);
    setError(null);
    const element = pendingTarget
      ? pendingTarget.element
      : {
          vk_id: WHOLE_PAGE_COMMENT_VK_ID,
          tag: "screen",
          text: activePageTitle.slice(0, 80),
          rect: { x: 24, y: 24, width: 140, height: 56 },
        };

    const res = await submitAreaComment({
      projectId,
      pageKey: activePageKey,
      element,
      text: draft,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onDraftChange("");
    onClearSelection();
    onSubmitted();
  }

  async function handleCopyAgentPrompt() {
    if (!activePageKey) return;
    const text = buildStitchAgentPrompt({
      projectId,
      pageKey: activePageKey,
      pageTitle: activePageTitle,
      areaLabel,
      instruction:
        draft.trim() ||
        "Perbaiki tampilan dan hierarki visual agar lebih rapi.",
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(
        () => setCopiedPrompt(false),
        1800,
      );
    } catch {
      setError("Clipboard diblokir browser. Kirim sebagai komentar saja.");
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  return (
    <div
      ref={popoverRef}
      role="region"
      data-canvas-overlay="true"
      aria-label="Popover Instruksi Revisi UI"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={
        isAnchoredSide && anchorPosition
          ? { left: `${anchorPosition.left}px`, top: `${anchorPosition.top}px` }
          : undefined
      }
      className={cn(
        "pointer-events-auto absolute z-30 rounded-[12px] sm:rounded-[14px] border border-accent/50 bg-surface/95 p-2.5 sm:p-3.5 shadow-2xl space-y-2 sm:space-y-2.5",
        isAnchoredSide
          ? "w-[22rem] max-w-[calc(100%-1.5rem)]"
          : "bottom-2 sm:bottom-3 left-1/2 w-[min(28rem,calc(100%-1rem))] sm:w-[min(28rem,calc(100%-1.5rem))] -translate-x-1/2",
      )}
    >
      {isAnchoredSide && anchorPosition?.placement === "right" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-[6px] top-6 h-2.5 w-2.5 rotate-45 border-b border-l border-accent/50 bg-surface/95"
        />
      )}
      {isAnchoredSide && anchorPosition?.placement === "left" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[6px] top-6 h-2.5 w-2.5 rotate-45 border-r border-t border-accent/50 bg-surface/95"
        />
      )}

      <div className="flex items-start justify-between gap-2 text-[11px] sm:text-xs">
        <div className="min-w-0 space-y-1 sm:space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-accent"
              aria-hidden="true"
            />
            <span className="font-semibold text-foreground truncate">
              {activePageTitle}
            </span>
          </div>

          {ancestors.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              {ancestors.slice(0, 4).map((anc) => {
                const active = anc.vk_id === pendingTarget?.element.vk_id;
                return (
                  <button
                    key={anc.vk_id}
                    type="button"
                    onClick={() => {
                      if (!pendingTarget) return;
                      onUpdateTargetElement({
                        ...pendingTarget.element,
                        vk_id: anc.vk_id,
                        tag: anc.tag,
                        area_label: anc.area_label,
                        text: anc.text,
                        rect: anc.rect,
                      });
                    }}
                    className={cn(
                      "min-h-[26px] sm:min-h-0 rounded-full border px-2 py-0.5 text-[10px] transition-colors cursor-pointer",
                      active
                        ? "border-accent bg-accent text-accent-foreground font-semibold"
                        : "border-border bg-background text-muted hover:text-foreground",
                    )}
                  >
                    {anc.area_label}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="inline-flex rounded-full border border-accent/40 bg-accent/15 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-medium text-foreground">
              {areaLabel ?? "Seluruh Layar"}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClearSelection}
          aria-label="Tutup instruksi revisi"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {QUICK_REVISION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isCommentBlocked}
            onClick={() =>
              onDraftChange(appendQuickRevisionChip(draft, chip))
            }
            className="rounded border border-border bg-background px-1.5 sm:px-2 py-0.5 text-[10px] text-muted hover:text-foreground hover:border-accent/50 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            + {chip}
          </button>
        ))}
      </div>

      {isCommentBlocked && (
        <p role="status" className="text-[11px] sm:text-xs text-muted">
          {selectedPage?.status === "planned"
            ? "Halaman ini belum dibuat HTML-nya oleh agent (masih planned), sehingga komentar revisi belum tersedia."
            : "Setujui rencana halaman terlebih dahulu sebelum menambahkan komentar revisi."}
        </p>
      )}

      {error && (
        <p role="alert" className="text-[11px] sm:text-xs text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-1.5 sm:gap-2">
        <textarea
          rows={2}
          disabled={isCommentBlocked}
          aria-label="Instruksi revisi desain untuk agent"
          placeholder={
            isCommentBlocked
              ? "Komentar aktif setelah rencana disetujui dan halaman selesai didraf..."
              : `Tulis instruksi revisi untuk ${areaLabel ?? "layar ini"} (Enter untuk kirim)...`
          }
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={500}
          className="min-h-[56px] sm:min-h-[68px] w-full resize-none rounded-[8px] sm:rounded-[10px] border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
        />
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button
            size="compact"
            variant="secondary"
            onClick={() => void handleCopyAgentPrompt()}
            title="Salin perintah prompt siap tempel untuk AI agent di chat IDE"
          >
            {copiedPrompt ? (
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
                Salin prompt
              </>
            )}
          </Button>
          <Button
            size="compact"
            variant="primary"
            disabled={isCommentBlocked || saving || draft.trim().length < 2}
            onClick={() => void handleSubmit()}
            title="Simpan catatan ke antrean revisi untuk dikerjakan agent via MCP"
          >
            <Send className="h-3 w-3" aria-hidden="true" />
            {saving ? "Menyimpan..." : "Tambahkan ke antrean"}
          </Button>
        </div>
      </div>
    </div>
  );
}
