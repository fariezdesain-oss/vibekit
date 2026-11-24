import { describe, expect, it } from "vitest";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import { renderBaseKitCss } from "@/design/styles/kit/base";
import { buildChartSnippets, CHART_KINDS } from "@/design/styles/kit/charts";
import { renderDropdownKitCss } from "@/design/styles/kit/dropdown-dna";
import { buildIconLibrary } from "@/design/styles/kit/icons";
import { renderMotionKitCss } from "@/design/styles/kit/motion";
import { STYLE_KIT_SPECS } from "@/design/styles/kit/registry";
import { renderSidebarHoverKitCss } from "@/design/styles/kit/sidebar-hover-dna";
import type { StyleKitSpec } from "@/design/styles/kit/types";

function fnv1aHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function normalizeSvgFingerprint(svg: string): string {
  return svg.replace(/\s+/g, " ").trim();
}

function styleAxesFingerprint(kit: StyleKitSpec): readonly string[] {
  const { dna, motion } = kit;
  return [
    `${dna.shape.family}|${dna.shape.control}|${dna.shape.card}|${dna.shape.modal}`,
    `${dna.edge.width}|${dna.edge.style}|${dna.edge.color}`,
    `${dna.depth.rest}|${dna.depth.glass}|${dna.surface.kind}`,
    `${dna.typography.headingWeight}|${dna.typography.labelCase}|${dna.typography.scaleRatio}|${dna.typography.valueFont}|${dna.density.mode}`,
    `${dna.controls.tabStyle}|${dna.controls.tableStyle}|${dna.controls.navIndicator}|${dna.controls.checkRadius}|${dna.controls.dropdown.menuStyle}|${dna.controls.dropdown.optionHover}|${dna.controls.dropdown.selectedMark}|${dna.controls.sidebarHover.effect}|${dna.controls.sidebarHover.iconMotion}`,
    `${motion.enter}|${motion.hover}|${motion.press}|${motion.focus}|${motion.easeName}`,
  ];
}

describe("Style Kit v3 automated uniqueness & Calm Pro budget gate", () => {
  it("produces 6 unique normalized icon fingerprints across all 6 official kits", () => {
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
    expect(seen.size).toBe(6);
  });

  it("produces 6 unique normalized chart fingerprints across all 6 official kits", () => {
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
    expect(seen.size).toBe(6);
  });

  it("produces 6 unique motion profiles within Calm Pro duration & overshoot bounds", () => {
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

      expect(m.instantMs).toBe(80);
      expect(m.fastMs).toBeGreaterThanOrEqual(120);
      expect(m.fastMs).toBeLessThanOrEqual(160);
      expect(m.baseMs).toBeGreaterThanOrEqual(120);
      expect(m.baseMs).toBeLessThanOrEqual(240);
      expect(m.slowMs).toBeLessThanOrEqual(360);
      expect(m.ease).not.toContain("1.56");
    }
    expect(seen.size).toBe(6);
  });

  it("differentiates every pair of official kits on at least 4 of 6 DNA axes", () => {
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

  it("keeps base/motion kit CSS free of reflow animations and exposes signature blocks across all 6 kits", () => {
    const baseCss = renderBaseKitCss("web");
    expect(baseCss).not.toMatch(/transition[^;]*\bletter-spacing\b/i);
    expect(baseCss).not.toMatch(/transition[^;]*\b(?:width|height)\b/i);
    for (const kit of STYLE_KIT_SPECS) {
      const motionCss = renderMotionKitCss(kit.motion, kit.dials.motion);
      expect(motionCss).not.toMatch(/transition[^;]*\b(?:letter-spacing|width|height)\b/i);
      expect(kit.asset.baseCss.length).toBeGreaterThan(1000);
      expect(kit.signatureBlocks.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("configures distinct dropdown DNA across all 6 official kits", () => {
    const distinctSignatures = new Set<string>();
    for (const kit of STYLE_KIT_SPECS) {
      const dd = kit.dna.controls.dropdown;
      const css = renderDropdownKitCss(dd, kit.motion);
      expect(css.length).toBeGreaterThan(40);
      expect(css).not.toMatch(/transition[^;]*\b(?:letter-spacing|width|height)\b/i);
      expect(dd.menuShadow).not.toBe("none");

      distinctSignatures.add(
        `${dd.menuStyle}|${dd.optionHover}|${dd.selectedMark}|${dd.openMotion}|${dd.menuRadius}|${dd.optionRadius}`,
      );
    }
    expect(distinctSignatures.size).toBe(6);
  });

  it("configures distinct sidebar hover DNA across all 6 official kits guarded by @media (hover: hover)", () => {
    const distinctSignatures = new Set<string>();
    for (const kit of STYLE_KIT_SPECS) {
      const sh = kit.dna.controls.sidebarHover;
      const css = renderSidebarHoverKitCss(sh, kit.motion);
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain(":where(.vk-sidebar a");
      expect(css).toContain(':where(.vk-sidebar a[aria-current="page"]');
      expect(css).not.toMatch(/transition[^;]*\b(?:letter-spacing|width|height)\b/i);

      distinctSignatures.add(
        `${sh.effect}|${sh.iconMotion}|${sh.hoverBg}|${sh.hoverShadow}|${sh.activeShadow}`,
      );
    }
    expect(distinctSignatures.size).toBe(6);
  });
});
