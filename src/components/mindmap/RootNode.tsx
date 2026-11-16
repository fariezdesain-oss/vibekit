"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Layers } from "lucide-react";
import type { RootNodeData } from "./layout";

export function RootNode({ data }: NodeProps) {
  const nodeData = data as RootNodeData;

  return (
    <div className="min-w-[220px] max-w-[260px] rounded-[12px] border border-accent/50 bg-surface px-4 py-3 shadow-lg">
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-accent/15 text-accent">
          <Layers className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {nodeData.title}
          </p>
          <p className="text-[11px] text-muted">{nodeData.stageLabel}</p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-accent !border-background !h-2.5 !w-2.5"
      />
    </div>
  );
}

