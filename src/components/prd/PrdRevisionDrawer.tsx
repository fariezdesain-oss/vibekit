"use client";

import { History, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import { formatDateTimeId } from "@/lib/format-date";

export interface PrdRevisionItem {
  id: string;
  section: string;
  content: string;
  version: number;
  createdBy: "agent" | "user";
  createdAt: string;
}

interface PrdRevisionDrawerProps {
  sectionLabel: string;
  revisions: PrdRevisionItem[];
  onRestore: (content: string) => void;
  onDeleteRevision?: (revisionId: string) => Promise<string | null>;
  onClearAll?: () => Promise<string | null>;
  onClose: () => void;
}

export function PrdRevisionDrawer({
  sectionLabel,
  revisions,
  onRestore,
  onDeleteRevision,
  onClearAll,
  onClose,
}: PrdRevisionDrawerProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const rafId = window.requestAnimationFrame(() => {
      const el = dialogRef.current;
      if (!el) return;
      const focusables = getDialogFocusableElements(el);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        el.focus();
      }
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape" && !clearingAll && deletingId === null) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus();
    };
  }, [clearingAll, deletingId, onClose]);

  async function handleDeleteOne(revisionId: string) {
    if (!onDeleteRevision) return;
    setError(null);
    setDeletingId(revisionId);
    try {
      const err = await onDeleteRevision(revisionId);
      if (err) setError(err);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleClearAll() {
    if (!onClearAll || revisions.length === 0) return;
    const confirmed = window.confirm(
      `Hapus permanen seluruh ${revisions.length} riwayat revisi untuk ${sectionLabel} dari database?`,
    );
    if (!confirmed) return;

    setError(null);
    setClearingAll(true);
    try {
      const err = await onClearAll();
      if (err) setError(err);
    } finally {
      setClearingAll(false);
    }
  }

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !clearingAll && deletingId === null) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
    >
      <aside
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Riwayat revisi PRD"
        className="h-full w-full max-w-md border-l border-border bg-surface shadow-2xl flex flex-col"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <History className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Riwayat Revisi</h2>
              <p className="text-xs text-muted truncate">{sectionLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {onClearAll && revisions.length > 0 && (
              <Button
                variant="danger"
                size="xs"
                className="min-h-[44px] sm:min-h-7"
                disabled={clearingAll || deletingId !== null}
                onClick={() => void handleClearAll()}
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                {clearingAll ? "Menghapus..." : "Bersihkan Semua"}
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={clearingAll || deletingId !== null}
              aria-label="Tutup riwayat"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated disabled:opacity-50 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="shrink-0 border-b border-danger/40 bg-danger/10 px-5 py-2.5 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4">

        {revisions.length === 0 ? (
          <p className="text-sm text-muted text-center py-8">
            Belum ada revisi sebelumnya untuk bagian ini.
          </p>
        ) : (
          revisions.map((rev) => (
            <div
              key={rev.id}
              className="rounded-[12px] border border-border bg-background p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold">
                    v{rev.version}
                  </span>
                  <Badge variant={rev.createdBy === "user" ? "accent" : "neutral"}>
                    {rev.createdBy === "user" ? "User" : "Agent"}
                  </Badge>
                </div>
                <span className="text-[11px] text-muted">
                  {formatDateTimeId(rev.createdAt)}
                </span>
              </div>

              <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-[8px] bg-surface p-2.5 font-mono text-xs text-muted">
                {rev.content}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px] sm:min-h-8"
                  onClick={() => onRestore(rev.content)}
                >
                  Gunakan ke Editor
                </Button>
                {onDeleteRevision && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-[44px] sm:min-h-8 text-danger hover:text-danger"
                    disabled={clearingAll || deletingId === rev.id}
                    onClick={() => void handleDeleteOne(rev.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {deletingId === rev.id ? "Menghapus..." : "Hapus"}
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
        </div>
      </aside>
    </div>
  );
}

