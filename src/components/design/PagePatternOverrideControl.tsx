"use client";

import { Layers } from "lucide-react";
import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  resolvePatternSwatchBackground,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignPagePatternEntry,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface PagePatternOverrideControlProps {
  uiStyle: DesignUiStyleSlug;
  defaultPattern: string;
  defaultTone: DesignBackgroundPatternTone;
  colorMode?: DesignColorMode;
  patternCombo?: readonly DesignPagePatternEntry[];
  override?: DesignPagePatternEntry | null;
  disabled?: boolean;
  onChange: (next: DesignPagePatternEntry | null) => void;
  className?: string;
}

export function PagePatternOverrideControl({
  uiStyle,
  defaultPattern,
  defaultTone,
  colorMode = "light",
  patternCombo = [],
  override = null,
  disabled = false,
  onChange,
  className,
}: PagePatternOverrideControlProps) {
  const styleDef = resolveDesignUiStyleBySlug(uiStyle);
  const defaultPat = resolveDesignUiStylePattern(uiStyle, defaultPattern);
  const effectiveEntry: DesignPagePatternEntry = override ?? {
    pattern: defaultPat.id,
    tone: defaultTone,
  };
  const effectivePat = resolveDesignUiStylePattern(uiStyle, effectiveEntry.pattern);
  const effectiveTone = effectiveEntry.tone;
  const isNonePattern: boolean = effectivePat.id === "none";
  const toneDisabled: boolean = disabled || isNonePattern;
  const isCustom = override !== null;
  const swatchBg = resolvePatternSwatchBackground(
    uiStyle,
    effectivePat,
    effectiveTone,
    colorMode,
  );

  return (
    <div className={cn("space-y-2 text-xs", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/20"
            style={{ background: swatchBg }}
          />
          <Layers className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
          <span className="font-medium text-foreground truncate">
            {isNonePattern
              ? effectivePat.label
              : `${effectivePat.label} (${effectiveTone === "colored" ? "Berwarna" : "Netral"})`}
          </span>
          {!isCustom && (
            <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted">
              Default proyek
            </span>
          )}
        </div>

        {isCustom && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className="min-h-[44px] sm:min-h-[26px] rounded-[6px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted hover:text-foreground hover:border-accent/50 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            Ikuti default ({defaultPat.label})
          </button>
        )}
      </div>

      {patternCombo.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-medium text-muted mr-0.5">
            Kombinasi proyek:
          </span>
          {patternCombo.map((comboItem) => {
            const cPat = resolveDesignUiStylePattern(uiStyle, comboItem.pattern);
            const activeCombo =
              isCustom &&
              cPat.id === effectivePat.id &&
              comboItem.tone === effectiveTone;
            const cBg = resolvePatternSwatchBackground(
              uiStyle,
              cPat,
              comboItem.tone,
              colorMode,
            );
            return (
              <button
                key={`${comboItem.pattern}-${comboItem.tone}`}
                type="button"
                disabled={disabled}
                aria-pressed={activeCombo}
                onClick={() =>
                  onChange({ pattern: cPat.id, tone: comboItem.tone })
                }
                className={cn(
                  "inline-flex min-h-[44px] sm:min-h-[26px] items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent",
                  activeCombo
                    ? "border-accent bg-accent/15 text-foreground font-semibold"
                    : "border-border bg-surface text-muted hover:text-foreground hover:border-accent/40",
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px] border border-black/15"
                  style={{ background: cBg }}
                />
                <span>
                  {cPat.label} · {comboItem.tone === "colored" ? "Berwarna" : "Netral"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <select
          aria-label="Pilih pola latar halaman"
          disabled={disabled}
          value={effectivePat.id}
          onChange={(e) => {
            const nextPatternId = e.target.value;
            onChange({
              pattern: nextPatternId,
              tone: nextPatternId === "none" ? "neutral" : effectiveTone,
            });
          }}
          className="min-h-[44px] sm:min-h-[30px] flex-1 min-w-[150px] rounded-[7px] border border-border bg-surface px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
        >
          {styleDef.patterns.map((pat) => (
            <option key={pat.id} value={pat.id}>
              {pat.label}
            </option>
          ))}
        </select>

        <div
          role="group"
          aria-label="Mode warna pola halaman"
          className="inline-flex items-center gap-0.5 rounded-[7px] border border-border bg-surface p-0.5"
        >
          {(["neutral", "colored"] as const).map((toneOption) => {
            const selected = effectiveTone === toneOption;
            return (
              <button
                key={toneOption}
                type="button"
                disabled={toneDisabled}
                title={
                  isNonePattern
                    ? "Pilih pola selain Polos / Bawaan untuk mengatur mode warna"
                    : undefined
                }
                aria-pressed={selected}
                onClick={() => {
                  if (toneDisabled || selected) return;
                  onChange({ pattern: effectivePat.id, tone: toneOption });
                }}
                className={cn(
                  "min-h-[44px] sm:min-h-[26px] rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent",
                  selected
                    ? "bg-accent text-accent-foreground"
                    : "text-muted hover:text-foreground",
                )}
              >
                {toneOption === "colored" ? "Berwarna" : "Netral"}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
