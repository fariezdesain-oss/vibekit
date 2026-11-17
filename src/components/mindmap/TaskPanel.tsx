"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { CheckSquare } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { TaskStatus } from "@/lib/schemas/task";
import { cn } from "@/lib/utils";
import type { TaskPanelData } from "./layout";

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: "bg-muted",
  in_progress: "bg-warning",
  done: "bg-success",
  failed: "bg-danger",
};

const STATUS_TEXT: Record<TaskStatus, string> = {
  todo: "Belum",
  in_progress: "Jalan",
  done: "Selesai",
  failed: "Gagal",
};

export function TaskPanel({ data }: NodeProps) {
  const nodeData = data as TaskPanelData;
  const {
    projectId,
    featureKey,
    tasks,
    selectedTaskKey,
    expanded: controlledExpanded,
    onToggleExpand,
    onSelectTask,
  } = nodeData;
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded = controlledExpanded ?? localExpanded;

  function handleToggleExpand() {
    if (onToggleExpand) {
      onToggleExpand(featureKey);
    } else {
      setLocalExpanded((prev) => !prev);
    }
  }

  const visibleTasks = expanded ? tasks : tasks.slice(0, 3);
  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="w-[280px] rounded-[12px] border border-border bg-surface p-3 shadow-md">
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-border !border-background !h-2 !w-2"
      />

      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
          <CheckSquare className="h-3 w-3 text-accent" />
          Task ({doneCount}/{tasks.length})
        </span>
        {projectId && (
          <Link
            href={`/app/p/${projectId}/tasks`}
            className="text-[11px] text-accent hover:underline"
          >
            Kanban
          </Link>
        )}
      </div>

      <div className="space-y-1.5">
        {visibleTasks.map((task) => {
          const isSelected = selectedTaskKey === task.key;
          return (
            <button
              key={task.key}
              type="button"
              onClick={() => onSelectTask(task.key)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[8px] border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                isSelected
                  ? "border-accent bg-accent/10 text-foreground"
                  : "border-border/70 bg-surface-elevated text-foreground hover:border-accent/40",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-label={STATUS_TEXT[task.status]}
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    STATUS_DOT[task.status],
                  )}
                />
                <span className="shrink-0 font-mono text-[10px] text-muted">
                  {task.key}
                </span>
                <span className="truncate">{task.title}</span>
              </span>
              <span className="shrink-0 text-[10px] text-muted">
                {STATUS_TEXT[task.status]}
              </span>
            </button>
          );
        })}
      </div>

      {tasks.length > 3 && (
        <button
          type="button"
          onClick={handleToggleExpand}
          className="mt-2 w-full text-right text-[11px] font-medium text-muted hover:text-accent cursor-pointer"
        >
          {expanded ? "Tutup sebagian" : `Lihat semua (${tasks.length}) >`}
        </button>
      )}
    </div>
  );
}
