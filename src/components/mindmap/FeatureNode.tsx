"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FeatureNodeData } from "./layout";

const PHASE_BADGE_STYLE: Record<number, string> = {
  1: "bg-accent/15 text-accent border-accent/40",
  2: "bg-warning/15 text-warning border-warning/40",
  3: "bg-surface-elevated text-foreground border-border",
  4: "bg-surface-elevated text-muted border-border",
};

export function FeatureNode({ data }: NodeProps) {
  const nodeData = data as FeatureNodeData;
  const { feature, selected, taskSummary, onSelect } = nodeData;

  const allDone =
    taskSummary !== undefined &&
    taskSummary.total > 0 &&
    taskSummary.done === taskSummary.total;
  const hasFailed = taskSummary !== undefined && taskSummary.failed > 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(feature.key)}
      className={cn(
        "relative w-[250px] rounded-[12px] border bg-surface px-4 py-3 text-left shadow-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
        selected
          ? "border-accent ring-2 ring-accent/30"
          : "border-border hover:border-accent/50",
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-border !border-background !h-2 !w-2"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold text-foreground">
          {feature.title}
        </span>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide",
            PHASE_BADGE_STYLE[feature.phase] ?? PHASE_BADGE_STYLE[3],
          )}
        >
          FASE {feature.phase}
        </span>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
        <span className="truncate">{feature.description || "Klik untuk edit"}</span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
      </div>

      {((feature.constraints?.length ?? 0) > 0 || (feature.non_goals?.length ?? 0) > 0) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
          {(feature.constraints?.length ?? 0) > 0 && (
            <span className="rounded bg-background px-1.5 py-0.5 border border-border/70">
              {feature.constraints.length} batasan
            </span>
          )}
          {(feature.non_goals?.length ?? 0) > 0 && (
            <span className="rounded bg-background px-1.5 py-0.5 border border-border/70">
              {feature.non_goals.length} non-goal
            </span>
          )}
        </div>
      )}

      {taskSummary && taskSummary.total > 0 && (
        <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-1.5 text-[11px]">
          <span
            className={cn(
              "inline-flex items-center gap-1 font-medium",
              allDone
                ? "text-success"
                : hasFailed
                  ? "text-warning"
                  : "text-muted",
            )}
          >
            {allDone && <CheckCircle2 className="h-3 w-3 shrink-0" />}
            {taskSummary.done}/{taskSummary.total} task selesai
          </span>
          {hasFailed && (
            <span className="text-[10px] font-medium text-warning">
              {taskSummary.failed} gagal
            </span>
          )}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!bg-border !border-background !h-2 !w-2"
      />
    </button>
  );
}
