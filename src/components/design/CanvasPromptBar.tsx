"use client";

import { Check, Copy, Send, Sparkles, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import {
  CommentAttachmentPicker,
  validateIncomingAttachmentSelection,
} from "@/components/design/CommentAttachmentPicker";
import { CraftPresetPicker } from "@/components/design/CraftPresetPicker";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import {
  getAreaElementDisplayLabel,
  SelectedAreasStrip,
} from "@/components/design/SelectedAreasStrip";
import { Button } from "@/components/ui/button";
import {
  buildStitchAgentPrompt,
  type RevisionPopoverPosition,
} from "@/design/canvas-flow";
import {
  applyCraftRevisionPreset,
  submitAreaComment,
  WHOLE_PAGE_COMMENT_VK_ID,
} from "@/design/comment-api";
import type {
  PendingAreaTargets,
  SelectedElementPayload,
} from "@/design/inspector-helpers";
import { cn } from "@/lib/utils";

interface CanvasPromptBarProps {
  projectId: string;
  projectStatus?: string;
  selectedPage: DesignPageViewItem | null;
  pendingTargets: PendingAreaTargets | null;
  selectionLimitNotice?: boolean;
  draft: string;
  anchorPosition?: RevisionPopoverPosition | null;
  popoverRef?: RefObject<HTMLDivElement | null>;
  onDraftChange: (next: string) => void;
  onSelectActiveTargetIndex?: (index: number) => void;
  onRemoveTargetVkId?: (vkId: string) => void;
  onUpdateTargetElement: (element: SelectedElementPayload) => void;
  onClearSelection: () => void;
  onOpeningFileDialog?: () => void;
  onSubmitted: () => void;
}

export function CanvasPromptBar({
  projectId,
  projectStatus,
  selectedPage,
  pendingTargets,
  selectionLimitNotice = false,
  draft,
  anchorPosition = null,
  popoverRef,
  onDraftChange,
  onSelectActiveTargetIndex,
  onRemoveTargetVkId,
  onUpdateTargetElement,
  onClearSelection,
  onOpeningFileDialog,
  onSubmitted,
}: CanvasPromptBarProps) {
  const [saving, setSaving] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const activePageKey = pendingTargets?.pageKey ?? selectedPage?.key ?? null;
  const latestPageKeyRef = useRef<string | null>(activePageKey);
  const submitSeqRef = useRef(0);
  const [prevActivePageKey, setPrevActivePageKey] = useState(activePageKey);
  if (activePageKey !== prevActivePageKey) {
    setPrevActivePageKey(activePageKey);
    setError(null);
    setAttachments([]);
  }
  useEffect(() => {
    latestPageKeyRef.current = activePageKey;
  }, [activePageKey]);
  const activePageTitle =
    selectedPage && selectedPage.key === activePageKey
      ? selectedPage.title
      : activePageKey ?? "";
  const isCommentBlocked =
    selectedPage?.status === "planned" ||
    projectStatus === "planning" ||
    projectStatus === "plan_ready";

  if (!activePageKey) return null;

  const selectedElements = pendingTargets?.elements ?? [];
  const safeActiveIdx = Math.max(
    0,
    Math.min(
      pendingTargets?.activeIndex ?? 0,
      Math.max(0, selectedElements.length - 1),
    ),
  );
  const activeElement = selectedElements[safeActiveIdx] ?? null;
  const areaLabels = selectedElements.map(getAreaElementDisplayLabel);
  const areaLabel = activeElement
    ? getAreaElementDisplayLabel(activeElement)
    : undefined;

  const isAnchoredSide =
    Boolean(anchorPosition) && anchorPosition?.placement !== "bottom";

  async function handleSubmit() {
    if (saving || isCommentBlocked || !activePageKey || draft.trim().length < 2) {
      return;
    }
    const submitPageKey = activePageKey;
    const submitSeq = (submitSeqRef.current += 1);
    setSaving(true);
    setError(null);
    const elementsToSend =
      selectedElements.length > 0
        ? selectedElements
        : [
            {
              vk_id: WHOLE_PAGE_COMMENT_VK_ID,
              tag: "screen",
              text: activePageTitle.slice(0, 80),
              rect: { x: 24, y: 24, width: 140, height: 56 },
            },
          ];

    const res = await submitAreaComment({
      projectId,
      pageKey: submitPageKey,
      elements: elementsToSend,
      text: draft,
      files: attachments,
    });
    if (submitSeq === submitSeqRef.current) {
      setSaving(false);
    }
    if (latestPageKeyRef.current !== submitPageKey) {
      return;
    }
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setAttachments([]);
    onDraftChange("");
    onClearSelection();
    onSubmitted();
  }

  function appendDroppedOrPastedFiles(incoming: File[]) {
    if (isCommentBlocked || incoming.length === 0) return;
    const result = validateIncomingAttachmentSelection({
      existing: attachments,
      incoming,
    });
    if (result.error) {
      setError(result.error);
    } else {
      setError(null);
    }
    if (result.accepted.length > 0) {
      setAttachments((prev) => [...prev, ...result.accepted]);
    }
  }

  function handlePasteFiles(e: ClipboardEvent<HTMLTextAreaElement>) {
    const clipboardFiles = Array.from(e.clipboardData?.files ?? []);
    if (clipboardFiles.length === 0) return;
    e.preventDefault();
    appendDroppedOrPastedFiles(clipboardFiles);
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    if (isCommentBlocked) return;
    if (e.dataTransfer?.types?.includes("Files")) {
      e.preventDefault();
      e.stopPropagation();
      if (!isDraggingFiles) setIsDraggingFiles(true);
    }
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingFiles(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    setIsDraggingFiles(false);
    const dropped = Array.from(e.dataTransfer?.files ?? []);
    if (dropped.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    appendDroppedOrPastedFiles(dropped);
  }

  async function handleCopyAgentPrompt() {
    if (!activePageKey) return;
    const text = buildStitchAgentPrompt({
      projectId,
      pageKey: activePageKey,
      pageTitle: activePageTitle,
      areaLabel,
      areaLabels,
      instruction:
        draft.trim() ||
        "Perbaiki tampilan dan hierarki visual agar lebih rapi.",
      attachmentNames: attachments.map((f) => f.name),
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
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={
        isAnchoredSide && anchorPosition
          ? { left: `${anchorPosition.left}px`, top: `${anchorPosition.top}px` }
          : undefined
      }
      className={cn(
        "pointer-events-auto absolute z-30 max-h-[82dvh] overflow-y-auto rounded-[12px] sm:rounded-[14px] border bg-surface/95 p-2.5 sm:p-3.5 shadow-2xl space-y-2 sm:space-y-2.5",
        isDraggingFiles ? "border-accent ring-2 ring-accent/40" : "border-accent/50",
        isAnchoredSide
          ? "w-[22.5rem] max-w-[calc(100%-1.5rem)]"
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

          {pendingTargets && selectedElements.length > 0 ? (
            <div className="space-y-1.5">
              {selectedElements.length === 1 && (
                <span className="inline-flex rounded-full border border-accent/40 bg-accent/15 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-medium text-foreground">
                  {areaLabel ?? "Area Terpilih"}
                </span>
              )}
              <SelectedAreasStrip
                pendingTargets={pendingTargets}
                selectionLimitNotice={selectionLimitNotice}
                onSelectActiveIndex={onSelectActiveTargetIndex}
                onRemoveVkId={onRemoveTargetVkId}
                onUpdateTargetElement={onUpdateTargetElement}
                variant="popover"
              />
            </div>
          ) : (
            <span className="inline-flex rounded-full border border-accent/40 bg-accent/15 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-medium text-foreground">
              Seluruh Layar
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClearSelection}
          aria-label="Tutup instruksi revisi"
          title={selectedElements.length > 1 ? "Hapus semua pilihan" : "Tutup"}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <CraftPresetPicker
        disabled={isCommentBlocked}
        onSelectPreset={(preset) =>
          onDraftChange(applyCraftRevisionPreset(draft, preset))
        }
      />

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
              : selectedElements.length > 1
                ? `Tulis instruksi revisi untuk ${selectedElements.length} area terpilih (Enter untuk kirim)...`
                : `Tulis instruksi revisi untuk ${areaLabel ?? "layar ini"} (Enter untuk kirim)...`
          }
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePasteFiles}
          maxLength={500}
          className="min-h-[56px] sm:min-h-[68px] w-full resize-none rounded-[8px] sm:rounded-[10px] border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
        />
        <CommentAttachmentPicker
          files={attachments}
          disabled={isCommentBlocked || saving}
          onAddFiles={(incoming) => setAttachments((prev) => [...prev, ...incoming])}
          onRemoveFile={(idx) =>
            setAttachments((prev) => prev.filter((_, i) => i !== idx))
          }
          onValidationError={setError}
          onOpeningFileDialog={onOpeningFileDialog}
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
            {saving
              ? "Menyimpan..."
              : selectedElements.length > 1
                ? `Tambahkan ${selectedElements.length} area ke antrean`
                : "Tambahkan ke antrean"}
          </Button>
        </div>
      </div>
    </div>
  );
}
