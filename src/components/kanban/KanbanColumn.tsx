"use client";

import { useDroppable } from "@dnd-kit/core";
import { useState } from "react";
import type { TaskStatus } from "@/lib/schemas/task";
import { cn } from "@/lib/utils";
import { TaskCard, type KanbanTaskItem } from "./TaskCard";

interface KanbanColumnProps {
  status: TaskStatus;
  label: string;
  dotColorClass: string;
  tasks: KanbanTaskItem[];
  featureTitleMap: Map<string, string>;
  selectedKeys: Set<string>;
  onToggleSelect: (key: string) => void;
  onOpenDetail: (task: KanbanTaskItem) => void;
  initialVisibleLimit?: number;
}

export function KanbanColumn({
  status,
  label,
  dotColorClass,
  tasks,
  featureTitleMap,
  selectedKeys,
  onToggleSelect,
  onOpenDetail,
  initialVisibleLimit = 40,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
  });
  const [visibleLimit, setVisibleLimit] = useState(initialVisibleLimit);
  const effectiveLimit =
    tasks.length <= initialVisibleLimit ? initialVisibleLimit : visibleLimit;
  const visibleTasks = tasks.slice(0, effectiveLimit);
  const remainingCount = Math.max(0, tasks.length - visibleTasks.length);

  return (
    <section
      ref={setNodeRef}
      aria-label={`Kolom ${label}`}
      className={cn(
        "flex min-h-[120px] md:min-h-[420px] flex-col rounded-[10px] sm:rounded-[12px] border bg-surface/80 p-2.5 sm:p-3 transition-colors",
        isOver ? "border-accent bg-accent/5" : "border-border",
      )}
    >
      <div className="mb-2 sm:mb-3 flex items-center justify-between px-0.5 sm:px-1">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className={cn("h-2 w-2 rounded-full", dotColorClass)} />
          <h2 className="text-xs sm:text-sm font-semibold">{label}</h2>
        </div>
        <span className="font-mono text-[11px] sm:text-xs text-muted">{tasks.length}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 sm:gap-2.5">
        {tasks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-[8px] sm:rounded-[10px] border border-dashed border-border/60 py-6 sm:py-10 text-[11px] sm:text-xs text-muted">
            Kosong
          </div>
        ) : (
          <>
            {visibleTasks.map((task) => (
              <TaskCard
                key={task.key}
                task={task}
                featureTitle={
                  featureTitleMap.get(task.featureKey) ?? task.featureKey
                }
                selected={selectedKeys.has(task.key)}
                onToggleSelect={onToggleSelect}
                onOpenDetail={onOpenDetail}
              />
            ))}
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 25)}
                className="mt-1 inline-flex min-h-[36px] w-full items-center justify-center rounded-[8px] border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:border-accent/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent transition-colors"
              >
                Muat {Math.min(25, remainingCount)} lagi ({visibleTasks.length}/{tasks.length})
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

