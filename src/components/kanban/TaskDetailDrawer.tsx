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
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseBoundaryLines } from "@/core/structure-validator";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import { formatDateTimeId } from "@/lib/format-date";
import type { FeaturePriority } from "@/lib/schemas/structure";
import type { ManualTaskPatchInput, TaskStatus } from "@/lib/schemas/task";
import type { KanbanDesignPageOption, KanbanTaskItem } from "./TaskCard";

interface TaskDetailDrawerProps {
  projectId: string;
  task: KanbanTaskItem;
  featureTitle: string;
  featureBoundaries?: {
    constraints: string[];
    non_goals: string[];
  };
  designPages?: KanbanDesignPageOption[];
  availableTasks?: Array<{ key: string; title: string }>;
  actionError?: string | null;
  onUpdate: (key: string, patch: ManualTaskPatchInput) => Promise<boolean | void>;
  onDelete: (key: string) => Promise<void>;
  onClose: () => void;
}

export function TaskDetailDrawer({
  projectId,
  task,
  featureTitle,
  featureBoundaries,
  designPages = [],
  availableTasks = [],
  actionError,
  onUpdate,
  onDelete,
  onClose,
}: TaskDetailDrawerProps) {
  const [prevTask, setPrevTask] = useState(task);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [phase, setPhase] = useState(task.phase);
  const [priority, setPriority] = useState<FeaturePriority>(task.priority);
  const [designPageKey, setDesignPageKey] = useState(task.designPageKey ?? "");
  const [dependsOn, setDependsOn] = useState<string[]>(task.dependsOn);
  const [outOfScopeText, setOutOfScopeText] = useState(
    (task.outOfScope ?? []).join("\n"),
  );
  const [dirtyTitle, setDirtyTitle] = useState(false);
  const [dirtyDescription, setDirtyDescription] = useState(false);
  const [dirtyStatus, setDirtyStatus] = useState(false);
  const [dirtyPhase, setDirtyPhase] = useState(false);
  const [dirtyPriority, setDirtyPriority] = useState(false);
  const [dirtyDesignPage, setDirtyDesignPage] = useState(false);
  const [dirtyDependsOn, setDirtyDependsOn] = useState(false);
  const [dirtyOutOfScope, setDirtyOutOfScope] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const deletingRef = useRef(deleting);

  useEffect(() => {
    onCloseRef.current = onClose;
    deletingRef.current = deleting;
  });

  if (task !== prevTask) {
    setPrevTask(task);
    if (!dirtyTitle) setTitle(task.title);
    if (!dirtyDescription) setDescription(task.description);
    if (!dirtyStatus) setStatus(task.status);
    if (!dirtyPhase) setPhase(task.phase);
    if (!dirtyPriority) setPriority(task.priority);
    if (!dirtyDesignPage) setDesignPageKey(task.designPageKey ?? "");
    if (!dirtyDependsOn) setDependsOn(task.dependsOn);
    if (!dirtyOutOfScope) setOutOfScopeText((task.outOfScope ?? []).join("\n"));
  }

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

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape" && !deletingRef.current) {
        onCloseRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus();
    };
  }, []);

  const showDesignSelect =
    designPages.length > 0 || Boolean(task.designPageKey);
  const otherTasks = availableTasks.filter((t) => t.key !== task.key);

  function toggleDependency(depKey: string) {
    setDependsOn((prev) =>
      prev.includes(depKey)
        ? prev.filter((k) => k !== depKey)
        : [...prev, depKey],
    );
    setDirtyDependsOn(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const normalizedDesignPageKey = designPageKey.trim();
      const designChanged =
        dirtyDesignPage &&
        normalizedDesignPageKey !== (task.designPageKey ?? "");
      const statusChanged = dirtyStatus && status !== task.status;

      const saved = await onUpdate(task.key, {
        title,
        description,
        ...(statusChanged ? { status } : {}),
        phase,
        priority,
        depends_on: dependsOn,
        ...(dirtyOutOfScope
          ? { out_of_scope: parseBoundaryLines(outOfScopeText, 5, 8, 200) }
          : {}),
        ...(designChanged
          ? { design_page_key: normalizedDesignPageKey || null }
          : {}),
      });
      if (saved !== false) {
        setDirtyTitle(false);
        setDirtyDescription(false);
        setDirtyStatus(false);
        setDirtyPhase(false);
        setDirtyPriority(false);
        setDirtyDesignPage(false);
        setDirtyDependsOn(false);
        setDirtyOutOfScope(false);
      }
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
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting && !saving) {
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
        aria-label={`Detail task ${task.key}`}
        className="h-full w-full max-w-lg border-l border-border bg-surface shadow-2xl flex flex-col"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-3.5 py-2.5 sm:px-5 sm:py-4">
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
            disabled={deleting || saving}
            aria-label="Tutup detail task"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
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

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="detail-task-phase"
              className="mb-1 sm:mb-1.5 block text-[11px] sm:text-xs font-medium text-muted"
            >
              Fase
            </label>
            <select
              id="detail-task-phase"
              value={phase}
              onChange={(e) => {
                setPhase(Number(e.target.value));
                setDirtyPhase(true);
              }}
              className="h-9 sm:h-10 w-full rounded-[10px] sm:rounded-[12px] border border-border bg-background px-2.5 sm:px-3 text-[13px] sm:text-sm text-foreground"
            >
              <option value={1}>Fase 1</option>
              <option value={2}>Fase 2</option>
              <option value={3}>Fase 3</option>
              <option value={4}>Fase 4</option>
              <option value={5}>Fase 5</option>
              <option value={6}>Fase 6</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="detail-task-priority"
              className="mb-1 sm:mb-1.5 block text-[11px] sm:text-xs font-medium text-muted"
            >
              Prioritas
            </label>
            <select
              id="detail-task-priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as FeaturePriority);
                setDirtyPriority(true);
              }}
              className="h-9 sm:h-10 w-full rounded-[10px] sm:rounded-[12px] border border-border bg-background px-2.5 sm:px-3 text-[13px] sm:text-sm text-foreground"
            >
              <option value="high">Utama</option>
              <option value="medium">Penting</option>
              <option value="low">Opsional</option>
            </select>
          </div>
        </div>

        {showDesignSelect && (
          <div>
            <label
              htmlFor="detail-task-design-page"
              className="mb-1 sm:mb-1.5 block text-[11px] sm:text-xs font-medium text-muted"
            >
              Tautan Halaman DesignKit
            </label>
            <select
              id="detail-task-design-page"
              value={designPageKey}
              onChange={(e) => {
                setDesignPageKey(e.target.value);
                setDirtyDesignPage(true);
              }}
              className="h-9 sm:h-10 w-full rounded-[10px] sm:rounded-[12px] border border-border bg-background px-2.5 sm:px-3 text-[13px] sm:text-sm text-foreground"
            >
              <option value="">Tanpa tautan desain</option>
              {task.designPageKey &&
                !designPages.some((p) => p.key === task.designPageKey) && (
                  <option value={task.designPageKey}>
                    {task.designPageKey} (halaman terhapus)
                  </option>
                )}
              {designPages.map((page) => (
                <option key={page.key} value={page.key}>
                  {page.title} ({page.key})
                </option>
              ))}
            </select>
          </div>
        )}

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

        <div>
          <label
            htmlFor="detail-task-out-of-scope"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Di Luar Lingkup Task (Out-of-Scope)
          </label>
          <Textarea
            id="detail-task-out-of-scope"
            value={outOfScopeText}
            onChange={(e) => {
              setOutOfScopeText(e.target.value);
              setDirtyOutOfScope(true);
            }}
            rows={3}
            className="min-h-[64px] text-xs"
            placeholder="Satu butir per baris (min 5 karakter), misalnya hal yang tidak boleh diubah oleh task ini."
          />
        </div>

        {featureBoundaries &&
          (featureBoundaries.constraints.length > 0 ||
            featureBoundaries.non_goals.length > 0) && (
            <div className="rounded-[10px] border border-border bg-background p-3 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Batasan & Non-Goals Fitur Induk
              </h3>
              {featureBoundaries.constraints.length > 0 && (
                <div>
                  <p className="text-[11px] font-medium text-foreground">
                    Batasan (Constraints):
                  </p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-xs text-muted">
                    {featureBoundaries.constraints.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {featureBoundaries.non_goals.length > 0 && (
                <div>
                  <p className="text-[11px] font-medium text-foreground">
                    Non-Goals:
                  </p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-xs text-muted">
                    {featureBoundaries.non_goals.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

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

        {otherTasks.length > 0 && (
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              Bergantung Pada
            </h3>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-[8px] border border-border/60 bg-background p-2">
              {otherTasks.map((candidate) => {
                const checked = dependsOn.includes(candidate.key);
                return (
                  <button
                    key={candidate.key}
                    type="button"
                    aria-pressed={checked}
                    title={candidate.title}
                    onClick={() => toggleDependency(candidate.key)}
                    className={`rounded-[6px] border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                      checked
                        ? "border-accent bg-accent/15 text-foreground font-semibold"
                        : "border-border bg-surface text-muted hover:text-foreground"
                    }`}
                  >
                    {checked ? "✓ " : "+ "}
                    {candidate.key}
                  </button>
                );
              })}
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

      <div className="shrink-0 border-t border-border bg-surface px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3 space-y-2.5">
        {actionError && (
          <div
            role="alert"
            className="rounded-[8px] sm:rounded-[10px] border border-danger/40 bg-danger/10 px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs text-danger"
          >
            {actionError}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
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
      </div>
      </aside>
    </div>
  );
}

