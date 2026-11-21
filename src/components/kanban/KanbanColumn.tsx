"use client";

import { useDroppable } from "@dnd-kit/core";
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
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
  });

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
          tasks.map((task) => (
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
          ))
        )}
      </div>
    </section>
  );
}

