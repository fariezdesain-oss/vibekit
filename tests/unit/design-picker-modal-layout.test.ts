import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DesignPickerModal } from "@/components/design/DesignPickerModal";
import { resolveDesignUiStyleBySlug } from "@/design/styles/catalog";
import { resolveDesignTokens } from "@/design/tokens";

describe("DesignPickerModal layout regression guard", () => {
  it("prevents flex compression of header, tablist, and footer when scrollable content overflows", () => {
    const activeStyle = resolveDesignUiStyleBySlug("claymorphism");
    const previewTokens = resolveDesignTokens(null, null, activeStyle.slug);

    const html = renderToStaticMarkup(
      createElement(DesignPickerModal, {
        mode: "customize",
        onChangeMode: () => {},
        onClose: () => {},
        foundations: [],
        foundationSlug: null,
        onSelectFoundation: () => {},
        uiStyle: activeStyle.slug,
        onSelectStyle: () => {},
        primaryOverride: "",
        onChangePrimaryOverride: () => {},
        radiusPreset: "medium",
        onChangeRadiusPreset: () => {},
        effectLevel: "balanced",
        onChangeEffectLevel: () => {},
        colorMode: previewTokens.mode,
        onChangeColorMode: () => {},
        backgroundPattern: "none",
        onChangeBackgroundPattern: () => {},
        backgroundPatternTone: "neutral",
        onChangeBackgroundPatternTone: () => {},
        backgroundPatternCombo: [],
        onChangeBackgroundPatternCombo: () => {},
        activeFoundation: null,
        activeStyle,
        previewTokens,
        platform: "web",
      }),
    );

    expect(html).toMatch(/<div[^>]*role="tablist"[^>]*class="[^"]*\bshrink-0\b[^"]*"/);
    expect(html).toMatch(/<div[^>]*role="tablist"[^>]*class="[^"]*\bsm:overflow-visible\b[^"]*"/);
    expect(html).toMatch(/<div[^>]*class="[^"]*\bmin-h-0\b[^"]*\bflex-1\b[^"]*\boverflow-y-auto\b[^"]*"/);
    expect(html).toMatch(/<div[^>]*class="[^"]*\bshrink-0\b[^"]*border-t border-border pt-3\b[^"]*"/);
  });
});

