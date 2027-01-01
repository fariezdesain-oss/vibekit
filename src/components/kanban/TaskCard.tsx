"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { AlertTriangle, GripVertical, Palette } from "lucide-react";
import type { DesignPageStatus } from "@/lib/schemas/design";
import type { FeaturePriority } from "@/lib/schemas/structure";
import type { TaskStatus } from "@/lib/schemas/task";
import { cn } from "@/lib/utils";

export interface KanbanDesignPageOption {
  key: string;
  title: string;
  status: DesignPageStatus;
}

export interface KanbanTaskItem {
  id: string;
  key: string;
  title: string;
  description: string;
  featureKey: string;
  subFeatureKey: string | null;
  phase: number;
  priority: FeaturePriority;
  acceptanceCriteria: string[];
  outOfScope?: string[];
  dependsOn: string[];
  status: TaskStatus;
  claimedAt: string | null;
  completedAt: string | null;
  resultSummary: string | null;
  filesChanged: string[] | null;
  failReason: string | null;
  retryable: boolean;
  attempts: number;
  position: number;
  designPageKey?: string | null;
  designVersion?: number | null;
  designStale?: boolean;
}

const PRIORITY_META: Record<
  FeaturePriority,
  { label: string; className: string }
> = {
  high: { label: "Utama", className: "text-danger" },
  medium: { label: "Penting", className: "text-warning" },
  low: { label: "Opsional", className: "text-muted" },
};

interface TaskCardProps {
  task: KanbanTaskItem;
  featureTitle: string;
  selected: boolean;
  onToggleSelect: (key: string) => void;
  onOpenDetail: (task: KanbanTaskItem) => void;
}

export function TaskCard({
  task,
  featureTitle,
  selected,
  onToggleSelect,
  onOpenDetail,
}: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.key,
      data: { task },
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const priorityMeta = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group rounded-[10px] sm:rounded-[12px] border bg-background p-2.5 sm:p-3 transition-colors",
        selected
          ? "border-accent bg-accent/5"
          : "border-border hover:border-accent/50",
        isDragging && "opacity-60 shadow-xl ring-2 ring-accent/40",
      )}
    >
      <div className="mb-1.5 sm:mb-2 flex items-center justify-between gap-1.5 sm:gap-2 text-[10px] sm:text-[11px]">
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <button
            type="button"
            aria-label={`Seret ${task.key}`}
            {...listeners}
            {...attributes}
            className="touch-none inline-flex min-h-[36px] min-w-[28px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded text-muted/60 hover:text-foreground cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
          <span className="truncate rounded bg-surface-elevated px-1.5 py-0.5 text-muted max-w-[90px] sm:max-w-[100px]">
            {featureTitle}
          </span>
          <span className="shrink-0 text-muted">Fase {task.phase}</span>
          <span className={cn("shrink-0 font-medium", priorityMeta.className)}>
            {priorityMeta.label}
          </span>
        </div>

        <input
          type="checkbox"
          aria-label={`Pilih ${task.key}`}
          checked={selected}
          onChange={() => onToggleSelect(task.key)}
          className="h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
        />
      </div>

      <button
        type="button"
        onClick={() => onOpenDetail(task)}
        className="w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
      >
        <div className="flex items-center gap-1.5 mb-0.5 sm:mb-1">
          <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold text-accent">
            {task.key}
          </span>
        </div>
        <p className="text-xs sm:text-sm font-medium text-foreground leading-snug line-clamp-2">
          {task.title}
        </p>
        {(task.designPageKey ||
          task.designStale ||
          (task.outOfScope?.length ?? 0) > 0) && (
          <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px]">
            {task.designPageKey && (
              <span className="inline-flex items-center gap-1 rounded-[6px] border border-accent/45 bg-accent/10 px-1.5 py-0.5 font-mono text-foreground">
                <Palette className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                {task.designPageKey}
              </span>
            )}
            {task.designStale && (
              <span className="inline-flex items-center gap-1 rounded-[6px] border border-warning/50 bg-warning/15 px-1.5 py-0.5 font-medium text-foreground">
                <AlertTriangle className="h-3 w-3 shrink-0 text-warning" aria-hidden="true" />
                Desain berubah
              </span>
            )}
            {(task.outOfScope?.length ?? 0) > 0 && (
              <span className="inline-flex items-center rounded-[6px] border border-border bg-background px-1.5 py-0.5 font-medium text-muted">
                {task.outOfScope?.length} non-scope
              </span>
            )}
          </div>
        )}
      </button>
    </div>
  );
}

