import { describe, expect, it } from "vitest";
import { contrastRatio, mixHex, pickReadableContrast } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { buildGoogleFontsHref, resolveDesignTokens } from "@/design/tokens";

describe("DesignKit foundations (19 brand + 6 classic) & WCAG contrast", () => {
  it("seeds all 19 brand foundations and 6 classic foundations with valid metadata, rules, and >= 4.5:1 contrast", () => {
    const slugs = DEFAULT_DESIGN_FOUNDATIONS.map((f) => f.slug);
    expect(slugs).toEqual([
      "ramp",
      "cal-com",
      "raycast",
      "railway",
      "intercom",
      "attio",
      "miro",
      "figma",
      "lattice",
      "harvest",
      "seline",
      "dimension",
      "mintlify",
      "voiceflow",
      "user-interviews",
      "programa",
      "caldera",
      "calendly",
      "ditto",
      "netral-bersih",
      "hangat-kedai",
      "gelap-teknologi",
      "segar-hijau",
      "editorial-tegas",
      "biru-laut",
    ]);

    const brand = DEFAULT_DESIGN_FOUNDATIONS.filter(
      (f) => f.category === "brand",
    );
    const classic = DEFAULT_DESIGN_FOUNDATIONS.filter(
      (f) => f.category === "classic",
    );
    expect(brand).toHaveLength(19);
    expect(classic).toHaveLength(6);

    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
      expect(foundation.fontDisplayName.trim().length).toBeGreaterThan(0);
      expect(foundation.swatches.length).toBeGreaterThanOrEqual(3);

      const ruleLines = foundation.rulesMd
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.startsWith("- "));
      expect(ruleLines.length).toBeGreaterThanOrEqual(3);
      expect(ruleLines.length).toBeLessThanOrEqual(8);

      const { color } = foundation.tokens;
      expect(contrastRatio(color.text, color.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(color.text, color.surface)).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color.primaryContrast, color.primary),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("picks readable contrast hex (>= 4.5:1) for valid primary color overrides and rejects invalid hex", () => {
    const blue = pickReadableContrast("#2563EB");
    expect(blue.ok).toBe(true);
    if (blue.ok) {
      expect(blue.contrastHex).toBe("#FFFFFF");
      expect(blue.ratio).toBeGreaterThanOrEqual(4.5);
    }

    const brightTeal = pickReadableContrast("#22D3A6");
    expect(brightTeal.ok).toBe(true);
    if (brightTeal.ok) {
      expect(brightTeal.contrastHex).toBe("#111827");
      expect(brightTeal.ratio).toBeGreaterThanOrEqual(4.5);
    }

    const invalid = pickReadableContrast("not-a-color");
    expect(invalid.ok).toBe(false);
  });

  it("validates hex inputs and expands 3-digit hex in mixHex without producing #NANNANNAN", () => {
    expect(mixHex("#FFF", "#000000", 0.5)).toBe("#808080");
    expect(mixHex("var(--vk-color-bg)", "#000000", 0.5)).not.toContain("NAN");
    expect(mixHex("#2563EB", "#FFFFFF", Number.NaN)).toBe("#2563EB");
  });

  it("includes Archivo Black (wght@400) and Libre Baskerville (wght@400;700) in Google Fonts URLs", () => {
    const baseFoundation = DEFAULT_DESIGN_FOUNDATIONS[0]!;
    const tokensArchivo = resolveDesignTokens(baseFoundation, {
      typography: {
        display: "Archivo Black",
        body: "Baloo 2",
        mono: "JetBrains Mono",
      },
    });
    const hrefArchivo = buildGoogleFontsHref(tokensArchivo);
    expect(hrefArchivo).toContain("Archivo%20Black:wght@400");
    expect(hrefArchivo).toContain("Baloo%202:wght@400;500;600;700");

    const tokensLibre = resolveDesignTokens(baseFoundation, {
      typography: {
        display: "Libre Baskerville",
        body: "Quicksand",
        mono: "JetBrains Mono",
      },
    });
    const hrefLibre = buildGoogleFontsHref(tokensLibre);
    expect(hrefLibre).toContain("Libre%20Baskerville:wght@400;700");
    expect(hrefLibre).toContain("Quicksand:wght@400;500;600;700");
  });
});
