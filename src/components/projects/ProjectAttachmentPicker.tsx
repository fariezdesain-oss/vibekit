"use client";

import {
  AlertCircle,
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  X,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ACCEPT_PROJECT_ATTACHMENT_ATTR,
  computeRemainingAttachmentSlots,
  formatAttachmentBytes,
  formatAttachmentExtensionLabel,
  MAX_PROJECT_ATTACHMENTS,
  type ProjectAttachmentKind,
  type ProjectAttachmentMeta,
  validateClientSelectedAttachmentFile,
} from "@/core/project-attachment-meta";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import { cn } from "@/lib/utils";

export const PROJECT_ATTACHMENT_TOOLTIP =
  "Format didukung: PNG, JPEG, WebP, PDF teks, DOCX, XLSX, MD, TXT, CSV, JSON, YAML, SQL, HTML, CSS, SVG (maks 5 file, 2 MB/file). Bisa drag & drop atau paste gambar.";

export interface AttachmentDisplayItem {
  id: string;
  filename: string;
  kind: ProjectAttachmentKind;
  sizeBytes: number;
  previewUrl: string | null;
}

export interface StagedProjectAttachment extends AttachmentDisplayItem {
  file: File;
}

export function stageProjectAttachmentFiles(
  existingCount: number,
  incomingFiles: File[],
): {
  staged: StagedProjectAttachment[];
  errorMessage: string | null;
} {
  if (incomingFiles.length === 0) {
    return { staged: [], errorMessage: null };
  }

  const remaining = computeRemainingAttachmentSlots(existingCount, 0);
  if (remaining <= 0) {
    return {
      staged: [],
      errorMessage: `Maksimal ${MAX_PROJECT_ATTACHMENTS} file lampiran per project. Hapus salah satu file terlebih dahulu.`,
    };
  }

  const accepted: StagedProjectAttachment[] = [];
  const errors: string[] = [];

  for (const file of incomingFiles) {
    if (accepted.length >= remaining) {
      errors.push(
        `Sebagian file dilewati karena batas maksimal ${MAX_PROJECT_ATTACHMENTS} file tercapai.`,
      );
      break;
    }

    const check = validateClientSelectedAttachmentFile(file);
    if (!check.ok) {
      errors.push(check.message);
      continue;
    }

    const previewUrl =
      check.kind === "image" ? URL.createObjectURL(file) : null;
    accepted.push({
      id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
      file,
      filename: file.name || "lampiran",
      kind: check.kind,
      sizeBytes: file.size,
      previewUrl,
    });
  }

  return {
    staged: accepted,
    errorMessage: errors.length > 0 ? errors[0]! : null,
  };
}

export function ProjectAttachmentTrigger({
  count,
  uploading = false,
  disabled = false,
  onSelectFiles,
  className,
}: {
  count: number;
  uploading?: boolean;
  disabled?: boolean;
  onSelectFiles: (files: File[]) => void;
  className?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const remaining = computeRemainingAttachmentSlots(count, 0);
  const isBusy = disabled || uploading;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (selected.length > 0) {
      onSelectFiles(selected);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept={ACCEPT_PROJECT_ATTACHMENT_ATTR}
        disabled={isBusy || remaining <= 0}
        onChange={handleFileChange}
        className="sr-only"
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={isBusy || remaining <= 0}
        onClick={() => inputRef.current?.click()}
        title={PROJECT_ATTACHMENT_TOOLTIP}
        aria-label={`Lampirkan file (${count} dari ${MAX_PROJECT_ATTACHMENTS}). ${PROJECT_ATTACHMENT_TOOLTIP}`}
        className={cn("h-8 text-[11px] sm:text-xs px-2 sm:px-3", className)}
      >
        {uploading ? (
          <Loader2
            className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin text-accent"
            aria-hidden="true"
          />
        ) : (
          <Paperclip
            className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-accent"
            aria-hidden="true"
          />
        )}
        <span>
          {uploading
            ? "Mengunggah..."
            : `Lampiran (${count}/${MAX_PROJECT_ATTACHMENTS})`}
        </span>
      </Button>
    </>
  );
}

export function ProjectAttachmentList({
  items,
  variant,
  uploading = false,
  removingId = null,
  disabled = false,
  isDragging = false,
  errorMessage = null,
  statusMessage = null,
  onClearError,
  onSelectFiles,
  onRemoveItem,
  renderTriggerInSlot = true,
}: {
  items: AttachmentDisplayItem[];
  variant: "inline" | "panel";
  uploading?: boolean;
  removingId?: string | null;
  disabled?: boolean;
  isDragging?: boolean;
  errorMessage?: string | null;
  statusMessage?: string | null;
  onClearError?: () => void;
  onSelectFiles: (files: File[]) => void;
  onRemoveItem: (id: string) => void;
  renderTriggerInSlot?: boolean;
}) {
  const isBusy = disabled || uploading;

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    if (isBusy) return;
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      onSelectFiles(dropped);
    }
  }

  const triggerButton = (
    <ProjectAttachmentTrigger
      count={items.length}
      uploading={uploading}
      disabled={disabled}
      onSelectFiles={onSelectFiles}
    />
  );

  if (variant === "inline") {
    return (
      <div className="space-y-2">
        {renderTriggerInSlot && (
          <div className="flex flex-wrap items-center gap-2">{triggerButton}</div>
        )}

        {uploading && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-[8px] border border-accent/30 bg-surface-elevated px-3 py-2 text-xs text-foreground"
          >
            <Loader2
              className="h-3.5 w-3.5 shrink-0 animate-spin text-accent"
              aria-hidden="true"
            />
            <span>Memproses dan mengunggah lampiran project...</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className="break-words">{errorMessage}</span>
            </div>
            {onClearError && (
              <button
                type="button"
                aria-label="Tutup pesan kesalahan lampiran"
                onClick={onClearError}
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[24px] sm:min-w-[24px] shrink-0 items-center justify-center rounded-[6px] text-danger hover:bg-danger/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-danger"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {items.length > 0 && (
          <AttachmentItemsGrid
            items={items}
            removingId={removingId}
            disabled={isBusy}
            onRemoveItem={onRemoveItem}
          />
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Lampiran Ide project"
      onDragOver={(e) => {
        if (!isBusy && e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
        }
      }}
      onDrop={handleDrop}
      className={cn(
        "rounded-[10px] border bg-surface p-3 sm:p-4 space-y-3 transition-colors",
        isDragging ? "border-accent bg-accent/5" : "border-border",
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xs sm:text-sm font-semibold text-foreground">
            Lampiran Ide ({items.length}/{MAX_PROJECT_ATTACHMENTS})
          </h2>
          <p className="mt-0.5 text-[11px] sm:text-xs text-muted">
            Sketsa, dokumen, atau contoh data (maks 5 file, 2 MB/file).
          </p>
        </div>

        <div className="shrink-0">{triggerButton}</div>
      </div>

      {uploading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-[8px] border border-accent/30 bg-surface-elevated px-3 py-2 text-xs text-foreground"
        >
          <Loader2
            className="h-3.5 w-3.5 shrink-0 animate-spin text-accent"
            aria-hidden="true"
          />
          <span>Mengunggah dan mengekstrak isi file lampiran...</span>
        </div>
      )}

      {statusMessage && !uploading && !errorMessage && (
        <p role="status" aria-live="polite" className="text-xs text-accent">
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="break-words">{errorMessage}</span>
          </div>
          {onClearError && (
            <button
              type="button"
              aria-label="Tutup pesan kesalahan lampiran"
              onClick={onClearError}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[24px] sm:min-w-[24px] shrink-0 items-center justify-center rounded-[6px] text-danger hover:bg-danger/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-danger"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-[8px] border border-dashed border-border bg-surface-elevated px-3 py-2.5 text-xs text-muted">
          Belum ada lampiran. Unggah sketsa UI, dokumen brief, atau contoh data
          jika ingin AI langsung membacanya pada tahap pertanyaan, struktur,
          PRD, desain, dan task.
        </p>
      ) : (
        <AttachmentItemsGrid
          items={items}
          removingId={removingId}
          disabled={isBusy}
          onRemoveItem={onRemoveItem}
        />
      )}
    </section>
  );
}

function AttachmentItemsGrid({
  items,
  removingId,
  disabled,
  onRemoveItem,
}: {
  items: AttachmentDisplayItem[];
  removingId: string | null;
  disabled: boolean;
  onRemoveItem: (id: string) => void;
}) {
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map((item) => {
        const isRemoving = removingId === item.id;
        return (
          <li
            key={item.id}
            className="flex min-w-0 items-center justify-between gap-2.5 rounded-[8px] border border-border bg-surface-elevated p-2"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {item.kind === "image" && item.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- Thumbnail pakai blob: URL lokal & API preview privat ber-autentikasi
                <img
                  src={item.previewUrl}
                  alt={`Pratinjau ${item.filename}`}
                  width={40}
                  height={40}
                  className="h-10 w-10 shrink-0 rounded-[6px] border border-border object-cover bg-surface"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-[6px] border border-border bg-surface text-muted"
                >
                  <FileText className="h-4 w-4 text-accent" />
                  <span className="text-[8px] font-semibold leading-none tracking-tight">
                    {formatAttachmentExtensionLabel(item.filename)}
                  </span>
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className="truncate text-xs font-medium text-foreground"
                    title={item.filename}
                  >
                    {item.filename}
                  </span>
                  {item.kind === "image" &&
                    item.previewUrl &&
                    !item.previewUrl.startsWith("blob:") && (
                      <a
                        href={item.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Buka pratinjau ${item.filename} di tab baru`}
                        title="Buka pratinjau ukuran penuh"
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                </div>
                <p className="text-[11px] text-muted tabular-nums">
                  {item.kind === "image" ? "Gambar" : "Dokumen teks"} ·{" "}
                  {formatAttachmentBytes(item.sizeBytes)}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={disabled || isRemoving}
              onClick={() => onRemoveItem(item.id)}
              aria-label={`Hapus lampiran ${item.filename}`}
              title="Hapus lampiran"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] shrink-0 items-center justify-center rounded-[6px] text-muted transition-colors hover:bg-surface hover:text-danger disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            >
              {isRemoving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <X className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function PersistedProjectAttachmentPanel({
  projectId,
  initialAttachments,
}: {
  projectId: string;
  initialAttachments: ProjectAttachmentMeta[];
}) {
  const [attachments, setAttachments] =
    useState<ProjectAttachmentMeta[]>(initialAttachments);
  const [prevInitial, setPrevInitial] = useState(initialAttachments);
  const [uploading, setUploading] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (initialAttachments !== prevInitial) {
    setPrevInitial(initialAttachments);
    setAttachments(initialAttachments);
  }

  const displayItems: AttachmentDisplayItem[] = attachments.map((att) => ({
    id: att.id,
    filename: att.filename,
    kind: att.kind,
    sizeBytes: att.sizeBytes,
    previewUrl:
      att.kind === "image"
        ? `/api/app/projects/${projectId}/attachments/${att.id}`
        : null,
  }));

  async function handleSelectFiles(files: File[]) {
    setErrorMessage(null);
    setStatusMessage(null);

    const remaining = computeRemainingAttachmentSlots(attachments.length, 0);
    if (remaining <= 0) {
      setErrorMessage(
        `Maksimal ${MAX_PROJECT_ATTACHMENTS} file lampiran per project. Hapus salah satu file terlebih dahulu.`,
      );
      return;
    }

    const toUpload: File[] = [];
    for (const file of files) {
      if (toUpload.length >= remaining) {
        setErrorMessage(
          `Sebagian file dilewati karena batas maksimal ${MAX_PROJECT_ATTACHMENTS} file tercapai.`,
        );
        break;
      }
      const check = validateClientSelectedAttachmentFile(file);
      if (!check.ok) {
        setErrorMessage(check.message);
        return;
      }
      toUpload.push(file);
    }

    if (toUpload.length === 0) return;

    setUploading(true);
    try {
      const added: ProjectAttachmentMeta[] = [];
      let failedMessage: string | null = null;
      for (const file of toUpload) {
        const formData = new FormData();
        formData.append("files", file);
        const res = await fetchAppApi(
          `/api/app/projects/${projectId}/attachments`,
          { method: "POST", body: formData },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        const json = await readJsonSafe<{
          attachments?: ProjectAttachmentMeta[];
          error?: { message?: string };
        }>(res);
        if (!res.ok) {
          failedMessage =
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : (json?.error?.message ?? `Gagal mengunggah "${file.name}".`);
          break;
        }
        if (json?.attachments && json.attachments.length > 0) {
          added.push(...json.attachments);
        }
      }

      if (added.length > 0) {
        setAttachments((prev) => [...prev, ...added]);
        setStatusMessage(`${added.length} lampiran berhasil ditambahkan.`);
      }
      if (failedMessage) {
        setErrorMessage(failedMessage);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan unggah melebihi batas waktu. Coba unggah ulang."
          : "Gagal terhubung ke server saat mengunggah lampiran.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove(attachmentId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    setRemovingId(attachmentId);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/attachments/${attachmentId}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setErrorMessage(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus lampiran."),
        );
        return;
      }
      setAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
      setStatusMessage("Lampiran dihapus.");
    } catch (err) {
      setErrorMessage(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan hapus melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server saat menghapus lampiran.",
      );
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <ProjectAttachmentList
      items={displayItems}
      variant="panel"
      uploading={uploading}
      removingId={removingId}
      errorMessage={errorMessage}
      statusMessage={statusMessage}
      onClearError={() => setErrorMessage(null)}
      onSelectFiles={(files) => {
        void handleSelectFiles(files);
      }}
      onRemoveItem={(id) => {
        void handleRemove(id);
      }}
    />
  );
}
