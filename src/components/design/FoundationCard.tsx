"use client";

import { Check } from "lucide-react";
import type { DesignFoundationSeed } from "@/design/foundations/catalog";
import { cn } from "@/lib/utils";

interface FoundationCardProps {
  foundation: DesignFoundationSeed;
  selected: boolean;
  onSelect: () => void;
}

export function FoundationCard({
  foundation,
  selected,
  onSelect,
}: FoundationCardProps) {
  const { color, radius } = foundation.tokens;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex flex-col gap-3 rounded-[12px] border p-4 text-left transition-all",
        selected
          ? "border-accent bg-accent/10 ring-1 ring-accent"
          : "border-border bg-surface hover:border-accent/50",
      )}
    >
      <div
        className="w-full overflow-hidden border p-3"
        style={{
          backgroundColor: color.bg,
          borderColor: color.border,
          borderRadius: `${radius.md}px`,
        }}
      >
        <div
          className="flex items-center justify-between border px-2.5 py-2"
          style={{
            backgroundColor: color.surface,
            borderColor: color.border,
            borderRadius: `${radius.sm}px`,
          }}
        >
          <div className="space-y-1">
            <div
              className="text-xs font-semibold"
              style={{ color: color.text }}
            >
              {foundation.name}
            </div>
            <div className="text-[10px]" style={{ color: color.muted }}>
              {foundation.tokens.mode === "dark" ? "Mode Gelap" : "Mode Terang"}
            </div>
          </div>
          <span
            className="px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: color.primary,
              color: color.primaryContrast,
              borderRadius: `${radius.sm}px`,
            }}
          >
            Aksi
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          {[color.bg, color.surface, color.primary, color.accent, color.text].map(
            (swatch, idx) => (
              <span
                key={`${foundation.slug}-${idx}`}
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: swatch }}
              />
            ),
          )}
        </div>
      </div>

      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">
            {foundation.name}
          </p>
          <p className="mt-0.5 text-xs text-muted leading-relaxed">
            {foundation.description}
          </p>
        </div>
        {selected && (
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-background">
            <Check className="h-3 w-3" />
          </span>
        )}
      </div>
    </button>
  );
}

