"use client";

import {
  Maximize,
  MessageSquare,
  MousePointer,
  Play,
} from "lucide-react";
import type { CanvasTool } from "@/design/canvas-flow";
import { cn } from "@/lib/utils";

interface CanvasToolbarProps {
  activeTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
  onFitAll: () => void;
}

const TOOLS: Array<{
  id: CanvasTool;
  label: string;
  shortcut: string;
  title: string;
  icon: typeof MousePointer;
}> = [
  {
    id: "select",
    label: "Pilih",
    shortcut: "V",
    title: "Pilih layar atau klik tombol simulasi (V)",
    icon: MousePointer,
  },
  {
    id: "comment",
    label: "Area & Komen",
    shortcut: "C",
    title: "Sorot batas area (Header, Form, Kartu) lalu beri komentar, atau seret untuk geser kanvas (C)",
    icon: MessageSquare,
  },
  {
    id: "prototype",
    label: "Prototipe",
    shortcut: "P",
    title: "Uji alur klik tombol menuju layar tujuan (P)",
    icon: Play,
  },
];

export function CanvasToolbar({
  activeTool,
  onSelectTool,
  onFitAll,
}: CanvasToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Alat Canvas DesignKit"
      className="absolute left-3 top-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-[12px] border border-border bg-surface/95 p-1 shadow-md"
    >
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const active = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectTool(tool.id)}
            title={tool.title}
            className={cn(
              "inline-flex min-h-[44px] sm:min-h-8 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent cursor-pointer",
              active
                ? "bg-accent text-accent-foreground font-semibold"
                : "text-foreground hover:bg-surface-elevated",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{tool.label}</span>
            <kbd
              className={cn(
                "hidden sm:inline-block rounded px-1 font-mono text-[10px]",
                active
                  ? "bg-accent-foreground/15 text-accent-foreground"
                  : "bg-surface-elevated text-muted",
              )}
            >
              {tool.shortcut}
            </kbd>
          </button>
        );
      })}

      <span
        aria-hidden="true"
        className="mx-0.5 hidden h-5 w-px bg-border sm:inline-block"
      />

      <button
        type="button"
        onClick={onFitAll}
        title="Tampilkan seluruh layar di viewport (Shift+1)"
        className="inline-flex min-h-[44px] sm:min-h-8 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-elevated transition-colors focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
      >
        <Maximize className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Fit</span>
      </button>
    </div>
  );
}
