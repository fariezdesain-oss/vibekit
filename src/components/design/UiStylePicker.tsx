"use client";

import { useMemo } from "react";
import { StyleShowcaseStage } from "@/components/design/StyleShowcaseStage";
import { StyleSwitcherList } from "@/components/design/StyleSwitcherList";
import {
  DEFAULT_DESIGN_FOUNDATIONS,
  type DesignFoundationSeed,
  type DesignTokens,
} from "@/design/foundations/catalog";
import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import { resolveDesignTokens } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";

interface UiStylePickerProps {
  value: DesignUiStyleSlug;
  onChange: (slug: DesignUiStyleSlug) => void;
  foundation?: DesignFoundationSeed;
  tokens?: DesignTokens;
  platform?: DesignPlatform;
}

export function UiStylePicker({
  value,
  onChange,
  foundation,
  tokens,
  platform = "web",
}: UiStylePickerProps) {
  const activeFoundation = foundation ?? DEFAULT_DESIGN_FOUNDATIONS[0]!;
  const resolvedTokens = useMemo(
    () => tokens ?? resolveDesignTokens(activeFoundation, null, value),
    [tokens, activeFoundation, value],
  );

  return (
    <div className="@container min-w-0">
      <div className="flex flex-col gap-3 @[660px]:grid @[660px]:grid-cols-[300px_minmax(0,1fr)] @[900px]:grid-cols-[320px_minmax(0,1fr)] @[660px]:items-start">
        <StyleSwitcherList
          value={value}
          onChange={onChange}
          className="@[660px]:h-full"
        />
        <StyleShowcaseStage
          slug={value}
          onChangeStyle={onChange}
          foundation={activeFoundation}
          tokens={resolvedTokens}
          platform={platform}
          className="min-w-0"
        />
      </div>
    </div>
  );
}
