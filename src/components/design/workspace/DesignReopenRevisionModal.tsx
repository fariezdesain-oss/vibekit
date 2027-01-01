"use client";

import { RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { resolveDesignPagePlatform } from "@/core/design-state";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import type { DesignPageViewItem } from "@/design/types";
import type { DesignPlatform } from "@/lib/schemas/design";

interface DesignReopenRevisionModalProps {
  open: boolean;
  pages: readonly DesignPageViewItem[];
  projectPlatform: DesignPlatform;
  busy: boolean;
  error?: string | null;
  returnFocusTo?: HTMLElement | null;
  onClose: () => void;
  onConfirm: (payload: {
    pageKeys: string[];
    note?: string;
  }) => Promise<boolean> | void;
}

const MAX_REOPEN_NOTE_LENGTH = 500;

export function DesignReopenRevisionModal({
  open,
  pages,
  projectPlatform,
  busy,
  error,
  returnFocusTo,
  onClose,
  onConfirm,
}: DesignReopenRevisionModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  const [prevOpen, setPrevOpen] = useState(open);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [note, setNote] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSelectedKeys(new Set());
      setNote("");
      setLocalError(null);
    }
  }

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  const revisablePages = useMemo(
    () =>
      pages
        .filter((p) => p.status !== "planned")
        .slice()
        .sort((a, b) => a.position - b.position),
    [pages],
  );

  const handleClose = useCallback(() => {
    if (busyRef.current) return;
    onCloseRef.current();
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    window.requestAnimationFrame(() => target?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    returnFocusRef.current =
      returnFocusTo ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    window.requestAnimationFrame(() => {
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;
      const focusables = getDialogFocusableElements(dialogEl);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        dialogEl.focus();
      }
    });
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape") {
        handleClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [handleClose, open, returnFocusTo]);

  if (!open) return null;

  const allSelected =
    revisablePages.length > 0 && selectedKeys.size === revisablePages.length;
  const trimmedNote = note.trim();
  const displayError = localError ?? error ?? null;

  function toggleKey(pageKey: string) {
    setLocalError(null);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(pageKey)) next.delete(pageKey);
      else next.add(pageKey);
      return next;
    });
  }

  function toggleSelectAll() {
    setLocalError(null);
    if (allSelected) {
      setSelectedKeys(new Set());
      return;
    }
    setSelectedKeys(new Set(revisablePages.map((p) => p.key)));
  }

  async function handleSubmit() {
    if (busy || selectedKeys.size === 0) return;
    if (trimmedNote.length === 1) {
      setLocalError("Catatan minimal 2 karakter atau kosongkan.");
      return;
    }
    setLocalError(null);
    const orderedKeys = revisablePages
      .filter((p) => selectedKeys.has(p.key))
      .map((p) => p.key);
    await onConfirm({
      pageKeys: orderedKeys,
      ...(trimmedNote.length >= 2 ? { note: trimmedNote } : {}),
    });
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reopen-revision-modal-title"
      aria-describedby="reopen-revision-modal-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 focus:outline-none"
    >
      <Card className="flex w-full max-w-xl max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] sm:max-h-[min(90dvh,760px)] flex-col overflow-hidden p-0 sm:p-0">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="min-w-0 space-y-1">
            <h2
              id="reopen-revision-modal-title"
              className="text-sm sm:text-base font-bold text-foreground"
            >
              Pilih Halaman untuk Revisi
            </h2>
            <p
              id="reopen-revision-modal-desc"
              className="text-xs text-muted"
            >
              Centang halaman yang ingin direvisi kembali. Halaman lain tetap
              berstatus disetujui.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            aria-label="Tutup modal revisi"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="compact"
              disabled={busy || revisablePages.length === 0}
              onClick={toggleSelectAll}
            >
              {allSelected ? "Hapus pilihan" : "Pilih semua"}
            </Button>
            <span className="font-mono text-xs text-muted">
              {selectedKeys.size}/{revisablePages.length} halaman dipilih
            </span>
          </div>

          <div className="space-y-2 pr-0.5">
            {revisablePages.length === 0 ? (
              <p className="rounded-[10px] border border-border bg-background px-3 py-4 text-center text-xs text-muted">
                Belum ada halaman yang dapat dipilih untuk revisi.
              </p>
            ) : (
              revisablePages.map((page) => {
                const checked = selectedKeys.has(page.key);
                const resolvedPlatform = resolveDesignPagePlatform(
                  page.platform,
                  projectPlatform,
                );
                const showPlatformBadge =
                  projectPlatform === "both" || Boolean(page.platform);

                return (
                  <label
                    key={page.key}
                    className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 transition-colors cursor-pointer ${
                      checked
                        ? "border-accent/50 bg-accent/10"
                        : "border-border bg-background hover:border-accent/30"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={busy}
                      onChange={() => toggleKey(page.key)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-[var(--vk-accent)] cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-foreground">
                          {page.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {showPlatformBadge && (
                            <Badge variant="neutral">
                              {resolvedPlatform === "mobile" ? "Mobile" : "Web"}
                            </Badge>
                          )}
                          <Badge variant="neutral">v{page.version}</Badge>
                        </div>
                      </div>
                      <p className="truncate font-mono text-[11px] text-muted">
                        {page.route}
                      </p>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="reopen-revision-note"
                className="text-xs font-medium text-muted"
              >
                Catatan revisi untuk agent (opsional)
              </label>
              <span className="font-mono text-[11px] text-muted">
                {trimmedNote.length}/{MAX_REOPEN_NOTE_LENGTH}
              </span>
            </div>
            <Textarea
              id="reopen-revision-note"
              value={note}
              disabled={busy}
              maxLength={MAX_REOPEN_NOTE_LENGTH}
              rows={3}
              onChange={(e) => {
                const nextValue = e.target.value;
                setNote(nextValue);
                if (localError && nextValue.trim().length !== 1) {
                  setLocalError(null);
                }
              }}
              placeholder="Contoh: Rapikan jarak kartu ringkasan dan perjelas tombol aksi utama..."
              className="min-h-[76px]"
            />
          </div>
        </div>

        <div className="shrink-0 border-t border-border bg-surface px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:pb-3 space-y-2.5">
          {displayError && (
            <p role="alert" className="text-xs text-danger">
              {displayError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={handleClose}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || selectedKeys.size === 0}
              onClick={() => void handleSubmit()}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {busy
                ? "Menandai revisi..."
                : selectedKeys.size === 0
                  ? "Pilih halaman dulu"
                  : `Revisi (${selectedKeys.size} Halaman)`}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
