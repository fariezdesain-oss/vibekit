"use client";

import { Moon, Sun } from "lucide-react";
import { BackgroundPatternPicker } from "@/components/design/BackgroundPatternPicker";
import { FoundationCard } from "@/components/design/FoundationCard";
import {
  formatSandboxDepsInput,
  OpenSandboxToggleCard,
} from "@/components/design/OpenSandboxToggleCard";
import { PluginPicker } from "@/components/design/PluginPicker";
import { UiStylePicker } from "@/components/design/UiStylePicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  DESIGN_UI_STYLES,
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignPluginId,
  DesignSandboxMode,
  DesignTokensOverride,
} from "@/lib/schemas/design";

interface DesignSetupEditorModalProps {
  mode: "setup" | "theme";
  platform: DesignPlatform;
  uiStyle: DesignUiStyleSelection;
  foundations: readonly DesignFoundationSeed[];
  tokensOverride: DesignTokensOverride | null;
  catalogFontsHref: string | null;
  busy: boolean;
  overriddenPageCount: number;
  draftFoundationSlug: string | null;
  draftUiStyle: DesignUiStyleSelection;
  draftBackgroundPatternId: string;
  draftBackgroundPatternTone: DesignBackgroundPatternTone;
  draftPatternCombo: DesignPagePatternEntry[];
  draftColorMode: DesignColorMode;
  draftEnabledPlugins?: DesignPluginId[];
  draftSandboxMode?: DesignSandboxMode;
  draftSandboxDepsText?: string;
  draftFoundation: DesignFoundationSeed | null;
  draftPreviewTokens: DesignTokens;
  isDraftCustomStyle: boolean;
  onChangeDraftFoundationSlug: (slug: string | null) => void;
  onSelectDraftStyle: (nextStyle: DesignUiStyleSelection) => void;
  onChangeDraftBackgroundPattern: (pattern: string) => void;
  onChangeDraftBackgroundPatternTone: (tone: DesignBackgroundPatternTone) => void;
  onChangeDraftPatternCombo: (combo: DesignPagePatternEntry[]) => void;
  onChangeDraftColorMode: (mode: DesignColorMode) => void;
  onChangeDraftEnabledPlugins?: (plugins: DesignPluginId[]) => void;
  onChangeDraftSandboxMode?: (mode: DesignSandboxMode) => void;
  onChangeDraftSandboxDepsText?: (depsText: string) => void;
  onCancel: () => void;
  onSave: () => void;
}

export function DesignSetupEditorModal({
  mode,
  platform,
  uiStyle,
  foundations,
  tokensOverride,
  catalogFontsHref,
  busy,
  overriddenPageCount,
  draftFoundationSlug,
  draftUiStyle,
  draftBackgroundPatternId,
  draftBackgroundPatternTone,
  draftPatternCombo,
  draftColorMode,
  draftEnabledPlugins = [],
  draftSandboxMode = "standard",
  draftSandboxDepsText = formatSandboxDepsInput(tokensOverride?.sandboxDependencies),
  draftFoundation,
  draftPreviewTokens,
  isDraftCustomStyle,
  onChangeDraftFoundationSlug,
  onSelectDraftStyle,
  onChangeDraftBackgroundPattern,
  onChangeDraftBackgroundPatternTone,
  onChangeDraftPatternCombo,
  onChangeDraftColorMode,
  onChangeDraftEnabledPlugins,
  onChangeDraftSandboxMode,
  onChangeDraftSandboxDepsText,
  onCancel,
  onSave,
}: DesignSetupEditorModalProps) {
  const isThemeMode = mode === "theme";
  const effectiveStyle = isThemeMode ? uiStyle : draftUiStyle;
  const isEffectiveCustomStyle = isThemeMode
    ? isCustomDesignUiStyle(uiStyle)
    : isDraftCustomStyle;

  const headingTitle = isThemeMode
    ? isEffectiveCustomStyle
      ? "Ubah Palet Warna & Mode Tema Proyek"
      : "Ubah Palet Warna, Mode & Pola Latar Proyek"
    : "Ubah Palet Warna, Gaya UI/UX & Pola Latar (Sebelum Halaman Pertama Dibuat)";

  const headingDescription = isThemeMode
    ? `Platform dan Gaya UI/UX tetap terkunci setelah halaman pertama dibuat agar markup tidak rusak, namun Palet Warna dan Mode Terang/Gelap dapat diubah langsung untuk seluruh Canvas, Acuan Gaya Desain, dan DESIGN.md.${
        overriddenPageCount > 0 && !isEffectiveCustomStyle
          ? ` (${overriddenPageCount} halaman memakai pola khusus per-halaman dan tidak ikut pola proyek.)`
          : ""
      }`
    : "Perubahan otomatis memperbarui token desain & DESIGN.md sebelum AI agent merancang halaman.";

  return (
    <Card className="p-4 space-y-4 border-accent/40 bg-surface">
      {catalogFontsHref && <link rel="stylesheet" href={catalogFontsHref} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {headingTitle}
          </h2>
          <p className="text-xs text-muted">{headingDescription}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
            Batal
          </Button>
          <Button variant="primary" size="sm" disabled={busy} onClick={onSave}>
            {busy ? "Menyimpan..." : isThemeMode ? "Simpan Tema" : "Simpan Perubahan"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">
            Palet Warna Opsional ({foundations.length} Pilihan)
          </h3>
          <button
            type="button"
            aria-pressed={draftFoundationSlug === null}
            onClick={() => {
              onChangeDraftFoundationSlug(null);
              onChangeDraftColorMode(
                isEffectiveCustomStyle
                  ? (tokensOverride?.customPalette?.mode ?? "light")
                  : resolveDesignUiStyleBySlug(effectiveStyle).nativeTokens.mode,
              );
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-left text-xs transition-colors cursor-pointer min-h-[44px] ${
              draftFoundationSlug === null
                ? "border-accent bg-accent/15 text-foreground font-semibold"
                : "border-border bg-background text-muted hover:text-foreground hover:border-accent/40"
            }`}
          >
            <span>
              {isEffectiveCustomStyle
                ? "Gunakan Palet Bebas / Referensi (Tanpa Palet Preset)"
                : "Gunakan Warna Asli Gaya (Tanpa Palet Kustom)"}
            </span>
            <span className="text-[11px] opacity-75">Bawaan</span>
          </button>
          <div className="max-h-[280px] overflow-y-auto rounded-[12px] border border-border bg-background p-2 space-y-1">
            {foundations.map((f) => (
              <FoundationCard
                key={f.slug}
                foundation={f}
                selected={draftFoundationSlug === f.slug}
                onSelect={() => {
                  onChangeDraftFoundationSlug(f.slug);
                  onChangeDraftColorMode(f.tokens.mode);
                }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground">
              {isThemeMode
                ? "Mode Tampilan"
                : `Gaya UI/UX (${DESIGN_UI_STYLES.length} Pilihan)`}
            </h3>
            <div
              role="group"
              aria-label="Mode tampilan terang atau gelap"
              className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-background p-0.5"
            >
              {(
                [
                  { value: "light", label: "Terang", Icon: Sun },
                  { value: "dark", label: "Gelap", Icon: Moon },
                ] as const
              ).map(({ value, label, Icon }) => {
                const active = draftColorMode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeDraftColorMode(value)}
                    className={`inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-accent text-accent-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {!isThemeMode && (
            <UiStylePicker
              value={draftUiStyle}
              onChange={onSelectDraftStyle}
              foundation={draftFoundation}
              tokens={draftPreviewTokens}
              platform={platform}
              effectLevel={tokensOverride?.effectLevel}
              radiusPreset={tokensOverride?.radiusPreset}
              backgroundPattern={draftBackgroundPatternId}
              onChangeBackgroundPattern={onChangeDraftBackgroundPattern}
              backgroundPatternTone={draftBackgroundPatternTone}
              onChangeBackgroundPatternTone={onChangeDraftBackgroundPatternTone}
              hasPrimaryOverride={Boolean(tokensOverride?.primary)}
            />
          )}

          {!isCustomDesignUiStyle(effectiveStyle) && (
            <BackgroundPatternPicker
              uiStyle={effectiveStyle}
              value={draftBackgroundPatternId}
              onChange={onChangeDraftBackgroundPattern}
              tone={draftBackgroundPatternTone}
              onChangeTone={onChangeDraftBackgroundPatternTone}
              combo={draftPatternCombo}
              onChangeCombo={onChangeDraftPatternCombo}
              colorMode={draftColorMode}
            />
          )}

          {isEffectiveCustomStyle && onChangeDraftEnabledPlugins && (
            <PluginPicker
              value={draftEnabledPlugins}
              onChange={onChangeDraftEnabledPlugins}
              disabled={busy}
              compact
            />
          )}
          {isEffectiveCustomStyle &&
            onChangeDraftSandboxMode &&
            onChangeDraftSandboxDepsText && (
              <OpenSandboxToggleCard
                mode={draftSandboxMode}
                depsText={draftSandboxDepsText}
                disabled={busy}
                onChangeMode={onChangeDraftSandboxMode}
                onChangeDepsText={onChangeDraftSandboxDepsText}
              />
            )}
        </div>
      </div>
    </Card>
  );
}
