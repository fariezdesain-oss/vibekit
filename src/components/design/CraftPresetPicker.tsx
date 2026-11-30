"use client";

import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CRAFT_REVISION_PRESETS,
  type CraftRevisionPreset,
  FEATURED_CRAFT_PRESET_IDS,
} from "@/design/comment-api";
import { cn } from "@/lib/utils";

const FEATURED_PRESETS = FEATURED_CRAFT_PRESET_IDS.map((id) =>
  CRAFT_REVISION_PRESETS.find((p) => p.id === id),
).filter((p): p is CraftRevisionPreset => Boolean(p));

const STEER_PRESETS = CRAFT_REVISION_PRESETS.filter(
  (p) => p.group === "steer",
);
const REVIEW_PRESETS = CRAFT_REVISION_PRESETS.filter(
  (p) => p.group === "review",
);

export function CraftPresetPicker({
  disabled = false,
  compact = false,
  onSelectPreset,
}: {
  disabled?: boolean;
  compact?: boolean;
  onSelectPreset: (preset: CraftRevisionPreset) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [prevDisabled, setPrevDisabled] = useState(disabled);
  if (disabled !== prevDisabled) {
    setPrevDisabled(disabled);
    if (disabled) {
      setExpanded(false);
    }
  }

  useEffect(() => {
    if (!expanded || disabled) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        setExpanded(false);
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [expanded, disabled]);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1">
        {FEATURED_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={disabled}
            title={preset.description}
            onClick={() => onSelectPreset(preset)}
            className={cn(
              "inline-flex min-h-[44px] sm:min-h-[28px] items-center rounded-[6px] border border-border px-2.5 py-1 sm:px-2 sm:py-0.5 text-[10.5px] font-medium text-muted transition-colors hover:border-accent/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:opacity-45 disabled:cursor-not-allowed",
              compact ? "bg-surface" : "bg-background",
            )}
          >
            + {preset.label}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled}
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          title="Lihat seluruh 10 aksi revisi Anti-Slop & Impeccable"
          className={cn(
            "inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 rounded-[6px] border px-2.5 py-1 sm:px-2 sm:py-0.5 text-[10.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:opacity-45 disabled:cursor-not-allowed",
            expanded
              ? "border-accent bg-accent/15 text-foreground"
              : "border-border bg-surface-elevated text-foreground hover:border-accent/50",
          )}
        >
          <SlidersHorizontal className="h-3 w-3 text-accent" aria-hidden="true" />
          <span>Aksi desain</span>
          <ChevronDown
            className={cn(
              "h-3 w-3 transition-transform",
              expanded && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      </div>

      {expanded && !disabled && (
        <div
          role="region"
          aria-label="Daftar aksi perbaikan desain"
          className="rounded-[8px] border border-border bg-surface-elevated p-2 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-foreground">
              Pilih fokus perbaikan untuk agent
            </span>
            <button
              type="button"
              aria-label="Tutup daftar aksi desain"
              onClick={() => setExpanded(false)}
              className="inline-flex h-11 w-11 sm:h-6 sm:w-6 items-center justify-center rounded text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium text-muted">
              Perbaiki Tampilan (Steer)
            </p>
            <div className="flex flex-wrap gap-1">
              {STEER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => {
                    onSelectPreset(preset);
                    setExpanded(false);
                  }}
                  className="inline-flex min-h-[44px] sm:min-h-[28px] items-center rounded-[6px] border border-border bg-surface px-2.5 py-1 sm:px-2 sm:py-0.5 text-[10.5px] text-foreground transition-colors hover:border-accent hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium text-muted">
              Uji &amp; Perjelas (Review)
            </p>
            <div className="flex flex-wrap gap-1">
              {REVIEW_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => {
                    onSelectPreset(preset);
                    setExpanded(false);
                  }}
                  className="inline-flex min-h-[44px] sm:min-h-[28px] items-center rounded-[6px] border border-border bg-surface px-2.5 py-1 sm:px-2 sm:py-0.5 text-[10.5px] text-foreground transition-colors hover:border-accent hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
