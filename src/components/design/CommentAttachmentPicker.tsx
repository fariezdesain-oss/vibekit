"use client";

import { FileText, Image as ImageIcon, Paperclip, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import {
  MAX_COMMENT_ATTACHMENTS,
  MAX_COMMENT_ATTACHMENT_BYTES,
} from "@/core/design-comment-attachments";
import { formatReferenceBytes } from "@/core/design-references";
import { cn } from "@/lib/utils";

interface CommentAttachmentPickerProps {
  files: readonly File[];
  disabled?: boolean;
  onAddFiles: (incoming: File[]) => void;
  onRemoveFile: (index: number) => void;
  onValidationError?: (message: string | null) => void;
  onOpeningFileDialog?: () => void;
  compact?: boolean;
}

export function validateIncomingAttachmentSelection(params: {
  existing: readonly File[];
  incoming: readonly File[];
}): { accepted: File[]; error: string | null } {
  const accepted: File[] = [];
  let error: string | null = null;
  const remainingSlots = Math.max(
    0,
    MAX_COMMENT_ATTACHMENTS - params.existing.length,
  );

  for (const file of params.incoming) {
    if (file.size === 0) {
      error = `File "${file.name || "lampiran"}" kosong (0 byte).`;
      continue;
    }
    if (file.size > MAX_COMMENT_ATTACHMENT_BYTES) {
      error = `File "${file.name || "lampiran"}" (${formatReferenceBytes(file.size)}) melebihi batas 5 MB.`;
      continue;
    }
    if (accepted.length >= remainingSlots) {
      error = `Maksimal ${MAX_COMMENT_ATTACHMENTS} file lampiran per instruksi.`;
      break;
    }
    accepted.push(file);
  }

  return { accepted, error };
}

export function CommentAttachmentPicker({
  files,
  disabled = false,
  onAddFiles,
  onRemoveFile,
  onValidationError,
  onOpeningFileDialog,
  compact = false,
}: CommentAttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const previewUrls = useMemo(
    () =>
      files.map((file) =>
        file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      ),
    [files],
  );

  useEffect(() => {
    return () => {
      for (const url of previewUrls) {
        if (url) URL.revokeObjectURL(url);
      }
    };
  }, [previewUrls]);

  const atLimit = files.length >= MAX_COMMENT_ATTACHMENTS;

  return (
    <div className="space-y-1.5">
      <input
        ref={inputRef}
        type="file"
        multiple
        disabled={disabled || atLimit}
        className="sr-only"
        aria-label="Pilih file lampiran referensi untuk agent"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (picked.length === 0) return;
          const result = validateIncomingAttachmentSelection({
            existing: files,
            incoming: picked,
          });
          onValidationError?.(result.error);
          if (result.accepted.length > 0) {
            onAddFiles(result.accepted);
          }
        }}
      />

      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Lampiran terpilih">
          {files.map((file, idx) => {
            const previewUrl = previewUrls[idx];
            return (
              <div
                key={`${file.name}-${file.size}-${file.lastModified}-${idx}`}
                role="listitem"
                className="flex max-w-full items-center gap-1.5 rounded-[7px] border border-border bg-background px-1.5 py-1 text-[10.5px] text-foreground"
              >
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Local blob preview URL before upload
                  <img
                    src={previewUrl}
                    alt={file.name}
                    width={22}
                    height={22}
                    className="h-[22px] w-[22px] shrink-0 rounded object-cover border border-border"
                  />
                ) : file.type.startsWith("image/") ? (
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                )}
                <span className="max-w-[130px] truncate font-medium" title={file.name}>
                  {file.name}
                </span>
                <span className="shrink-0 font-mono text-[9.5px] text-muted">
                  {formatReferenceBytes(file.size)}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onValidationError?.(null);
                    onRemoveFile(idx);
                  }}
                  aria-label={`Hapus lampiran ${file.name}`}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted hover:bg-surface-elevated hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={disabled || atLimit}
          onClick={() => {
            onOpeningFileDialog?.();
            inputRef.current?.click();
          }}
          title="Unggah gambar, PDF, dokumen Word/Excel, kode, atau file lainnya sebagai referensi agent (Ctrl+V atau drag-and-drop juga didukung)"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[7px] border border-dashed border-border bg-background/80 px-2.5 text-[11px] font-medium text-foreground hover:border-accent/60 hover:bg-surface-elevated transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-45 disabled:cursor-not-allowed",
            compact ? "min-h-[30px] py-1" : "min-h-[34px] sm:min-h-[28px] py-1",
          )}
        >
          <Paperclip className="h-3 w-3 text-accent shrink-0" aria-hidden="true" />
          <span>
            {atLimit
              ? `Maks. ${MAX_COMMENT_ATTACHMENTS} file`
              : files.length > 0
                ? `Tambah file (${files.length}/${MAX_COMMENT_ATTACHMENTS})`
                : "Lampirkan file"}
          </span>
        </button>
        <span className="text-[10px] text-muted">
          Semua file · Maks. 5 MB · Paste / Drop
        </span>
      </div>
    </div>
  );
}
