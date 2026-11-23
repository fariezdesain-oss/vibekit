import { describe, expect, it } from "vitest";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import { buildChartSnippets, CHART_KINDS } from "@/design/styles/kit/charts";
import { renderDropdownKitCss } from "@/design/styles/kit/dropdown-dna";
import { renderSidebarHoverKitCss } from "@/design/styles/kit/sidebar-hover-dna";
import {
  computeSharedDeclarationRatio,
  fnv1aHash,
  normalizeSvgFingerprint,
} from "@/design/styles/kit/fingerprint";
import { buildIconLibrary } from "@/design/styles/kit/icons";
import { STYLE_KIT_SPECS } from "@/design/styles/kit/registry";
import type { StyleKitSpec } from "@/design/styles/kit/types";

function styleAxesFingerprint(kit: StyleKitSpec): readonly string[] {
  const { dna, motion } = kit;
  return [
    // Axis 1: Shape
    `${dna.shape.family}|${dna.shape.control}|${dna.shape.card}|${dna.shape.modal}`,
    // Axis 2: Edge
    `${dna.edge.width}|${dna.edge.style}|${dna.edge.color}`,
    // Axis 3: Depth + Surface
    `${dna.depth.rest}|${dna.depth.glass}|${dna.surface.kind}`,
    // Axis 4: Typography + Density
    `${dna.typography.headingWeight}|${dna.typography.labelCase}|${dna.typography.scaleRatio}|${dna.typography.valueFont}|${dna.density.mode}`,
    // Axis 5: Controls
    `${dna.controls.tabStyle}|${dna.controls.tableStyle}|${dna.controls.navIndicator}|${dna.controls.checkRadius}|${dna.controls.dropdown.menuStyle}|${dna.controls.dropdown.optionHover}|${dna.controls.dropdown.selectedMark}|${dna.controls.sidebarHover.effect}|${dna.controls.sidebarHover.iconMotion}`,
    // Axis 6: Motion
    `${motion.enter}|${motion.hover}|${motion.press}|${motion.focus}|${motion.easeName}`,
  ];
}

describe("Style Kit v2 automated uniqueness & Calm Pro budget gate", () => {
  it("produces 37 unique normalized icon fingerprints across all 37 styles", () => {
    const seen = new Map<string, string>();
    for (const style of DESIGN_UI_STYLES) {
      const lib = buildIconLibrary(style.slug);
      const sample = [lib.rumah, lib.cari, lib.info]
        .map(normalizeSvgFingerprint)
        .join("||");
      const hash = fnv1aHash(sample);
      const prev = seen.get(hash);
      expect(
        prev,
        `Icon fingerprint collision between ${prev} and ${style.slug}`,
      ).toBeUndefined();
      seen.set(hash, style.slug);
    }
    expect(seen.size).toBe(DESIGN_UI_STYLES.length);
  });

  it("produces 37 unique normalized chart fingerprints across all 37 styles", () => {
    const seen = new Map<string, string>();
    for (const style of DESIGN_UI_STYLES) {
      const charts = buildChartSnippets(style.slug);
      const sample = CHART_KINDS.map((k) => normalizeSvgFingerprint(charts[k])).join(
        "||",
      );
      const hash = fnv1aHash(sample);
      const prev = seen.get(hash);
      expect(
        prev,
        `Chart fingerprint collision between ${prev} and ${style.slug}`,
      ).toBeUndefined();
      seen.set(hash, style.slug);
    }
    expect(seen.size).toBe(DESIGN_UI_STYLES.length);
  });

  it("produces 37 unique motion profiles and keeps dial 1 styles to opacity/color only", () => {
    const seen = new Map<string, string>();
    for (const kit of STYLE_KIT_SPECS) {
      const m = kit.motion;
      const key = `${m.enter}|${m.hover}|${m.press}|${m.focus}|${m.easeName}|${m.fastMs}|${m.baseMs}|${m.slowMs}`;
      const prev = seen.get(key);
      expect(
        prev,
        `Motion profile collision between ${prev} and ${kit.slug}`,
      ).toBeUndefined();
      seen.set(key, kit.slug);

      // Calm Pro duration ladder & overshoot bounds
      expect(m.instantMs).toBe(80);
      expect(m.fastMs).toBeGreaterThanOrEqual(120);
      expect(m.fastMs).toBeLessThanOrEqual(160);
      expect(m.baseMs).toBeGreaterThanOrEqual(120);
      expect(m.baseMs).toBeLessThanOrEqual(240);
      expect(m.slowMs).toBeLessThanOrEqual(360);
      expect(m.ease).not.toContain("1.56");

      if (kit.dials.motion === 1) {
        expect(["none", "fade"]).toContain(m.enter);
        expect(["none", "invert", "tint", "underline"]).toContain(m.hover);
      }
    }
    expect(seen.size).toBe(DESIGN_UI_STYLES.length);
  });

  it("differentiates every pair of styles on at least 4 of 6 DNA axes", () => {
    const axesBySlug = new Map(
      STYLE_KIT_SPECS.map((k) => [k.slug, styleAxesFingerprint(k)]),
    );

    const collisions: string[] = [];
    for (let i = 0; i < STYLE_KIT_SPECS.length; i += 1) {
      for (let j = i + 1; j < STYLE_KIT_SPECS.length; j += 1) {
        const a = STYLE_KIT_SPECS[i]!;
        const b = STYLE_KIT_SPECS[j]!;
        const axA = axesBySlug.get(a.slug)!;
        const axB = axesBySlug.get(b.slug)!;
        let diff = 0;
        for (let k = 0; k < axA.length; k += 1) {
          if (axA[k] !== axB[k]) diff += 1;
        }
        if (diff < 4) {
          collisions.push(`${a.slug} vs ${b.slug} (diff=${diff}/6)`);
        }
      }
    }
    expect(collisions).toEqual([]);
  });

  it("keeps skinCss shared declaration ratio <= 15% and forbids reflow animations", () => {
    const stats = computeSharedDeclarationRatio(STYLE_KIT_SPECS);
    expect(
      stats.ratio,
      `Shared skinCss declaration ratio ${(stats.ratio * 100).toFixed(1)}% (${stats.sharedDeclarations}/${stats.totalDeclarations}) exceeds 15%`,
    ).toBeLessThanOrEqual(0.15);

    for (const kit of STYLE_KIT_SPECS) {
      expect(kit.skinCss).not.toMatch(/transition[^;]*\bletter-spacing\b/i);
      expect(kit.skinCss).not.toMatch(/transition[^;]*\b(?:width|height)\b/i);
      expect(kit.signatureBlocks.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("configures distinct non-flat dropdown DNA across all 37 styles while honoring L20 invariants", () => {
    const distinctSignatures = new Set<string>();
    for (const kit of STYLE_KIT_SPECS) {
      const dd = kit.dna.controls.dropdown;
      const css = renderDropdownKitCss(dd, kit.motion, kit.slug);
      expect(css.length).toBeGreaterThan(40);
      expect(css).not.toMatch(/transition[^;]*\b(?:letter-spacing|width|height)\b/i);

      if (kit.slug === "flat-design") {
        expect(dd.menuShadow).toBe("none");
        expect(css).not.toContain("box-shadow");
      } else {
        expect(dd.menuShadow).not.toBe("none");
      }

      if (kit.slug === "brutalism" || kit.slug === "pixel-art-8bit") {
        expect(dd.menuRadius).toBe("0px");
        expect(dd.optionRadius).toBe("0px");
      }

      distinctSignatures.add(
        `${dd.menuStyle}|${dd.optionHover}|${dd.selectedMark}|${dd.openMotion}|${dd.menuRadius}|${dd.optionRadius}`,
      );
    }
    expect(distinctSignatures.size).toBeGreaterThanOrEqual(30);
  });

  it("configures distinct sidebar hover DNA across all 37 styles guarded by @media (hover: hover)", () => {
    const distinctSignatures = new Set<string>();
    for (const kit of STYLE_KIT_SPECS) {
      const sh = kit.dna.controls.sidebarHover;
      const css = renderSidebarHoverKitCss(sh, kit.motion, kit.slug);
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain(":where(.vk-sidebar a");
      expect(css).toContain(':where(.vk-sidebar a[aria-current="page"]');
      expect(css).not.toMatch(/transition[^;]*\b(?:letter-spacing|width|height)\b/i);

      if (kit.slug === "flat-design") {
        expect(sh.hoverShadow).toBe("none");
        expect(sh.activeShadow).toBe("none");
        expect(css).not.toContain("box-shadow");
      }

      if (kit.slug === "brutalism" || kit.slug === "pixel-art-8bit") {
        expect(sh.itemRadius).toBe("0px");
      }

      distinctSignatures.add(
        `${sh.effect}|${sh.iconMotion}|${sh.activeStyle}|${sh.activeMark}|${sh.itemRadius}|${sh.hoverBorder}|${sh.activeBorder}`,
      );
    }
    expect(distinctSignatures.size).toBe(37);
  });
});
