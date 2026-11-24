"use client";

import { Plus, X } from "lucide-react";
import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  resolvePatternSwatchBackground,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import {
  MAX_DESIGN_PATTERN_COMBO,
  type DesignBackgroundPatternTone,
  type DesignColorMode,
  type DesignPagePatternEntry,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface BackgroundPatternPickerProps {
  uiStyle: DesignUiStyleSlug;
  value: string;
  onChange: (patternId: string) => void;
  tone?: DesignBackgroundPatternTone;
  onChangeTone?: (tone: DesignBackgroundPatternTone) => void;
  colorMode?: DesignColorMode;
  combo?: DesignPagePatternEntry[];
  onChangeCombo?: (next: DesignPagePatternEntry[]) => void;
  compact?: boolean;
  className?: string;
}

const TONE_OPTIONS: Array<{
  value: DesignBackgroundPatternTone;
  label: string;
  hint: string;
}> = [
  {
    value: "neutral",
    label: "Netral",
    hint: "Halus mengikuti warna latar proyek (aman untuk tabel & form padat)",
  },
  {
    value: "colored",
    label: "Berwarna",
    hint: "Warna latar ekspresif autentik bawaan kit",
  },
];

export function BackgroundPatternPicker({
  uiStyle,
  value,
  onChange,
  tone = "neutral",
  onChangeTone,
  colorMode = "light",
  combo,
  onChangeCombo,
  compact = false,
  className,
}: BackgroundPatternPickerProps) {
  const styleDef = resolveDesignUiStyleBySlug(uiStyle);
  const activePattern = resolveDesignUiStylePattern(uiStyle, value);

  const alreadyInCombo = Boolean(
    combo?.some(
      (item) => item.pattern === activePattern.id && item.tone === tone,
    ),
  );
  const comboAtLimit = (combo?.length ?? 0) >= MAX_DESIGN_PATTERN_COMBO;

  function handleAddCombo() {
    if (!onChangeCombo || alreadyInCombo || comboAtLimit) return;
    onChangeCombo([
      ...(combo ?? []),
      { pattern: activePattern.id, tone },
    ]);
  }

  function handleRemoveCombo(entry: DesignPagePatternEntry) {
    if (!onChangeCombo || !combo) return;
    onChangeCombo(
      combo.filter(
        (item) => !(item.pattern === entry.pattern && item.tone === entry.tone),
      ),
    );
  }

  return (
    <div
      className={cn(
        "space-y-2 rounded-[10px] border border-border bg-background/80 p-2.5 sm:p-3",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-medium text-foreground">
            {compact ? "Pola Latar Kit" : "Pola Latar Belakang (Bawaan Kit)"}
          </span>
          {!compact && (
            <p className="mt-0.5 text-[11px] text-muted">
              {activePattern.description}
            </p>
          )}
        </div>

        {onChangeTone && (
          <div
            role="group"
            aria-label="Mode warna pola latar"
            className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-surface p-0.5"
          >
            {TONE_OPTIONS.map((opt) => {
              const selected = tone === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  title={opt.hint}
                  onClick={() => onChangeTone(opt.value)}
                  className={cn(
                    "min-h-[44px] sm:min-h-[28px] rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                    selected
                      ? "bg-accent text-accent-foreground shadow-xs"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div
        role="group"
        aria-label="Pilihan pola latar belakang"
        className="flex flex-wrap items-center gap-1.5"
      >
        {styleDef.patterns.map((pattern) => {
          const isSelected = pattern.id === activePattern.id;
          const swatchBg = resolvePatternSwatchBackground(
            uiStyle,
            pattern,
            tone,
            colorMode,
          );

          return (
            <button
              key={pattern.id}
              type="button"
              aria-pressed={isSelected}
              title={pattern.description}
              onClick={() => onChange(pattern.id)}
              className={cn(
                "inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-2 rounded-[8px] border px-2.5 py-1 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                isSelected
                  ? "border-accent bg-accent/15 text-foreground font-semibold"
                  : "border-border bg-surface text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rounded-[4px] border border-black/15"
                style={{ background: swatchBg }}
              />
              <span className="truncate max-w-[140px]">{pattern.label}</span>
            </button>
          );
        })}
      </div>

      {onChangeCombo && (
        <div className="space-y-1.5 border-t border-border/60 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-muted">
              Kombinasi Pola Proyek ({combo?.length ?? 0}/{MAX_DESIGN_PATTERN_COMBO})
            </span>
            <button
              type="button"
              disabled={alreadyInCombo || comboAtLimit}
              onClick={handleAddCombo}
              className="inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 rounded-[7px] border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-accent/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Plus className="h-3 w-3 text-accent" aria-hidden="true" />
              <span>
                {alreadyInCombo
                  ? "Sudah di kombinasi"
                  : comboAtLimit
                    ? "Maksimal 6 kombinasi"
                    : `Simpan "${activePattern.label} · ${tone === "colored" ? "Berwarna" : "Netral"}"`}
              </span>
            </button>
          </div>

          {combo && combo.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {combo.map((entry) => {
                const pat = resolveDesignUiStylePattern(uiStyle, entry.pattern);
                const swatchBg =
                  entry.tone === "colored"
                    ? pat.coloredPreviewBackground
                    : pat.neutralPreviewBackground;
                const isActivePair =
                  pat.id === activePattern.id && entry.tone === tone;

                return (
                  <div
                    key={`${entry.pattern}-${entry.tone}`}
                    className={cn(
                      "inline-flex items-center rounded-[7px] border text-[11px] overflow-hidden",
                      isActivePair
                        ? "border-accent bg-accent/10 text-foreground"
                        : "border-border bg-surface text-foreground",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChange(pat.id);
                        onChangeTone?.(entry.tone);
                      }}
                      title="Terapkan kombinasi pola ini ke pratinjau"
                      className="inline-flex min-h-[44px] sm:min-h-[26px] items-center gap-1.5 px-2 py-0.5 hover:bg-surface-elevated cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 shrink-0 rounded-[3px] border border-black/15"
                        style={{ background: swatchBg }}
                      />
                      <span className="font-medium">{pat.label}</span>
                      <span className="text-muted">
                        ({entry.tone === "colored" ? "Berwarna" : "Netral"})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveCombo(entry)}
                      aria-label={`Hapus kombinasi ${pat.label} ${entry.tone === "colored" ? "Berwarna" : "Netral"}`}
                      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[26px] sm:min-w-[26px] items-center justify-center border-l border-border text-muted hover:text-danger hover:bg-danger/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
