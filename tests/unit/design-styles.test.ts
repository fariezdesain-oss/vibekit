import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { DESIGN_KIT_ASSETS } from "@/design/kits";
import {
  buildInteractiveStyleCss,
  renderBackgroundPatternCss,
  renderFrameHtml,
  renderKitPaletteBridgeCss,
  renderScopedStylePreviewCss,
} from "@/design/render";
import {
  DEFAULT_DESIGN_UI_STYLE_SLUG,
  DESIGN_UI_STYLES,
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
} from "@/design/styles/catalog";
import {
  buildCatalogGoogleFontsHref,
  renderCssVariables,
  resolveDesignTokens,
} from "@/design/tokens";

describe("DesignKit 6 Official UI/UX Styles, Optional Color Palettes & Patterns", () => {
  it("defines all 6 official kit styles matching design/*.zip with native tokens and patterns", () => {
    expect(DESIGN_UI_STYLES).toHaveLength(6);
    expect(DESIGN_UI_STYLES.map((s) => `${s.number}. ${s.name}`)).toEqual([
      "1. Neo Brutalism",
      "2. Claymorphism",
      "3. Glassmorphism",
      "4. Liquid Glass / Fluid UI",
      "5. Maximalism",
      "6. Neumorphism",
    ]);
    expect(DEFAULT_DESIGN_UI_STYLE_SLUG).toBe("neo-brutalism");

    for (const style of DESIGN_UI_STYLES) {
      expect(DESIGN_KIT_ASSETS[style.slug]).toBeDefined();
      expect(DESIGN_KIT_ASSETS[style.slug].baseCss.length).toBeGreaterThan(1000);
      expect(DESIGN_KIT_ASSETS[style.slug].catalogBodyHtml).toContain('id="foundation"');
      expect(style.summary.trim().length).toBeGreaterThan(10);
      expect(style.visualTraits.length).toBeGreaterThanOrEqual(2);
      expect(style.cssRecipe.trim().length).toBeGreaterThan(10);
      expect(style.buttonRecipe.trim().length).toBeGreaterThan(10);
      expect(style.antiPatterns.length).toBeGreaterThanOrEqual(1);
      expect(style.patterns[0]?.id).toBe("none");
      expect(style.patterns.length).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(
          style.nativeTokens.color.text,
          style.nativeTokens.color.bg,
        ),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(
          style.nativeTokens.color.text,
          style.nativeTokens.color.surface,
        ),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(
          style.nativeTokens.color.primaryContrast,
          style.nativeTokens.color.primary,
        ),
      ).toBeGreaterThanOrEqual(4.5);
    }

    expect(resolveDesignUiStyleBySlug("neubrutalism").slug).toBe("neo-brutalism");
    expect(resolveDesignUiStyleBySlug("unknown-style").slug).toBe("neo-brutalism");
  });

  it("uses native style colors & typography when palette is null and adapts smoothly when palette is provided", () => {
    const neoNative = resolveDesignTokens(null, null, "neo-brutalism");
    expect(neoNative.color.bg).toBe("#FBF9F3");
    expect(neoNative.color.primary).toBe("#FFD93D");
    expect(neoNative.font.display).toContain("Space Grotesk");

    const glassNative = resolveDesignTokens(null, null, "glassmorphism");
    expect(glassNative.mode).toBe("light");
    expect(glassNative.font.display).toContain("Plus Jakarta Sans");

    const railwayDark = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.tokens.mode === "dark")!;
    const glassDark = resolveDesignTokens(railwayDark, null, "glassmorphism");
    expect(glassDark.mode).toBe("dark");

    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    const adaptedNeo = resolveDesignTokens(ramp, null, "neo-brutalism");
    expect(adaptedNeo.color.primary).toBe(ramp.tokens.color.primary);
    expect(adaptedNeo.font.display).toContain("Space Grotesk");

    const bridgeCss = renderKitPaletteBridgeCss({
      uiStyle: "neo-brutalism",
      tokens: adaptedNeo,
      hasCustomPalette: true,
    });
    expect(bridgeCss).toContain(`--nb-primary: ${adaptedNeo.color.primary};`);
    expect(bridgeCss).toContain(`--nb-bg: ${adaptedNeo.color.bg};`);
    expect(
      renderKitPaletteBridgeCss({
        uiStyle: "neo-brutalism",
        tokens: neoNative,
        hasCustomPalette: false,
      }),
    ).toBe("");
  });

  it("maintains WCAG AA contrast across all 25 optional color palettes x 6 styles (150 pairs)", () => {
    for (const palette of DEFAULT_DESIGN_FOUNDATIONS) {
      for (const style of DESIGN_UI_STYLES) {
        const tokens = resolveDesignTokens(palette, null, style.slug);
        expect(contrastRatio(tokens.color.text, tokens.color.bg)).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(
          contrastRatio(tokens.color.text, tokens.color.surface),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(tokens.color.primaryContrast, tokens.color.primary),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("renders background pattern CSS and valid frame HTML with pattern & Google Fonts", () => {
    const fontsHref = buildCatalogGoogleFontsHref(DEFAULT_DESIGN_FOUNDATIONS);
    expect(fontsHref).toContain("Space%20Grotesk");
    expect(fontsHref).toContain("Bungee:wght@400");
    expect(fontsHref).not.toContain("Bungee:wght@400;600");

    const pattern = resolveDesignUiStylePattern("claymorphism", "bubbles");
    expect(pattern.id).toBe("bubbles");
    expect(resolveDesignUiStylePattern("claymorphism", "nonexistent").id).toBe("none");

    const patternCss = renderBackgroundPatternCss({
      uiStyle: "claymorphism",
      patternId: "bubbles",
    });
    expect(patternCss).toContain("background-image");

    const glassCss = buildInteractiveStyleCss("glassmorphism");
    expect(glassCss).toContain(":where(button");
    expect(glassCss).toContain("color-mix(in srgb, var(--vk-color-primary)");

    const railwayPalette = DEFAULT_DESIGN_FOUNDATIONS.find(
      (f) => f.tokens.mode === "dark",
    )!;
    const darkGlassTokens = resolveDesignTokens(
      railwayPalette,
      null,
      "glassmorphism",
    );
    const rendered = renderFrameHtml({
      sanitizedHtml:
        '<main data-vk-id="v1"><h1>Glass</h1><button type="button" class="gl-btn gl-btn--primary" data-vk-id="v2">Mulai</button></main>',
      tokens: darkGlassTokens,
      platform: "web",
      uiStyle: "glassmorphism",
      backgroundPattern: "aurora",
      hasCustomPalette: true,
    });
    expect(rendered.html).toContain('data-theme="dark"');
    expect(rendered.html).toContain('data-vk-pattern="aurora"');
    expect(rendered.html).toContain('id="vk-pattern"');
    expect(rendered.html).toContain('id="vk-style"');

    const scoped = renderScopedStylePreviewCss({
      tokens: darkGlassTokens,
      platform: "web",
      uiStyle: "glassmorphism",
      backgroundPattern: "aurora",
      hasCustomPalette: true,
      scopeClass: "vk-setup-preview",
    });
    expect(scoped).toContain(".vk-setup-preview {");
    expect(scoped).toContain(".vk-setup-preview.vk-style-glassmorphism");

    for (const style of DESIGN_UI_STYLES) {
      const resolved = resolveDesignTokens(null, null, style.slug);
      expect(resolved.shadow.s1).not.toContain("var(--vk-shadow-");
      const varsCss = renderCssVariables(resolved, "web", style.slug);
      expect(varsCss).not.toContain("--vk-shadow-1: var(--vk-shadow-1)");
    }

    const catalogHref = buildCatalogGoogleFontsHref([]);
    expect(catalogHref).toContain("Space%20Grotesk:wght@500;700");
    expect(catalogHref).toContain("Fredoka:wght@400;500;600;700");
    expect(catalogHref).toContain("Manrope:wght@400;500;600;700;800");
    expect(catalogHref).toContain("DM%20Sans:wght@400;500;600;700;800");
    expect(catalogHref).toContain("JetBrains%20Mono:wght@400;500");
    expect(catalogHref).toContain("Plus%20Jakarta%20Sans:wght@600;700;800");
    expect(catalogHref).toContain("Bungee:wght@400");
  });

  it("supports dark and light colorMode overrides across all 6 styles with WCAG AA contrast", () => {
    const lightFoundation = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.tokens.mode === "light")!;
    const darkFoundation = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.tokens.mode === "dark")!;

    for (const style of DESIGN_UI_STYLES) {
      const darkNative = resolveDesignTokens(null, { colorMode: "dark" }, style.slug);
      expect(darkNative.mode).toBe("dark");
      expect(relativeLuminance(darkNative.color.bg)).toBeLessThan(0.18);
      expect(contrastRatio(darkNative.color.text, darkNative.color.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(darkNative.color.text, darkNative.color.surface)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrastRatio(darkNative.color.primaryContrast, darkNative.color.primary),
      ).toBeGreaterThanOrEqual(4.5);

      const forcedDarkPalette = resolveDesignTokens(
        lightFoundation,
        { colorMode: "dark" },
        style.slug,
      );
      expect(forcedDarkPalette.mode).toBe("dark");
      expect(
        contrastRatio(forcedDarkPalette.color.text, forcedDarkPalette.color.bg),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(forcedDarkPalette.color.text, forcedDarkPalette.color.surface),
      ).toBeGreaterThanOrEqual(4.5);

      const forcedLightPalette = resolveDesignTokens(
        darkFoundation,
        { colorMode: "light" },
        style.slug,
      );
      expect(forcedLightPalette.mode).toBe("light");
      expect(
        contrastRatio(forcedLightPalette.color.text, forcedLightPalette.color.bg),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(forcedLightPalette.color.text, forcedLightPalette.color.surface),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("generates both light and dark adaptive background pattern CSS across all 6 styles (neutral & colored)", () => {
    for (const style of DESIGN_UI_STYLES) {
      const nonNonePatterns = style.patterns.filter((p) => p.id !== "none");
      expect(nonNonePatterns.length).toBeGreaterThan(0);

      for (const pat of nonNonePatterns) {
        for (const tone of ["neutral", "colored"] as const) {
          const fullCss = renderBackgroundPatternCss({
            uiStyle: style.slug,
            patternId: pat.id,
            tone,
          });
          expect(fullCss).toContain(
            `body[data-vk-pattern="${pat.id}"][data-vk-pattern-tone="${tone}"]`,
          );
          expect(fullCss).toContain(
            `html[data-theme="dark"] body[data-vk-pattern="${pat.id}"][data-vk-pattern-tone="${tone}"]`,
          );

          const scopedCss = renderBackgroundPatternCss({
            uiStyle: style.slug,
            patternId: pat.id,
            tone,
            scopeSelector: ".vk-setup-preview",
          });
          expect(scopedCss).toContain(`.vk-setup-preview[data-vk-pattern="${pat.id}"]`);
          expect(scopedCss).toContain(
            `.vk-setup-preview[data-theme="dark"][data-vk-pattern="${pat.id}"]`,
          );
        }
      }
    }
  });
});
