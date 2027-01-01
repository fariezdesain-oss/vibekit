"use client";

import { Layers, Moon, Palette, Search, SlidersHorizontal, Sun, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackgroundPatternPicker } from "@/components/design/BackgroundPatternPicker";
import { FoundationCard } from "@/components/design/FoundationCard";
import { StyleShowcaseStage } from "@/components/design/StyleShowcaseStage";
import { UiStylePicker } from "@/components/design/UiStylePicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  DESIGN_UI_STYLES,
  formatDesignUiStyleDisplayName,
  isCustomDesignUiStyle,
  resolveDesignUiStylePattern,
  type DesignUiStyleDefinition,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignEffectLevel,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

export type DesignPickerMode = "foundation" | "style" | "customize";

interface DesignPickerModalProps {
  mode: DesignPickerMode;
  onChangeMode: (mode: DesignPickerMode) => void;
  onClose: () => void;
  foundations: DesignFoundationSeed[];
  foundationSlug: string | null;
  onSelectFoundation: (slug: string | null) => void;
  uiStyle: DesignUiStyleSelection;
  onSelectStyle: (slug: DesignUiStyleSelection) => void;
  primaryOverride: string;
  onChangePrimaryOverride: (hex: string) => void;
  radiusPreset: DesignRadiusPreset;
  onChangeRadiusPreset: (preset: DesignRadiusPreset) => void;
  effectLevel?: DesignEffectLevel;
  onChangeEffectLevel?: (level: DesignEffectLevel) => void;
  colorMode?: DesignColorMode;
  onChangeColorMode?: (mode: DesignColorMode) => void;
  backgroundPattern?: string;
  onChangeBackgroundPattern?: (patternId: string) => void;
  backgroundPatternTone?: DesignBackgroundPatternTone;
  onChangeBackgroundPatternTone?: (tone: DesignBackgroundPatternTone) => void;
  backgroundPatternCombo?: DesignPagePatternEntry[];
  onChangeBackgroundPatternCombo?: (combo: DesignPagePatternEntry[]) => void;
  activeFoundation: DesignFoundationSeed | null;
  activeStyle: DesignUiStyleDefinition;
  previewTokens: DesignTokens;
  platform?: DesignPlatform;
}

const RADIUS_OPTIONS: Array<{ value: DesignRadiusPreset; label: string }> = [
  { value: "sharp", label: "Tajam" },
  { value: "medium", label: "Sedang" },
  { value: "round", label: "Bulat" },
];

const EFFECT_LEVEL_OPTIONS: Array<{
  value: DesignEffectLevel;
  label: string;
  hint: string;
}> = [
  { value: "calm", label: "Tenang", hint: "Cocok untuk halaman tabel & CRUD padat" },
  { value: "balanced", label: "Seimbang", hint: "Standar profesional sesuai gaya" },
  { value: "expressive", label: "Ekspresif", hint: "Lebih hidup untuk landing & onboarding" },
];

const COLOR_MODE_OPTIONS: Array<{
  value: DesignColorMode;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Terang", icon: Sun },
  { value: "dark", label: "Gelap", icon: Moon },
];

const MODAL_TABS: Array<{
  id: DesignPickerMode;
  label: string;
  icon: typeof Palette;
}> = [
  { id: "foundation", label: "Palet Warna (Opsional)", icon: Palette },
  { id: "style", label: `Gaya UI/UX (${DESIGN_UI_STYLES.length})`, icon: Layers },
  { id: "customize", label: "Pratinjau & Kustomisasi", icon: SlidersHorizontal },
];

export function DesignPickerModal({
  mode,
  onChangeMode,
  onClose,
  foundations,
  foundationSlug,
  onSelectFoundation,
  uiStyle,
  onSelectStyle,
  primaryOverride,
  onChangePrimaryOverride,
  radiusPreset,
  onChangeRadiusPreset,
  effectLevel = "balanced",
  onChangeEffectLevel,
  colorMode,
  onChangeColorMode,
  backgroundPattern = "none",
  onChangeBackgroundPattern,
  backgroundPatternTone = "neutral",
  onChangeBackgroundPatternTone,
  backgroundPatternCombo,
  onChangeBackgroundPatternCombo,
  activeFoundation,
  activeStyle,
  previewTokens,
  platform = "web",
}: DesignPickerModalProps) {
  const brandFoundations = useMemo(
    () => foundations.filter((f) => f.category === "brand"),
    [foundations],
  );
  const classicFoundations = useMemo(
    () => foundations.filter((f) => f.category === "classic"),
    [foundations],
  );

  const [foundationTab, setFoundationTab] = useState<"brand" | "classic">(
    activeFoundation?.category === "classic" && classicFoundations.length > 0
      ? "classic"
      : "brand",
  );
  const [foundationQuery, setFoundationQuery] = useState("");
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const rafId = window.requestAnimationFrame(() => {
      const el = dialogRef.current;
      if (!el) return;
      const focusables = getDialogFocusableElements(el);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        el.focus();
      }
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus();
    };
  }, [onClose]);

  const visibleFoundations = useMemo(() => {
    const base =
      foundationTab === "brand" && brandFoundations.length > 0
        ? brandFoundations
        : classicFoundations.length > 0
          ? classicFoundations
          : foundations;
    const q = foundationQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.fontDisplayName.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    );
  }, [
    foundationTab,
    brandFoundations,
    classicFoundations,
    foundations,
    foundationQuery,
  ]);

  const trimmedPrimary = primaryOverride.trim();
  const isValidCustomPrimary =
    trimmedPrimary === "" || /^#[0-9a-fA-F]{6}$/.test(trimmedPrimary);
  const colorPickerValue = /^#[0-9a-fA-F]{6}$/.test(trimmedPrimary)
    ? trimmedPrimary
    : previewTokens.color.primary;
  const isCustomStyle = isCustomDesignUiStyle(uiStyle);
  const activePattern = resolveDesignUiStylePattern(
    uiStyle,
    isCustomStyle ? "none" : backgroundPattern,
  );
  const effectiveColorMode: DesignColorMode = colorMode ?? previewTokens.mode;
  const paletteLabel = activeFoundation
    ? activeFoundation.name
    : isCustomStyle
      ? "Bebas (Ikuti Referensi)"
      : "Warna Asli Gaya";
  const styleLabel = formatDesignUiStyleDisplayName(uiStyle);
  const fontDisplayLabel = isCustomStyle
    ? "Plus Jakarta Sans"
    : activeStyle.fontDisplayName;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="design-picker-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-4"
    >
      <Card className="flex w-full max-w-6xl max-h-[90dvh] flex-col overflow-hidden p-3.5 sm:p-6">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border pb-3">
          <div className="min-w-0">
            <h2
              id="design-picker-modal-title"
              className="text-base sm:text-lg font-bold text-foreground"
            >
              Atur Palet Warna, Gaya UI/UX &amp; Pola Latar
            </h2>
            <p className="mt-0.5 text-xs text-muted truncate">
              Paduan aktif:{" "}
              <strong className="text-foreground">{styleLabel}</strong> ·{" "}
              <strong className="text-foreground">{paletteLabel}</strong>
              {!isCustomStyle && (
                <>
                  {" "}
                  · Latar:{" "}
                  <strong className="text-foreground">
                    {activePattern.label}
                    {activePattern.id !== "none"
                      ? ` (${backgroundPatternTone === "colored" ? "Berwarna" : "Netral"})`
                      : ""}
                  </strong>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pengaturan desain"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Bagian pengaturan desain"
          className="mt-3 flex shrink-0 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible gap-1.5 border-b border-border/70 pb-3"
        >
          {MODAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeMode(tab.id)}
                className={cn(
                  "inline-flex shrink-0 min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                  active
                    ? "border-accent bg-accent/15 text-foreground font-semibold"
                    : "border-border bg-background text-muted hover:text-foreground hover:border-accent/40",
                )}
              >
                <Icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 min-h-0 flex-1 overflow-y-auto overscroll-contain overflow-x-hidden pr-0.5 space-y-4">
          {mode === "foundation" && (
            <div className="space-y-3">
              <button
                type="button"
                aria-pressed={foundationSlug === null}
                onClick={() => onSelectFoundation(null)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-[10px] border p-3 text-left transition-colors cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-accent",
                  foundationSlug === null
                    ? "border-accent bg-accent/15 text-foreground"
                    : "border-border bg-background text-muted hover:border-accent/40 hover:text-foreground",
                )}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    {isCustomStyle
                      ? "Gunakan Palet Bebas dari Referensi (Tanpa Palet Preset)"
                      : "Gunakan Warna Asli Gaya (Tanpa Palet Kustom)"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {isCustomStyle
                      ? "Agent membaca warna dari gambar palet atau arahan yang Anda lampirkan dan menyimpannya ke token proyek."
                      : `Memakai skema warna & tipografi autentik bawaan ${activeStyle.number}. ${activeStyle.name}.`}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1" aria-hidden="true">
                  {(isCustomStyle
                    ? [
                        previewTokens.color.bg,
                        previewTokens.color.surface,
                        previewTokens.color.primary,
                        previewTokens.color.accent,
                      ]
                    : activeStyle.swatches.slice(0, 4)
                  ).map((hex, idx) => (
                    <span
                      key={`${uiStyle}-native-swatch-${idx}`}
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              </button>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="tablist"
                  aria-label="Kategori Palet Warna"
                  className="inline-flex rounded-[10px] border border-border bg-background p-1 self-start"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={foundationTab === "brand"}
                    onClick={() => setFoundationTab("brand")}
                    className={cn(
                      "min-h-[44px] sm:min-h-[36px] rounded-[8px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                      foundationTab === "brand"
                        ? "bg-surface text-foreground shadow-sm border border-border font-semibold"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    Palet Brand ({brandFoundations.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={foundationTab === "classic"}
                    onClick={() => setFoundationTab("classic")}
                    className={cn(
                      "min-h-[44px] sm:min-h-[36px] rounded-[8px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                      foundationTab === "classic"
                        ? "bg-surface text-foreground shadow-sm border border-border font-semibold"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    Palet Klasik ({classicFoundations.length})
                  </button>
                </div>

                <div className="relative sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={foundationQuery}
                    onChange={(e) => setFoundationQuery(e.target.value)}
                    placeholder="Cari palet warna..."
                    aria-label="Cari palet warna"
                    className="min-h-[44px] sm:min-h-[38px] w-full rounded-[10px] border border-border bg-background pl-8 pr-3 py-1 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
                  />
                </div>
              </div>

              {visibleFoundations.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted">
                  Tidak ada palet warna yang cocok dengan kata kunci &ldquo;{foundationQuery}&rdquo;.
                </p>
              ) : (
                <div className="space-y-1">
                  {visibleFoundations.map((f) => (
                    <FoundationCard
                      key={f.slug}
                      foundation={f}
                      selected={foundationSlug === f.slug}
                      onSelect={() => onSelectFoundation(f.slug)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {mode === "style" && (
            <UiStylePicker
              value={uiStyle}
              onChange={onSelectStyle}
              foundation={activeFoundation}
              tokens={previewTokens}
              platform={platform}
              effectLevel={effectLevel}
              radiusPreset={radiusPreset}
              backgroundPattern={backgroundPattern}
              onChangeBackgroundPattern={onChangeBackgroundPattern}
              backgroundPatternTone={backgroundPatternTone}
              onChangeBackgroundPatternTone={onChangeBackgroundPatternTone}
              hasPrimaryOverride={/^#[0-9a-fA-F]{6}$/.test(trimmedPrimary)}
            />
          )}

          {mode === "customize" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 rounded-[12px] border border-border bg-background p-3.5 sm:p-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="design-primary-override"
                    className="block text-xs font-medium text-foreground"
                  >
                    Warna Utama Kustom (Hex opsional)
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pemilih warna utama"
                      value={colorPickerValue}
                      onChange={(e) => onChangePrimaryOverride(e.target.value.toUpperCase())}
                      className="h-11 w-11 sm:h-10 sm:w-11 shrink-0 rounded-[8px] border border-border bg-surface p-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    />
                    <Input
                      id="design-primary-override"
                      placeholder="#2563EB (kosongkan untuk bawaan gaya/palet)"
                      value={primaryOverride}
                      onChange={(e) => onChangePrimaryOverride(e.target.value)}
                      className="min-h-[44px] sm:min-h-[40px] flex-1 min-w-0"
                    />
                    {primaryOverride.trim() !== "" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onChangePrimaryOverride("")}
                        className="min-h-[44px] sm:min-h-[36px]"
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                  {!isValidCustomPrimary ? (
                    <p className="text-[11px] text-danger">
                      Format warna harus hex 6 digit, misalnya #2563EB.
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted">
                      Perubahan hex memperbarui sampel langsung dan server memeriksa kontras teks &gt;= 4.5:1.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-foreground">
                    Kebulatan Sudut
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {RADIUS_OPTIONS.map((opt) => {
                      const active = radiusPreset === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onChangeRadiusPreset(opt.value)}
                          className={cn(
                            "min-h-[44px] sm:min-h-[38px] rounded-[10px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                            active
                              ? "border-accent bg-accent/15 text-foreground font-semibold"
                              : "border-border bg-surface text-muted hover:text-foreground",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {onChangeColorMode && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <span className="block text-xs font-medium text-foreground">
                      Mode Tampilan (Terang / Gelap)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {COLOR_MODE_OPTIONS.map((opt) => {
                        const active = effectiveColorMode === opt.value;
                        const ModeIcon = opt.icon;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChangeColorMode(opt.value)}
                            className={cn(
                              "inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-[10px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                              active
                                ? "border-accent bg-accent/15 text-foreground font-semibold"
                                : "border-border bg-surface text-muted hover:text-foreground",
                            )}
                          >
                            <ModeIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {onChangeEffectLevel && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <span className="block text-xs font-medium text-foreground">
                      Intensitas Efek &amp; Gerak
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {EFFECT_LEVEL_OPTIONS.map((opt) => {
                        const active = effectLevel === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChangeEffectLevel(opt.value)}
                            className={cn(
                              "min-h-[44px] sm:min-h-[38px] rounded-[10px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                              active
                                ? "border-accent bg-accent/15 text-foreground font-semibold"
                                : "border-border bg-surface text-muted hover:text-foreground",
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-muted">
                      {EFFECT_LEVEL_OPTIONS.find((o) => o.value === effectLevel)?.hint}
                    </p>
                  </div>
                )}

                {!isCustomStyle && onChangeBackgroundPattern && (
                  <div className="sm:col-span-2">
                    <BackgroundPatternPicker
                      uiStyle={uiStyle}
                      value={backgroundPattern}
                      onChange={onChangeBackgroundPattern}
                      tone={backgroundPatternTone}
                      onChangeTone={onChangeBackgroundPatternTone}
                      colorMode={effectiveColorMode}
                      combo={backgroundPatternCombo}
                      onChangeCombo={onChangeBackgroundPatternCombo}
                    />
                  </div>
                )}
              </div>

              {!isCustomStyle && (
                <StyleShowcaseStage
                  slug={activeStyle.slug}
                  onChangeStyle={onSelectStyle}
                  foundation={activeFoundation}
                  tokens={previewTokens}
                  platform={platform}
                  effectLevel={effectLevel}
                  radiusPreset={radiusPreset}
                  backgroundPattern={backgroundPattern}
                  onChangeBackgroundPattern={onChangeBackgroundPattern}
                  backgroundPatternTone={backgroundPatternTone}
                  onChangeBackgroundPatternTone={onChangeBackgroundPatternTone}
                  hasPrimaryOverride={/^#[0-9a-fA-F]{6}$/.test(trimmedPrimary)}
                />
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border pt-3 pb-[env(safe-area-inset-bottom)] sm:pb-0">
          <span className="text-xs text-muted">
            {styleLabel} · {paletteLabel} ({fontDisplayLabel})
            {!isCustomStyle && (
              <>
                {" "}
                · Latar: {activePattern.label}
                {activePattern.id !== "none"
                  ? ` (${backgroundPatternTone === "colored" ? "Berwarna" : "Netral"})`
                  : ""}
              </>
            )}
          </span>
          <Button
            size="sm"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[36px]"
          >
            Selesai
          </Button>
        </div>
      </Card>
    </div>
  );
}
