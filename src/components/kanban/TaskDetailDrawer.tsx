"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  Palette,
  Save,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTimeId } from "@/lib/format-date";
import type { ManualTaskPatchInput, TaskStatus } from "@/lib/schemas/task";
import type { KanbanTaskItem } from "./TaskCard";

interface TaskDetailDrawerProps {
  projectId: string;
  task: KanbanTaskItem;
  featureTitle: string;
  actionError?: string | null;
  onUpdate: (key: string, patch: ManualTaskPatchInput) => Promise<void>;
  onDelete: (key: string) => Promise<void>;
  onClose: () => void;
}

export function TaskDetailDrawer({
  projectId,
  task,
  featureTitle,
  actionError,
  onUpdate,
  onDelete,
  onClose,
}: TaskDetailDrawerProps) {
  const [prevTask, setPrevTask] = useState(task);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [dirtyTitle, setDirtyTitle] = useState(false);
  const [dirtyDescription, setDirtyDescription] = useState(false);
  const [dirtyStatus, setDirtyStatus] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (task !== prevTask) {
    setPrevTask(task);
    if (!dirtyTitle) setTitle(task.title);
    if (!dirtyDescription) setDescription(task.description);
    if (!dirtyStatus) setStatus(task.status);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !deleting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, deleting]);

  async function handleSave() {
    setSaving(true);
    try {
      await onUpdate(task.key, { title, description, status });
      setDirtyTitle(false);
      setDirtyDescription(false);
      setDirtyStatus(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (deleting || saving) return;
    setDeleting(true);
    try {
      await onDelete(task.key);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <aside
      aria-label={`Detail task ${task.key}`}
      className="fixed inset-y-0 right-0 z-40 w-full max-w-lg border-l border-border bg-surface shadow-2xl flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="font-mono text-xs sm:text-sm font-bold text-accent">
            {task.key}
          </span>
          <Badge variant="neutral">{featureTitle}</Badge>
          <Badge variant="neutral">Fase {task.phase}</Badge>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail task"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
        {actionError && (
          <div
            role="alert"
            className="rounded-[8px] sm:rounded-[10px] border border-danger/40 bg-danger/10 px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs text-danger"
          >
            {actionError}
          </div>
        )}
        <div>
          <label className="mb-1 sm:mb-1.5 block text-[11px] sm:text-xs font-medium text-muted">
            Judul Task
          </label>
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirtyTitle(true);
            }}
          />
        </div>

        <div>
          <label className="mb-1 sm:mb-1.5 block text-[11px] sm:text-xs font-medium text-muted">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as TaskStatus);
              setDirtyStatus(true);
            }}
            className="h-9 sm:h-10 w-full rounded-[10px] sm:rounded-[12px] border border-border bg-background px-2.5 sm:px-3 text-[13px] sm:text-sm text-foreground"
          >
            <option value="todo">Belum mulai</option>
            <option value="in_progress">Dikerjakan</option>
            <option value="done">Selesai</option>
            <option value="failed">Gagal</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">
            Deskripsi
          </label>
          <Textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setDirtyDescription(true);
            }}
            rows={4}
          />
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Acceptance Criteria
          </h3>
          <ul className="space-y-1.5">
            {task.acceptanceCriteria.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-[8px] border border-border/60 bg-background px-3 py-2 text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {task.designPageKey && (
          <div className="rounded-[10px] border border-border bg-background p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Palette className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Tautan Desain</span>
              </div>
              <Badge variant="accent" className="font-mono text-foreground">
                {task.designPageKey} (v{task.designVersion ?? 0})
              </Badge>
            </div>
            {task.designStale && (
              <p className="flex items-center gap-1.5 text-xs text-foreground">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                Desain halaman ini telah direvisi setelah task dikerjakan.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/designkit/p/${projectId}`}
                className={buttonVariants({
                  variant: "secondary",
                  size: "compact",
                  className: "flex-1 sm:h-8 sm:text-xs",
                })}
              >
                <Palette className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                Buka di DesignKit
              </Link>
              {task.designStale && (
                <Button
                  variant="ghost"
                  size="compact"
                  className="sm:h-8 sm:text-xs"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onUpdate(task.key, { design_stale: false });
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  Abaikan
                </Button>
              )}
            </div>
          </div>
        )}

        {task.dependsOn.length > 0 && (
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              Bergantung Pada
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {task.dependsOn.map((dep) => (
                <Badge key={dep} variant="neutral" className="font-mono">
                  {dep}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {task.resultSummary && (
          <div className="rounded-[10px] border border-success/35 bg-success/10 p-3 space-y-1">
            <h3 className="text-xs font-semibold text-success">
              Ringkasan Hasil Agent
            </h3>
            <p className="text-xs text-foreground leading-relaxed">
              {task.resultSummary}
            </p>
          </div>
        )}

        {task.failReason && (
          <div className="rounded-[10px] border border-danger/35 bg-danger/10 p-3 space-y-1">
            <h3 className="text-xs font-semibold text-danger">
              Alasan Gagal ({task.retryable ? "Bisa dicoba ulang" : "Butuh bantuan"})
            </h3>
            <p className="text-xs text-foreground leading-relaxed">
              {task.failReason}
            </p>
          </div>
        )}

        {task.filesChanged && task.filesChanged.length > 0 && (
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              File Diubah
            </h3>
            <div className="space-y-1">
              {task.filesChanged.map((file) => (
                <div
                  key={file}
                  className="flex items-center gap-2 font-mono text-xs text-muted"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-accent shrink-0" />
                  <span className="truncate">{file}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs text-muted border-t border-border pt-3 space-y-1">
          <p>Percobaan agent: {task.attempts} kali</p>
          {task.claimedAt && (
            <p>Terakhir diambil: {formatDateTimeId(task.claimedAt)}</p>
          )}
          {task.completedAt && (
            <p>Selesai pada: {formatDateTimeId(task.completedAt)}</p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border px-3.5 py-2.5 sm:px-5 sm:py-3">
        <Button
          variant="danger"
          size="compact"
          className="sm:h-8 sm:px-3 sm:text-xs"
          disabled={deleting || saving}
          onClick={() => void handleDelete()}
        >
          <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          {deleting ? "Menghapus..." : "Hapus Task"}
        </Button>

        <Button
          size="compact"
          className="sm:h-8 sm:px-3 sm:text-xs"
          disabled={saving || deleting}
          onClick={handleSave}
        >
          <Save className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          {saving ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </aside>
  );
}

