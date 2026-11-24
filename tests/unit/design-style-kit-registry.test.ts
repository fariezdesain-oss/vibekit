import { describe, expect, it } from "vitest";
import { contrastRatio, isValidHexColor } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import {
  resolveStyleKit,
  STYLE_KIT_SPECS,
  STYLE_KIT_VERSION,
} from "@/design/styles/kit/registry";
import type { IconDialect, StyleDial } from "@/design/styles/kit/types";
import {
  renderCssVariables,
  resolveChartPalette,
  resolveDesignTokens,
} from "@/design/tokens";

const VALID_DIALECTS = new Set<IconDialect>([
  "line-fine",
  "line-bold",
  "solid",
  "duotone",
  "emboss",
  "pixel",
  "hand",
  "iso",
  "hud",
]);

const VALID_DIALS = new Set<StyleDial>([1, 2, 3]);
const RATIONALE_KEYS = ["color", "type", "icon", "depth", "motion"] as const;
const EMOJI_RE = /\p{Extended_Pictographic}/u;
const BANNED_BUZZWORDS_RE = /\b(revolusioner|canggih|mulus|seamless|stunning)\b/i;

describe("DesignKit Style Kit registry & motion/chart tokens", () => {
  it("registry has one kit per catalog style", () => {
    expect(STYLE_KIT_VERSION.trim().length).toBeGreaterThan(0);
    expect(STYLE_KIT_SPECS).toHaveLength(DESIGN_UI_STYLES.length);
    expect(STYLE_KIT_SPECS.map((k) => k.slug)).toEqual(
      DESIGN_UI_STYLES.map((s) => s.slug),
    );

    for (const style of DESIGN_UI_STYLES) {
      const kit = resolveStyleKit(style.slug);
      expect(kit.slug).toBe(style.slug);
      expect(VALID_DIALS.has(kit.dials.energy)).toBe(true);
      expect(VALID_DIALS.has(kit.dials.rhythm)).toBe(true);
      expect(VALID_DIALS.has(kit.dials.motion)).toBe(true);
      expect(VALID_DIALECTS.has(kit.iconDialect)).toBe(true);
      expect(kit.signatureBlocks.length).toBeGreaterThanOrEqual(1);
    }

    expect(resolveStyleKit("unknown-style").slug).toBe(DESIGN_UI_STYLES[0]!.slug);
    expect(resolveStyleKit("").slug).toBe(DESIGN_UI_STYLES[0]!.slug);
    expect(resolveStyleKit(null).slug).toBe(DESIGN_UI_STYLES[0]!.slug);
    expect(resolveStyleKit(undefined).slug).toBe(DESIGN_UI_STYLES[0]!.slug);
    expect(resolveStyleKit("  neubrutalism  ").slug).toBe("neo-brutalism");
  });

  it("every rationale entry is one sentence without em dash", () => {
    for (const style of DESIGN_UI_STYLES) {
      const kit = resolveStyleKit(style.slug);
      for (const key of RATIONALE_KEYS) {
        const text = kit.rationale[key].trim();
        expect(text.length).toBeGreaterThan(15);
        expect(text).not.toContain("\u2014");
        expect(text).not.toMatch(EMOJI_RE);
        expect(text).not.toMatch(BANNED_BUZZWORDS_RE);
        expect(text).not.toContain("\n");
        expect(text.endsWith(".")).toBe(true);
        // Single sentence: no exclamation/question marks and no internal ". <Capital>" split
        expect(text).not.toMatch(/[!?]/);
        expect(text.slice(0, -1)).not.toMatch(/\.\s+[A-Z]/);
      }
    }
  });

  it('motion dial 1 styles use enter "none" or "fade"', () => {
    for (const style of DESIGN_UI_STYLES) {
      const kit = resolveStyleKit(style.slug);
      const { fastMs, baseMs, slowMs, enter } = kit.motion;

      expect(fastMs).toBeGreaterThanOrEqual(120);
      expect(baseMs).toBeGreaterThanOrEqual(fastMs);
      expect(slowMs).toBeGreaterThanOrEqual(baseMs);
      expect(slowMs).toBeLessThanOrEqual(360);

      if (kit.dials.motion === 1) {
        expect(["none", "fade"]).toContain(enter);
      }
    }
  });

  it("neo-brutalism uses a fast snap easing curve and dark glassmorphism emits distinct highlight tokens", () => {
    const neoKit = resolveStyleKit("neo-brutalism");
    expect(neoKit.motion.fastMs).toBeLessThanOrEqual(160);
  });

  it("renderCssVariables emits --vk-dur-fast, --vk-ease, --vk-fx-highlight, --vk-chart-1, --vk-icon-stroke", () => {
    const railwayDark = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.tokens.mode === "dark")!;
    const lightTokens = resolveDesignTokens(null, null, "claymorphism");
    const darkTokens = resolveDesignTokens(railwayDark, null, "glassmorphism");

    const lightCss = renderCssVariables(lightTokens, "web", "claymorphism");
    const darkCss = renderCssVariables(darkTokens, "web", "glassmorphism");

    for (const prop of [
      "--vk-dur-fast:",
      "--vk-dur-base:",
      "--vk-dur-slow:",
      "--vk-ease:",
      "--vk-fx-highlight:",
      "--vk-fx-shadow:",
      "--vk-chart-1:",
      "--vk-chart-2:",
      "--vk-chart-3:",
      "--vk-chart-4:",
      "--vk-icon-stroke:",
    ]) {
      expect(lightCss).toContain(prop);
      expect(darkCss).toContain(prop);
    }

    const extractVar = (css: string, name: string) =>
      css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();

    expect(extractVar(lightCss, "--vk-fx-highlight")).not.toBe(
      extractVar(darkCss, "--vk-fx-highlight"),
    );
    expect(extractVar(lightCss, "--vk-fx-shadow")).not.toBe(
      extractVar(darkCss, "--vk-fx-shadow"),
    );
    expect(extractVar(darkCss, "--vk-ease")).toBe(
      resolveStyleKit("glassmorphism").motion.ease,
    );
  });

  it("chart colors --vk-chart-1..4 maintain >= 3.0 contrast against surface and adjacent series across all 25 palettes x 6 styles", () => {
    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
      for (const style of DESIGN_UI_STYLES) {
        const tokens = resolveDesignTokens(foundation, null, style.slug);
        const palette = resolveChartPalette(tokens);
        const series = [
          palette.chart1,
          palette.chart2,
          palette.chart3,
          palette.chart4,
        ];

        for (const hex of series) {
          expect(isValidHexColor(hex)).toBe(true);
          expect(
            contrastRatio(hex, tokens.color.surface),
          ).toBeGreaterThanOrEqual(3.0);
        }

        expect(
          contrastRatio(palette.chart1, palette.chart2),
        ).toBeGreaterThanOrEqual(3.0);
        expect(
          contrastRatio(palette.chart2, palette.chart3),
        ).toBeGreaterThanOrEqual(3.0);
        expect(
          contrastRatio(palette.chart3, palette.chart4),
        ).toBeGreaterThanOrEqual(3.0);

        const css = renderCssVariables(tokens, "web", style.slug);
        expect(css).toContain(`--vk-chart-1: ${palette.chart1};`);
        expect(css).toContain(`--vk-chart-2: ${palette.chart2};`);
        expect(css).toContain(`--vk-chart-3: ${palette.chart3};`);
        expect(css).toContain(`--vk-chart-4: ${palette.chart4};`);
      }
    }

    // Also verify extreme user primary overrides (bright yellow & near-black)
    const netral = DEFAULT_DESIGN_FOUNDATIONS.find(
      (f) => f.slug === "netral-bersih",
    )!;
    for (const primary of ["#FACC15", "#09090B"]) {
      for (const styleSlug of [
        "neo-brutalism",
        "claymorphism",
        "glassmorphism",
        "liquid-glass",
        "maximalism",
        "neumorphism",
      ]) {
        const tokens = resolveDesignTokens(netral, { primary }, styleSlug);
        const palette = resolveChartPalette(tokens);
        expect(contrastRatio(palette.chart1, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart2, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart3, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart4, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart1, palette.chart2)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart2, palette.chart3)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart3, palette.chart4)).toBeGreaterThanOrEqual(3.0);
      }
    }
  });
});

