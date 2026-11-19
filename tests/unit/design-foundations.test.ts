import { describe, expect, it } from "vitest";
import { contrastRatio, pickReadableContrast } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";

describe("DesignKit foundations & WCAG contrast", () => {
  it("seeds all 6 original foundations with valid 3-8 rules and >= 4.5:1 contrast", () => {
    const slugs = DEFAULT_DESIGN_FOUNDATIONS.map((f) => f.slug);
    expect(slugs).toEqual([
      "netral-bersih",
      "hangat-kedai",
      "gelap-teknologi",
      "segar-hijau",
      "editorial-tegas",
      "biru-laut",
    ]);

    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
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
});

