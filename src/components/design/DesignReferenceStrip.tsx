"use client";

import {
  FileCode2,
  FileText,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  formatReferenceBytes,
  MAX_DESIGN_REFERENCES,
  type DesignReferenceMeta,
} from "@/core/design-references";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";

interface DesignReferenceStripProps {
  projectId: string;
  references: DesignReferenceMeta[];
  uploadingCount: number;
  deletingId?: string | null;
  deletingIds?: ReadonlySet<string>;
  onDelete: (refId: string) => void;
}

function getFileExtensionLabel(filename: string, mimeType: string): string {
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx > 0 && dotIdx < filename.length - 1) {
    return filename.slice(dotIdx + 1, dotIdx + 6).toUpperCase();
  }
  if (mimeType === "application/pdf") return "PDF";
  return "FILE";
}

export function DesignReferenceStrip({
  projectId,
  references,
  uploadingCount,
  deletingId = null,
  deletingIds,
  onDelete,
}: DesignReferenceStripProps) {
  const [previewRefId, setPreviewRefId] = useState<string | null>(null);
  const previewDialogRef = useRef<HTMLDivElement | null>(null);
  const previewReturnFocusRef = useRef<HTMLElement | null>(null);

  const previewRef = previewRefId
    ? (references.find((r) => r.id === previewRefId) ?? null)
    : null;

  useEffect(() => {
    if (!previewRef) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => {
      const dialogEl = previewDialogRef.current;
      if (!dialogEl) return;
      const focusables = getDialogFocusableElements(dialogEl);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        dialogEl.focus();
      }
    });
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(previewDialogRef.current, e);
        return;
      }
      if (e.key === "Escape") {
        setPreviewRefId(null);
        const returnTo = previewReturnFocusRef.current;
        previewReturnFocusRef.current = null;
        window.requestAnimationFrame(() => returnTo?.focus());
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewRef]);

  if (references.length === 0 && uploadingCount === 0) {
    return null;
  }

  return (
    <>
      <div className="mt-2.5 border-t border-border/60 pt-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
          <span>
            Referensi terlampir ({references.length}/{MAX_DESIGN_REFERENCES})
          </span>
          {uploadingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <Loader2
                className="h-3.5 w-3.5 motion-safe:animate-spin text-accent"
                aria-hidden="true"
              />
              Mengunggah {uploadingCount} file...
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {references.map((ref) => {
            const isDeleting = Boolean(
              deletingIds?.has(ref.id) || deletingId === ref.id,
            );
            const fileUrl = `/api/designkit/projects/${projectId}/references/${ref.id}`;
            const extLabel = getFileExtensionLabel(ref.filename, ref.mimeType);

            return (
              <div
                key={ref.id}
                className="group relative flex items-center gap-2 rounded-[10px] border border-border bg-surface-elevated p-1.5 pr-2 max-w-full"
              >
                {ref.kind === "image" ? (
                  <button
                    type="button"
                    onClick={() => {
                      previewReturnFocusRef.current =
                        document.activeElement as HTMLElement | null;
                      setPreviewRefId(ref.id);
                    }}
                    aria-label={`Lihat pratinjau gambar ${ref.filename}`}
                    className="shrink-0 overflow-hidden rounded-[7px] border border-border/80 bg-background focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fileUrl}
                      alt={ref.filename}
                      width={48}
                      height={48}
                      className="h-12 w-12 object-cover block"
                    />
                  </button>
                ) : (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[7px] border border-border/80 bg-background text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                    aria-label={`Unduh referensi ${ref.filename}`}
                  >
                    {ref.mimeType === "application/pdf" ? (
                      <FileText className="h-4 w-4 text-accent" aria-hidden="true" />
                    ) : (
                      <FileCode2 className="h-4 w-4 text-accent" aria-hidden="true" />
                    )}
                    <span className="mt-0.5 font-mono text-[9px] font-semibold">
                      {extLabel}
                    </span>
                  </a>
                )}

                <div className="min-w-0 max-w-[140px] sm:max-w-[180px]">
                  <p className="truncate text-xs font-medium text-foreground">
                    {ref.filename}
                  </p>
                  <p className="text-[10.5px] text-muted">
                    {extLabel} · {formatReferenceBytes(ref.sizeBytes)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onDelete(ref.id)}
                  disabled={isDeleting}
                  aria-label={`Hapus referensi ${ref.filename}`}
                  className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] items-center justify-center rounded-[8px] text-muted hover:bg-danger/15 hover:text-danger focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
                >
                  {isDeleting ? (
                    <Loader2
                      className="h-3.5 w-3.5 motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {previewRef && (
        <div
          ref={previewDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${previewRef.filename}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewRefId(null);
              const returnTo = previewReturnFocusRef.current;
              previewReturnFocusRef.current = null;
              window.requestAnimationFrame(() => returnTo?.focus());
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 focus:outline-none"
        >
          <div className="relative w-full max-w-3xl rounded-[12px] border border-border bg-surface p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {previewRef.filename}
                </p>
                <p className="text-xs text-muted">
                  {previewRef.mimeType} ·{" "}
                  {formatReferenceBytes(previewRef.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewRefId(null);
                  const returnTo = previewReturnFocusRef.current;
                  previewReturnFocusRef.current = null;
                  window.requestAnimationFrame(() => returnTo?.focus());
                }}
                aria-label="Tutup pratinjau gambar"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-[8px] text-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex max-h-[72dvh] items-center justify-center overflow-auto overscroll-contain rounded-[10px] border border-border bg-background p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/designkit/projects/${projectId}/references/${previewRef.id}`}
                alt={previewRef.filename}
                width={1200}
                height={800}
                className="max-h-[68dvh] w-auto max-w-full rounded-[6px] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
