import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import {
  buildInteractiveStyleCss,
  renderFrameHtml,
  renderScopedStylePreviewCss,
} from "@/design/render";
import {
  DESIGN_UI_STYLES,
  resolveDesignUiStyleBySlug,
} from "@/design/styles/catalog";
import {
  buildCatalogGoogleFontsHref,
  renderCssVariables,
  resolveDesignTokens,
} from "@/design/tokens";

describe("DesignKit 37 UI/UX styles & Foundation fusion", () => {
  it("defines all 37 requested UI/UX styles in exact numbered order with recipes and anti-patterns", () => {
    expect(DESIGN_UI_STYLES).toHaveLength(37);
    expect(DESIGN_UI_STYLES.map((s) => `${s.number}. ${s.name}`)).toEqual([
      "1. Minimalism",
      "2. Flat Design",
      "3. Flat 2.0 (Semi-Flat)",
      "4. Swiss / International Typographic Style",
      "5. Skeuomorphism",
      "6. Neumorphism (Soft UI)",
      "7. Glassmorphism",
      "8. Claymorphism",
      "9. Liquid Glass / Fluid UI",
      "10. Brutalism",
      "11. Neubrutalism",
      "12. Maximalism",
      "13. Retro / Y2K Aesthetic",
      "14. Cyberpunk / Sci-Fi UI",
      "15. Vaporwave / Synthwave UI",
      "16. Pixel Art / 8-Bit UI",
      "17. Bauhaus UI",
      "18. Bento Grid UI",
      "19. Material Design",
      "20. Fluent Design",
      "21. Spatial UI",
      "22. Editorial / Magazine Style",
      "23. Dark Mode UI",
      "24. Monochromatic UI",
      "25. High-Contrast UI",
      "26. Aurora / Mesh Gradient UI",
      "27. Organic / Hand-Drawn UI",
      "28. Corporate Memphis",
      "29. 3D Isometric UI",
      "30. Collage / Scrapbook UI",
      "31. Kinetic Typography UI",
      "32. Scrollytelling",
      "33. Gamified UI",
      "34. Generative / AI-Adaptive UI",
      "35. Material You",
      "36. Terminal",
      "37. Manga",
    ]);

    const uniqueSlugs = new Set(DESIGN_UI_STYLES.map((s) => s.slug));
    expect(uniqueSlugs.size).toBe(37);

    for (const style of DESIGN_UI_STYLES) {
      expect(style.summary.trim().length).toBeGreaterThan(10);
      expect(style.visualTraits.length).toBeGreaterThanOrEqual(2);
      expect(style.cssRecipe.trim().length).toBeGreaterThan(10);
      expect(style.buttonRecipe.trim().length).toBeGreaterThan(10);
      expect(style.antiPatterns.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("fuses foundation palette/fonts with UI style modifiers and renders interactive button CSS", () => {
    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;

    const pixelTokens = resolveDesignTokens(ramp, null, "pixel-art-8bit");
    expect(pixelTokens.radius).toEqual({ sm: 0, md: 0, lg: 0 });
    expect(pixelTokens.font.display).toContain("JetBrains Mono");

    const darkTokens = resolveDesignTokens(ramp, null, "dark-mode");
    expect(darkTokens.mode).toBe("dark");
    expect(darkTokens.color.primary).toBe(ramp.tokens.color.primary);

    const monoTokens = resolveDesignTokens(ramp, null, "monochromatic");
    expect(monoTokens.color.accent).toBe(monoTokens.color.primary);

    const neubrutalCss = renderCssVariables(
      resolveDesignTokens(ramp, null, "neubrutalism"),
      "web",
      "neubrutalism",
    );
    expect(neubrutalCss).toContain("--vk-btn-shadow: 3px 3px 0 var(--vk-color-text);");

    const rendered = renderFrameHtml({
      sanitizedHtml:
        '<main data-vk-id="v1"><h1>Ramp</h1><button type="button" data-vk-id="v2">Mulai</button></main>',
      tokens: darkTokens,
      platform: "web",
      uiStyle: "glassmorphism",
    });
    expect(rendered.html).toContain('class="vk-web vk-style-glassmorphism"');
    expect(rendered.html).toContain('id="vk-style"');
    expect(rendered.html).toContain(".vk-btn-pressed");
    expect(rendered.html).toContain(":hover:not(:disabled)");
    expect(rendered.html).toContain(":focus-visible");
    expect(resolveDesignUiStyleBySlug("unknown-style").slug).toBe("minimalism");
  });

  it("maintains WCAG AA text/button contrast across all 25 foundations x 37 styles (925 pairs), including dark-primary foundations forced dark", () => {
    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
      for (const style of DESIGN_UI_STYLES) {
        const tokens = resolveDesignTokens(foundation, null, style.slug);
        expect(
          contrastRatio(tokens.color.text, tokens.color.bg),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(tokens.color.text, tokens.color.surface),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(tokens.color.primaryContrast, tokens.color.primary),
        ).toBeGreaterThanOrEqual(4.5);

        if (style.modifiers.forceMode === "dark") {
          expect(tokens.mode).toBe("dark");
          if (foundation.tokens.mode === "light") {
            expect(
              contrastRatio(tokens.color.primary, tokens.color.surface),
            ).toBeGreaterThanOrEqual(3.5);
          }
        }
      }
    }

    const calCom = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "cal-com")!;
    const ditto = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ditto")!;
    expect(resolveDesignTokens(calCom, null, "dark-mode").color.primary).toBe("#F4F4F6");
    expect(resolveDesignTokens(ditto, null, "cyberpunk-scifi").color.primary).toBe("#F5D016");
  });

  it("loads authentic brand Google Fonts for catalog, uses :where() specificity & color-mix() tinting, and scopes setup preview CSS", () => {
    const fontsHref = buildCatalogGoogleFontsHref(DEFAULT_DESIGN_FOUNDATIONS);
    expect(fontsHref).toContain("Cal%20Sans:wght@400");
    expect(fontsHref).toContain("Geist:wght@400;500;600;700");
    expect(fontsHref).toContain("IBM%20Plex%20Serif");
    expect(fontsHref).toContain("Barlow%20Condensed");

    const glassCss = buildInteractiveStyleCss("glassmorphism");
    expect(glassCss).toContain(":where(button,");
    expect(glassCss).toContain("color-mix(in srgb, var(--vk-color-primary)");
    expect(glassCss).not.toContain("rgba(56, 189, 248");

    const auroraCss = buildInteractiveStyleCss("aurora-mesh-gradient");
    expect(auroraCss).toContain("color-mix(in srgb, var(--vk-color-accent)");
    expect(auroraCss).not.toContain("rgba(168, 85, 247");

    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    const scoped = renderScopedStylePreviewCss({
      tokens: resolveDesignTokens(ramp, null, "cyberpunk-scifi"),
      platform: "web",
      uiStyle: "cyberpunk-scifi",
      scopeClass: "vk-setup-preview",
    });
    expect(scoped).toContain(".vk-setup-preview {");
    expect(scoped).toContain(".vk-setup-preview.vk-style-cyberpunk-scifi");

    // Ensures --vk-shadow-1 never creates a self-referential CSS variable cycle
    for (const style of DESIGN_UI_STYLES) {
      const resolved = resolveDesignTokens(ramp, null, style.slug);
      expect(resolved.shadow.s1).not.toContain("var(--vk-shadow-");
      const varsCss = renderCssVariables(resolved, "web", style.slug);
      expect(varsCss).not.toContain("--vk-shadow-1: var(--vk-shadow-1)");
    }
  });
});
