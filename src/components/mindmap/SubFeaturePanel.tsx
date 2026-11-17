"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ListTree } from "lucide-react";
import { useState } from "react";
import type { SubFeaturePanelData } from "./layout";

export function SubFeaturePanel({ data }: NodeProps) {
  const nodeData = data as SubFeaturePanelData;
  const {
    feature,
    hasRightEdge = false,
    expanded: controlledExpanded,
    onToggleExpand,
    onSelect,
  } = nodeData;
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded = controlledExpanded ?? localExpanded;

  function handleToggleExpand() {
    if (onToggleExpand) {
      onToggleExpand(feature.key);
    } else {
      setLocalExpanded((prev) => !prev);
    }
  }

  const visibleSubs = expanded
    ? feature.sub_features
    : feature.sub_features.slice(0, 3);
  const total = feature.sub_features.length;

  return (
    <div className="w-[260px] rounded-[12px] border border-border bg-surface p-3 shadow-md">
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-border !border-background !h-2 !w-2"
      />

      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
          <ListTree className="h-3 w-3 text-accent" />
          Sub Fitur
        </span>
        <button
          type="button"
          onClick={() => onSelect(feature.key)}
          className="text-[11px] text-accent hover:underline cursor-pointer"
        >
          Edit
        </button>
      </div>

      <div className="space-y-1.5">
        {visibleSubs.map((sub) => (
          <div
            key={sub.key}
            className="flex items-center gap-2 rounded-[8px] border border-border/70 bg-surface-elevated px-2.5 py-1.5 text-xs text-foreground"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <span className="truncate">{sub.title}</span>
          </div>
        ))}
      </div>

      {total > 3 && (
        <button
          type="button"
          onClick={handleToggleExpand}
          className="mt-2 w-full text-right text-[11px] font-medium text-muted hover:text-accent cursor-pointer"
        >
          {expanded ? "Tutup sebagian" : `Lihat semua (${total}) >`}
        </button>
      )}

      {hasRightEdge && (
        <Handle
          type="source"
          position={Position.Right}
          className="!bg-border !border-background !h-2 !w-2"
        />
      )}
    </div>
  );
}

