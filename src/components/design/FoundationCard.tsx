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
  const isBoldDisplay = foundation.slug === "caldera";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-full min-h-[36px] sm:min-h-[44px] items-center justify-between gap-2 sm:gap-3 rounded-[8px] sm:rounded-[10px] px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
        selected
          ? "bg-accent/15 ring-1 ring-accent text-foreground"
          : "hover:bg-surface-elevated text-foreground",
      )}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        {selected ? (
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Check className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
        ) : (
          <span
            className="inline-block h-2 w-2 shrink-0 rounded-full bg-border"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0">
          <span className="block truncate text-xs sm:text-sm font-medium">
            {foundation.name}
          </span>
          <span
            className={cn(
              "block truncate text-[10.5px] text-muted sm:hidden",
              isBoldDisplay && "font-bold",
            )}
            style={{ fontFamily: foundation.tokens.font.display }}
          >
            {foundation.fontDisplayName}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <span
          className={cn(
            "hidden sm:inline-block max-w-[140px] truncate text-right text-xs text-muted",
            isBoldDisplay && "font-bold",
          )}
          style={{ fontFamily: foundation.tokens.font.display }}
          title={`Font utama: ${foundation.fontDisplayName}`}
        >
          {foundation.fontDisplayName}
        </span>

        <span
          className="inline-flex items-center gap-0.5 rounded-[6px] border border-border/60 bg-background/70 p-0.5"
          aria-label={`Palet warna ${foundation.name}`}
        >
          {foundation.swatches.slice(0, 4).map((hex, idx) => (
            <span
              key={`${foundation.slug}-swatch-${idx}`}
              className="h-4 w-3.5 first:rounded-l-[4px] last:rounded-r-[4px] border border-black/10"
              style={{ backgroundColor: hex }}
            />
          ))}
        </span>
      </div>
    </button>
  );
}
