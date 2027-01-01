"use client";

import { ArrowRight, CheckCircle2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import type { TaskStatus } from "@/lib/schemas/task";

const STATUS_META: Record<
  TaskStatus,
  { label: string; variant: "neutral" | "warning" | "success" | "danger" }
> = {
  todo: { label: "Belum mulai", variant: "neutral" },
  in_progress: { label: "Dikerjakan", variant: "warning" },
  done: { label: "Selesai", variant: "success" },
  failed: { label: "Gagal", variant: "danger" },
};

export function TaskPreviewDrawer({
  projectId,
  task,
  featureTitle,
  onClose,
}: {
  projectId: string;
  task: KanbanTaskItem;
  featureTitle: string;
  onClose: () => void;
}) {
  const statusInfo = STATUS_META[task.status];
  const dialogRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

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
      if (e.key === "Escape") {
        onCloseRef.current();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus();
    };
  }, []);

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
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
        aria-label={`Preview task ${task.key}`}
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-3.5 py-2.5 sm:px-5 sm:py-4">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-mono text-xs sm:text-sm font-bold text-accent">
              {task.key}
            </span>
            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
            <Badge variant="neutral">Fase {task.phase}</Badge>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup preview task"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
        <div className="space-y-1 sm:space-y-1.5">
          <p className="text-[11px] sm:text-xs font-medium text-muted">
            Fitur: <span className="text-foreground">{featureTitle}</span>
            {task.subFeatureKey ? ` (${task.subFeatureKey})` : ""}
          </p>
          <h2 className="text-sm sm:text-base font-semibold text-foreground">
            {task.title}
          </h2>
          {task.description && (
            <p className="text-[11px] sm:text-xs leading-relaxed text-muted whitespace-pre-wrap">
              {task.description}
            </p>
          )}
        </div>

        {task.acceptanceCriteria.length > 0 && (
          <div className="space-y-1.5 sm:space-y-2 border-t border-border pt-3 sm:pt-4">
            <span className="block text-[11px] sm:text-xs font-medium text-muted">
              Kriteria Penerimaan
            </span>
            <ul className="space-y-1 sm:space-y-1.5 text-[11px] sm:text-xs text-foreground">
              {task.acceptanceCriteria.map((ac, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  <span>{ac}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {task.resultSummary && (
          <div className="rounded-[8px] sm:rounded-[10px] border border-success/40 bg-success/10 p-2.5 sm:p-3 text-[11px] sm:text-xs space-y-1">
            <span className="block font-medium text-success">
              Ringkasan Hasil
            </span>
            <p className="text-foreground/90">{task.resultSummary}</p>
          </div>
        )}

        {task.failReason && (
          <div className="rounded-[8px] sm:rounded-[10px] border border-danger/40 bg-danger/10 p-2.5 sm:p-3 text-[11px] sm:text-xs space-y-1">
            <span className="block font-medium text-danger">Alasan Gagal</span>
            <p className="text-foreground/90">{task.failReason}</p>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-border bg-surface px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-medium text-muted hover:text-foreground cursor-pointer"
        >
          Tutup
        </button>
        <Link
          href={`/app/p/${projectId}/tasks`}
          className={buttonVariants({ variant: "primary", size: "sm" })}
        >
          Buka di Kanban
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      </aside>
    </div>
  );
}
