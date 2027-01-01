"use client";

import {
  Check,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  PanelRightClose,
  Paperclip,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { DesignCommentAttachmentMeta } from "@/core/design-comment-attachments";
import { formatReferenceBytes } from "@/core/design-references";
import { AreaCommentComposer } from "@/components/design/AreaCommentComposer";
import type { SelectedElementPayload } from "@/components/design/PageFrame";
import type { PendingAreaTargets } from "@/design/inspector-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
} from "@/lib/http-client";
import { cn } from "@/lib/utils";

export interface DesignCommentViewItem {
  id: string;
  pageKey: string;
  pageTitle: string;
  vkId: string;
  tag: string;
  textSnippet: string;
  rect: { x: number; y: number; width: number; height: number };
  fromVersion: number;
  text: string;
  status: "open" | "resolved";
  resolutionNote: string | null;
  attachments?: DesignCommentAttachmentMeta[];
}

interface CommentSidebarProps {
  projectId: string;
  comments: DesignCommentViewItem[];
  pendingTargets: PendingAreaTargets | null;
  selectionLimitNotice?: boolean;
  hideComposer?: boolean;
  draft?: string;
  onDraftChange?: (next: string) => void;
  activeCommentId?: string | null;
  filter?: "open" | "resolved";
  onFilterChange?: (filter: "open" | "resolved") => void;
  onSelectComment?: (commentId: string) => void;
  onSelectActiveTargetIndex?: (index: number) => void;
  onRemoveTargetVkId?: (vkId: string) => void;
  onUpdateTargetElement?: (element: SelectedElementPayload) => void;
  onClearTarget: () => void;
  onMinimize?: () => void;
  onOpeningFileDialog?: () => void;
  isFullscreen?: boolean;
  onChanged: () => void;
}

export function CommentSidebar({
  projectId,
  comments,
  pendingTargets,
  selectionLimitNotice = false,
  hideComposer = false,
  draft,
  onDraftChange,
  activeCommentId = null,
  filter: controlledFilter,
  onFilterChange,
  onSelectComment,
  onSelectActiveTargetIndex,
  onRemoveTargetVkId,
  onUpdateTargetElement,
  onClearTarget,
  onMinimize,
  onOpeningFileDialog,
  isFullscreen = false,
  onChanged,
}: CommentSidebarProps) {
  const [localFilter, setLocalFilter] = useState<"open" | "resolved">("open");
  const filter = controlledFilter ?? localFilter;
  const setFilter = (next: "open" | "resolved") => {
    setLocalFilter(next);
    onFilterChange?.(next);
  };
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = comments.filter((c) => c.status === filter);

  async function toggleStatus(c: DesignCommentViewItem) {
    if (busyId) return;
    setBusyId(c.id);
    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}/comments/${c.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: c.status === "open" ? "resolved" : "open",
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (res.status === 401) {
        setError("Sesi login Anda telah berakhir. Silakan masuk kembali.");
        return;
      }
      if (!res.ok) {
        setError(
          await readApiErrorMessage(res, "Gagal memperbarui status komentar."),
        );
        return;
      }
      onChanged();
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeComment(cid: string) {
    if (busyId) return;
    setBusyId(cid);
    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}/comments/${cid}`,
        {
          method: "DELETE",
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (res.status === 401) {
        setError("Sesi login Anda telah berakhir. Silakan masuk kembali.");
        return;
      }
      if (!res.ok) {
        setError(await readApiErrorMessage(res, "Gagal menghapus komentar."));
        return;
      }
      onChanged();
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <aside
      className={cn(
        "flex w-full flex-col gap-2.5 sm:gap-3 rounded-[10px] sm:rounded-[12px] border border-border bg-surface p-3 sm:p-4 lg:w-80 lg:shrink-0 overflow-y-auto overscroll-contain",
        isFullscreen ? "max-h-[42dvh] lg:max-h-full" : "max-h-[55dvh] lg:max-h-[75dvh]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-foreground">
          <MessageSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
          Komentar ({comments.filter((c) => c.status === "open").length})
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={filter === "open"}
            onClick={() => setFilter("open")}
            className={`inline-flex min-h-[44px] sm:min-h-0 sm:h-auto items-center justify-center rounded px-2.5 py-0.5 text-[11px] sm:text-xs cursor-pointer ${
              filter === "open"
                ? "bg-accent/15 text-foreground font-medium"
                : "text-muted hover:text-foreground"
            }`}
          >
            Terbuka
          </button>
          <button
            type="button"
            aria-pressed={filter === "resolved"}
            onClick={() => setFilter("resolved")}
            className={`inline-flex min-h-[44px] sm:min-h-0 sm:h-auto items-center justify-center rounded px-2.5 py-0.5 text-[11px] sm:text-xs cursor-pointer ${
              filter === "resolved"
                ? "bg-accent/15 text-foreground font-medium"
                : "text-muted hover:text-foreground"
            }`}
          >
            Selesai
          </button>
          {onMinimize && (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              onClick={onMinimize}
              className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 sm:w-7 text-muted hover:text-foreground"
              aria-label="Sembunyikan panel komentar"
              title="Sembunyikan panel komentar agar canvas lebih lega"
            >
              <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      {pendingTargets && pendingTargets.elements.length > 0 && !hideComposer && (
        <AreaCommentComposer
          projectId={projectId}
          pendingTargets={pendingTargets}
          selectionLimitNotice={selectionLimitNotice}
          draft={draft}
          onDraftChange={onDraftChange}
          onSelectActiveTargetIndex={onSelectActiveTargetIndex}
          onRemoveTargetVkId={onRemoveTargetVkId}
          onUpdateTargetElement={onUpdateTargetElement}
          onClearTarget={onClearTarget}
          onOpeningFileDialog={onOpeningFileDialog}
          onSubmitted={onChanged}
        />
      )}

      {visible.length === 0 ? (
        <p className="py-4 sm:py-6 text-center text-[11px] sm:text-xs text-muted">
          Belum ada komentar {filter === "open" ? "terbuka" : "selesai"}.
          Pilih alat <strong>Area &amp; Komen (C)</strong> di toolbar kanvas lalu
          klik bagian UI pada layar.
        </p>
      ) : (
        <div className="space-y-1.5 sm:space-y-2">
          {visible.map((c) => {
            const isSelected = activeCommentId === c.id;
            return (
              <div
                key={c.id}
                className={`rounded-[9px] sm:rounded-[10px] border p-2.5 sm:p-3 space-y-1 sm:space-y-1.5 text-[11px] sm:text-xs transition-colors ${
                  isSelected
                    ? "border-accent bg-accent/10"
                    : "border-border bg-background"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectComment?.(c.id)}
                    className="inline-flex h-6 items-center font-mono text-[10px] text-foreground underline decoration-accent/60 hover:text-accent text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
                  >
                    {c.pageKey} · {c.vkId}
                  </button>
                  <div className="flex items-center gap-1">
                    {isSelected && (
                      <Badge
                        variant="accent"
                        className="border-accent/60 bg-surface text-foreground"
                      >
                        Dipilih
                      </Badge>
                    )}
                    <Badge variant="neutral">dari v{c.fromVersion}</Badge>
                  </div>
                </div>
                {c.textSnippet && (
                  <p className="truncate text-[10.5px] sm:text-[11px] text-muted">
                    &ldquo;{c.textSnippet}&rdquo;
                  </p>
                )}
                <p className="text-foreground leading-relaxed">{c.text}</p>
                {c.attachments && c.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {c.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={`/api/designkit/projects/${projectId}/comments/attachments/${att.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Buka/unduh ${att.filename} (${formatReferenceBytes(att.sizeBytes)})`}
                        className="inline-flex max-w-full items-center gap-1 rounded-[6px] border border-border bg-surface px-1.5 py-0.5 text-[10px] text-foreground hover:border-accent/60 hover:bg-surface-elevated transition-colors"
                      >
                        {att.kind === "image" ? (
                          <ImageIcon className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                        ) : att.kind === "text" || att.kind === "document" ? (
                          <FileText className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                        ) : (
                          <Paperclip className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                        )}
                        <span className="max-w-[130px] truncate font-medium">
                          {att.filename}
                        </span>
                        <span className="shrink-0 font-mono text-[9px] text-muted">
                          {formatReferenceBytes(att.sizeBytes)}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
                {c.resolutionNote && (
                  <p className="rounded bg-surface p-1.5 text-[10.5px] sm:text-[11px] text-success">
                    Catatan agent: {c.resolutionNote}
                  </p>
                )}
                <div className="flex items-center justify-end gap-1 pt-0.5 sm:pt-1">
                  <Button
                    size="compact"
                    variant="ghost"
                    disabled={busyId !== null}
                    className="h-7 text-[11px]"
                    onClick={() => toggleStatus(c)}
                  >
                    {c.status === "open" ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />{" "}
                        {busyId === c.id ? "Menyimpan..." : "Selesaikan"}
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />{" "}
                        {busyId === c.id ? "Menyimpan..." : "Buka lagi"}
                      </>
                    )}
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    disabled={busyId !== null}
                    onClick={() => removeComment(c.id)}
                    className="h-7 w-7 text-danger"
                    aria-label="Hapus komentar"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
