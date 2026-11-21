"use client";

import { Layers, Palette, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FoundationCard } from "@/components/design/FoundationCard";
import { UiStylePicker } from "@/components/design/UiStylePicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DesignFoundationSeed } from "@/design/foundations/catalog";
import type {
  DesignUiStyleDefinition,
  DesignUiStyleSlug,
} from "@/design/styles/catalog";
import type { DesignTokens } from "@/design/foundations/catalog";
import type { DesignRadiusPreset } from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

export type DesignPickerMode = "foundation" | "style" | "customize";

interface DesignPickerModalProps {
  mode: DesignPickerMode;
  onChangeMode: (mode: DesignPickerMode) => void;
  onClose: () => void;
  foundations: DesignFoundationSeed[];
  foundationSlug: string;
  onSelectFoundation: (slug: string) => void;
  uiStyle: DesignUiStyleSlug;
  onSelectStyle: (slug: DesignUiStyleSlug) => void;
  primaryOverride: string;
  onChangePrimaryOverride: (hex: string) => void;
  radiusPreset: DesignRadiusPreset;
  onChangeRadiusPreset: (preset: DesignRadiusPreset) => void;
  activeFoundation: DesignFoundationSeed;
  activeStyle: DesignUiStyleDefinition;
  previewTokens: DesignTokens;
  isTranslucentStyle: boolean;
}

const RADIUS_OPTIONS: Array<{ value: DesignRadiusPreset; label: string }> = [
  { value: "sharp", label: "Tajam" },
  { value: "medium", label: "Sedang" },
  { value: "round", label: "Bulat" },
];

const MODAL_TABS: Array<{
  id: DesignPickerMode;
  label: string;
  icon: typeof Palette;
}> = [
  { id: "foundation", label: "Fondasi", icon: Palette },
  { id: "style", label: "Gaya UI/UX (34)", icon: Layers },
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
  activeFoundation,
  activeStyle,
  previewTokens,
  isTranslucentStyle,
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
    activeFoundation.category === "classic" && classicFoundations.length > 0
      ? "classic"
      : "brand",
  );
  const [foundationQuery, setFoundationQuery] = useState("");
  const [previewClicked, setPreviewClicked] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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

  return (
    <div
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
      <Card className="flex w-full max-w-4xl max-h-[88vh] flex-col overflow-hidden p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2
              id="design-picker-modal-title"
              className="text-base sm:text-lg font-bold text-foreground"
            >
              Atur Fondasi & Gaya Desain
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Paduan aktif: <strong className="text-foreground">{activeFoundation.name}</strong> x{" "}
              <strong className="text-foreground">
                {activeStyle.number}. {activeStyle.name}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pengaturan desain"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Bagian pengaturan desain"
          className="mt-3 flex flex-wrap gap-1.5 border-b border-border/70 pb-3"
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
                  "inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent",
                  active
                    ? "border-accent bg-accent/15 text-foreground"
                    : "border-border bg-background text-muted hover:text-foreground hover:border-accent/40",
                )}
              >
                <Icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-4">
          {mode === "foundation" && (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="tablist"
                  aria-label="Kategori Foundation"
                  className="inline-flex rounded-[10px] border border-border bg-background p-1 self-start"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={foundationTab === "brand"}
                    onClick={() => setFoundationTab("brand")}
                    className={cn(
                      "min-h-[36px] rounded-[8px] px-3 py-1 text-xs font-medium transition-colors",
                      foundationTab === "brand"
                        ? "bg-surface text-foreground shadow-sm border border-border"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    Foundation ({brandFoundations.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={foundationTab === "classic"}
                    onClick={() => setFoundationTab("classic")}
                    className={cn(
                      "min-h-[36px] rounded-[8px] px-3 py-1 text-xs font-medium transition-colors",
                      foundationTab === "classic"
                        ? "bg-surface text-foreground shadow-sm border border-border"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    Klasik ({classicFoundations.length})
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
                    placeholder="Cari foundation atau font..."
                    aria-label="Cari foundation"
                    className="min-h-[44px] sm:min-h-[38px] w-full rounded-[10px] border border-border bg-background pl-8 pr-3 py-1 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
                  />
                </div>
              </div>

              {visibleFoundations.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted">
                  Tidak ada foundation yang cocok dengan kata kunci &ldquo;{foundationQuery}&rdquo;.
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
            <UiStylePicker value={uiStyle} onChange={onSelectStyle} />
          )}

          {mode === "customize" && (
            <div className="space-y-4">
              <div
                className={cn(
                  "vk-setup-preview rounded-[12px] border border-border p-4 transition-all",
                  `vk-style-${activeStyle.slug}`,
                )}
              >
                <div
                  className="card p-4 space-y-3 transition-all"
                  style={{
                    backgroundColor: isTranslucentStyle
                      ? "color-mix(in srgb, var(--vk-color-surface) 78%, transparent)"
                      : "var(--vk-color-surface)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3
                        className="text-base font-bold"
                        style={{ color: "var(--vk-color-text)" }}
                      >
                        {activeFoundation.name} x {activeStyle.name}
                      </h3>
                      <p
                        className="mt-0.5 text-xs"
                        style={{ color: "var(--vk-color-muted)" }}
                      >
                        {activeStyle.summary}
                      </p>
                    </div>
                    <span
                      className="px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: "var(--vk-color-surface-alt)",
                        color: "var(--vk-color-text)",
                        borderRadius: "var(--vk-radius-sm)",
                        border: "1px solid var(--vk-color-border)",
                      }}
                    >
                      {previewTokens.mode === "dark" ? "Gelap" : "Terang"} ·{" "}
                      {activeFoundation.fontDisplayName}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewClicked(true);
                        setTimeout(() => setPreviewClicked(false), 1200);
                      }}
                      className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--vk-color-primary)",
                        color: "var(--vk-color-primary-contrast)",
                      }}
                    >
                      {previewClicked
                        ? "Tombol Interaktif Aktif!"
                        : "Uji Tombol Utama"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPreviewClicked(true);
                        setTimeout(() => setPreviewClicked(false), 1200);
                      }}
                      className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 text-xs font-medium"
                      style={{
                        backgroundColor: "var(--vk-color-surface-alt)",
                        color: "var(--vk-color-text)",
                      }}
                    >
                      Aksi Sekunder
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-[12px] border border-border bg-background p-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="design-primary-override"
                    className="block text-xs font-medium text-foreground"
                  >
                    Warna Utama Kustom (Hex opsional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pemilih warna utama"
                      value={colorPickerValue}
                      onChange={(e) => onChangePrimaryOverride(e.target.value.toUpperCase())}
                      className="h-10 w-11 shrink-0 rounded-[8px] border border-border bg-surface p-1 cursor-pointer"
                    />
                    <Input
                      id="design-primary-override"
                      placeholder="#2563EB (kosongkan untuk bawaan fondasi)"
                      value={primaryOverride}
                      onChange={(e) => onChangePrimaryOverride(e.target.value)}
                    />
                    {primaryOverride.trim() !== "" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onChangePrimaryOverride("")}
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
                      Server otomatis memeriksa kontras teks &gt;= 4.5:1.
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
                            "min-h-[44px] sm:min-h-[38px] rounded-[10px] border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent",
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
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-xs text-muted">
            {activeFoundation.name} ({activeFoundation.fontDisplayName}) ·{" "}
            {activeStyle.number}. {activeStyle.name}
          </span>
          <Button size="sm" onClick={onClose}>
            Selesai
          </Button>
        </div>
      </Card>
    </div>
  );
}
