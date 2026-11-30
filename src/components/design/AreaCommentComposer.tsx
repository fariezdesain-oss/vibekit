"use client";

import { Send, X } from "lucide-react";
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import {
  CommentAttachmentPicker,
  validateIncomingAttachmentSelection,
} from "@/components/design/CommentAttachmentPicker";
import { CraftPresetPicker } from "@/components/design/CraftPresetPicker";
import {
  getAreaElementDisplayLabel,
  SelectedAreasStrip,
} from "@/components/design/SelectedAreasStrip";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  applyCraftRevisionPreset,
  submitAreaComment,
} from "@/design/comment-api";
import type {
  PendingAreaTargets,
  SelectedElementPayload,
} from "@/design/inspector-helpers";
import { cn } from "@/lib/utils";

interface AreaCommentComposerProps {
  projectId: string;
  pendingTargets: PendingAreaTargets;
  selectionLimitNotice?: boolean;
  draft?: string;
  onDraftChange?: (next: string) => void;
  onSelectActiveTargetIndex?: (index: number) => void;
  onRemoveTargetVkId?: (vkId: string) => void;
  onUpdateTargetElement?: (element: SelectedElementPayload) => void;
  onClearTarget: () => void;
  onOpeningFileDialog?: () => void;
  onSubmitted: () => void;
  titlePrefix?: string;
  className?: string;
}

export function AreaCommentComposer({
  projectId,
  pendingTargets,
  selectionLimitNotice = false,
  draft: controlledDraft,
  onDraftChange,
  onSelectActiveTargetIndex,
  onRemoveTargetVkId,
  onUpdateTargetElement,
  onClearTarget,
  onOpeningFileDialog,
  onSubmitted,
  titlePrefix,
  className,
}: AreaCommentComposerProps) {
  const [localDraft, setLocalDraft] = useState("");
  const draft = controlledDraft ?? localDraft;
  const setDraft = (updater: string | ((prev: string) => string)) => {
    const next = typeof updater === "function" ? updater(draft) : updater;
    if (onDraftChange) {
      onDraftChange(next);
    } else {
      setLocalDraft(next);
    }
  };

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [prevPageKey, setPrevPageKey] = useState(pendingTargets.pageKey);
  const latestPageKeyRef = useRef(pendingTargets.pageKey);
  const submitSeqRef = useRef(0);

  if (pendingTargets.pageKey !== prevPageKey) {
    setPrevPageKey(pendingTargets.pageKey);
    setAttachments([]);
    setError(null);
  }

  useEffect(() => {
    latestPageKeyRef.current = pendingTargets.pageKey;
  }, [pendingTargets.pageKey]);

  const elements = pendingTargets.elements;
  const safeIndex = Math.max(
    0,
    Math.min(pendingTargets.activeIndex, Math.max(0, elements.length - 1)),
  );
  const activeElement = elements[safeIndex];
  if (!activeElement) return null;

  async function submitComment() {
    if (saving || draft.trim().length < 2) return;
    const submitPageKey = pendingTargets.pageKey;
    const submitSeq = (submitSeqRef.current += 1);
    setSaving(true);
    setError(null);
    const res = await submitAreaComment({
      projectId,
      pageKey: submitPageKey,
      elements,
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
    setDraft("");
    onClearTarget();
    onSubmitted();
  }

  function appendFiles(incoming: File[]) {
    if (incoming.length === 0) return;
    const result = validateIncomingAttachmentSelection({
      existing: attachments,
      incoming,
    });
    setError(result.error);
    if (result.accepted.length > 0) {
      setAttachments((prev) => [...prev, ...result.accepted]);
    }
  }

  function handlePasteFiles(e: ClipboardEvent<HTMLTextAreaElement>) {
    const clipboardFiles = Array.from(e.clipboardData?.files ?? []);
    if (clipboardFiles.length === 0) return;
    e.preventDefault();
    appendFiles(clipboardFiles);
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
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
    appendFiles(dropped);
  }

  const areaTitle = getAreaElementDisplayLabel(activeElement);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "rounded-[9px] sm:rounded-[10px] border bg-accent/10 p-2.5 sm:p-3 space-y-2 sm:space-y-2.5",
        isDraggingFiles ? "border-accent ring-2 ring-accent/40" : "border-accent/50",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 text-[11px] sm:text-xs">
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-foreground truncate">
            {titlePrefix ? `${titlePrefix}: ` : ""}
            {elements.length > 1
              ? `${elements.length} Area Terpilih`
              : areaTitle}
          </p>
          <p className="font-mono text-[10px] sm:text-[11px] text-accent truncate">
            {pendingTargets.pageKey} · &lt;{activeElement.tag}&gt; (
            {activeElement.vk_id})
          </p>
        </div>
        <button
          type="button"
          onClick={onClearTarget}
          aria-label="Batal pilih area"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <SelectedAreasStrip
        pendingTargets={pendingTargets}
        selectionLimitNotice={selectionLimitNotice}
        onSelectActiveIndex={onSelectActiveTargetIndex}
        onRemoveVkId={onRemoveTargetVkId}
        onUpdateTargetElement={onUpdateTargetElement}
        variant="sidebar"
      />

      {activeElement.text && (
        <p className="truncate text-[11px] text-muted">
          &ldquo;{activeElement.text}&rdquo;
        </p>
      )}

      <CraftPresetPicker
        compact
        disabled={saving}
        onSelectPreset={(preset) =>
          setDraft((prev) => applyCraftRevisionPreset(prev, preset))
        }
      />

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      <Textarea
        rows={3}
        aria-label="Komentar revisi untuk area terpilih"
        placeholder="Tulis komentar revisi untuk bagian UI ini ke agent..."
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onPaste={handlePasteFiles}
        maxLength={500}
      />
      <CommentAttachmentPicker
        files={attachments}
        disabled={saving}
        compact
        onAddFiles={(incoming) => setAttachments((prev) => [...prev, ...incoming])}
        onRemoveFile={(idx) =>
          setAttachments((prev) => prev.filter((_, i) => i !== idx))
        }
        onValidationError={setError}
        onOpeningFileDialog={onOpeningFileDialog}
      />
      <Button
        size="sm"
        variant="primary"
        disabled={saving || draft.trim().length < 2}
        onClick={submitComment}
        className="w-full min-h-[44px] sm:min-h-8"
      >
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        {saving
          ? "Menyimpan..."
          : elements.length > 1
            ? `Tambahkan ${elements.length} area ke antrean`
            : "Tambahkan ke antrean"}
      </Button>
    </div>
  );
}
