"use client";

import { useMemo } from "react";
import { StyleShowcaseStage } from "@/components/design/StyleShowcaseStage";
import { StyleSwitcherList } from "@/components/design/StyleSwitcherList";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import { resolveDesignTokens } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

interface UiStylePickerProps {
  value: DesignUiStyleSlug;
  onChange: (slug: DesignUiStyleSlug) => void;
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
      </div>
    </div>
  );
}
