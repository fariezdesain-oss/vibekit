"use client";

import { useMemo } from "react";
import { StyleShowcaseStage } from "@/components/design/StyleShowcaseStage";
import { StyleSwitcherList } from "@/components/design/StyleSwitcherList";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  isCustomDesignUiStyle,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { resolveDesignTokens } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

interface UiStylePickerProps {
  value: DesignUiStyleSelection;
  onChange: (slug: DesignUiStyleSelection) => void;
  foundation?: DesignFoundationSeed | null;
  tokens?: DesignTokens;
  platform?: DesignPlatform;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  onChangeBackgroundPattern?: (patternId: string) => void;
  backgroundPatternTone?: DesignBackgroundPatternTone;
  onChangeBackgroundPatternTone?: (tone: DesignBackgroundPatternTone) => void;
  hasPrimaryOverride?: boolean;
}

export function UiStylePicker({
  value,
  onChange,
  foundation = null,
  tokens,
  platform = "web",
  effectLevel,
  radiusPreset,
  backgroundPattern = "none",
  onChangeBackgroundPattern,
  backgroundPatternTone = "neutral",
  onChangeBackgroundPatternTone,
  hasPrimaryOverride = false,
}: UiStylePickerProps) {
  const isCustomStyle = isCustomDesignUiStyle(value);
  const resolvedTokens = useMemo(
    () => tokens ?? resolveDesignTokens(foundation, null, value),
    [tokens, foundation, value],
  );

  return (
    <div className="@container min-w-0">
      <div className="flex flex-col gap-3 @[660px]:grid @[660px]:grid-cols-[280px_minmax(0,1fr)] @[900px]:grid-cols-[300px_minmax(0,1fr)] @[660px]:items-start">
        <StyleSwitcherList
          value={value}
          onChange={onChange}
          className="@[660px]:h-full"
        />
        {isCustomStyle ? (
          <div className="min-w-0 rounded-[12px] border border-border bg-background p-4 sm:p-5 space-y-3">
            <div className="space-y-1">
              <span className="inline-block rounded-md border border-accent/40 bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-foreground">
                Mode Bebas Aktif
              </span>
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                Sesuai Arahan Teks, Contoh Template &amp; Gambar Palet
              </h3>
              <p className="text-xs leading-relaxed text-muted">
                Agent tidak terkunci ke CSS Style Kit preset mana pun. Tuliskan gaya yang Anda inginkan di kotak arahan (misalnya neo-brutalism, minimalis clean, editorial, atau gaya lain) dan lampirkan screenshot template maupun gambar palet warna.
              </p>
            </div>
            <ul className="space-y-1.5 text-xs text-foreground list-disc pl-4">
              <li>
                Agent otomatis membaca gambar contoh template &amp; gambar palet yang Anda lampirkan.
              </li>
              <li>
                Warna hasil ekstraksi dapat disimpan oleh agent ke token proyek agar konsisten di semua halaman.
              </li>
              <li>
                Aturan keamanan, tombol interaktif, kontras teks, dan modal CRUD tetap dijaga otomatis.
              </li>
            </ul>
          </div>
        ) : (
          <StyleShowcaseStage
            slug={value}
            onChangeStyle={onChange}
            foundation={foundation}
            tokens={resolvedTokens}
            platform={platform}
            effectLevel={effectLevel}
            radiusPreset={radiusPreset}
            backgroundPattern={backgroundPattern}
            onChangeBackgroundPattern={onChangeBackgroundPattern}
            backgroundPatternTone={backgroundPatternTone}
            onChangeBackgroundPatternTone={onChangeBackgroundPatternTone}
            hasPrimaryOverride={hasPrimaryOverride}
            className="min-w-0"
          />
        )}
      </div>
    </div>
  );
}
