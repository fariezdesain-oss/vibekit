import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import {
  buildMotionStackContract,
  buildMotionStackMarkdownSection,
  resolveMotionStackProfile,
} from "@/design/styles/kit/motion-stack";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import { resolveDesignTokens } from "@/design/tokens";

describe("Adaptive Motion Stack (GSAP + ScrollTrigger, Motion, Lenis)", () => {
  it("resolves calibrated active GSAP, Motion, and Lenis profiles for all 37 styles and disables Lenis/hover transforms in calm mode", () => {
    for (const style of DESIGN_UI_STYLES) {
      const balanced = resolveMotionStackProfile(style.slug, "balanced");
      expect(balanced.packages).toEqual(["gsap", "motion", "lenis"]);
      expect(balanced.lenis.enabled).toBe(true);
      expect(balanced.lenis.lerp).toBeGreaterThan(0);
      expect(balanced.lenis.lerp).toBeLessThanOrEqual(0.2);
      expect(balanced.gsapWords.enabled).toBe(true);
      expect(
        balanced.gsapWords.y !== 0 || balanced.gsapWords.x !== 0,
      ).toBe(true);
      expect(balanced.motionCard.enabled).toBe(true);
      expect(balanced.motionCard.enterY).toBeGreaterThan(0);
      expect(
        balanced.motionCard.hoverY !== 0 ||
          balanced.motionCard.hoverX !== 0 ||
          balanced.motionCard.hoverScale !== 1,
      ).toBe(true);

      const calm = resolveMotionStackProfile(style.slug, "calm");
      expect(calm.lenis.enabled).toBe(false);
      expect(calm.motionCard.hoverY).toBe(0);
      expect(calm.motionCard.hoverX).toBe(0);
      expect(calm.motionCard.hoverScale).toBe(1);
    }
  });

  it("exposes motion_stack contract and DESIGN.md markdown section with all 3 libraries", () => {
    const contract = buildMotionStackContract("scrollytelling", "balanced");
    expect(contract.packages).toEqual(["gsap", "motion", "lenis"]);
    expect(contract.lenis.enabled).toBe(true);
    expect(contract.preview_attribute_hint).toContain('data-vk-reveal="words"');

    const md = buildMotionStackMarkdownSection("claymorphism", "balanced");
    expect(md).toContain("GSAP + ScrollTrigger");
    expect(md).toContain("motion.dev");
    expect(md).toContain("lenis.dev");
    expect(md).toContain("prefers-reduced-motion: reduce");
  });

  it("permits data-vk-reveal in sanitizeDesignHtml with zero removals", () => {
    const res = sanitizeDesignHtml(
      '<main><h1 data-vk-reveal="words">Ringkasan Penjualan</h1><div class="vk-card" data-vk-reveal="card"><p>Data aktif</p></div></main>',
    );
    expect(res.sanitized).toEqual([]);
    expect(res.html).toContain('data-vk-reveal="words"');
    expect(res.html).toContain('data-vk-reveal="card"');
  });

  it("injects inline nonce motion runtime only when interactive and escapes closing script tags, keeping static docs script-free", () => {
    const tokens = resolveDesignTokens(
      DEFAULT_DESIGN_FOUNDATIONS[0]!,
      null,
      "scrollytelling",
    );

    const staticDoc = renderStyleShowcaseDocument({
      slug: "scrollytelling",
      tokens,
      platform: "web",
      interactive: false,
      motionRuntimeCode: "console.log('runtime');",
    });
    expect(staticDoc.html).toContain("script-src 'none'");
    expect(staticDoc.html).not.toContain("vk-motion-runtime");

    const interactiveDoc = renderStyleShowcaseDocument({
      slug: "scrollytelling",
      tokens,
      platform: "web",
      interactive: true,
      motionRuntimeCode: "window.__vkTest='</script>';",
      nonce: "testnonce",
    });
    expect(interactiveDoc.html).toContain("script-src 'nonce-testnonce'");
    expect(interactiveDoc.html).not.toContain("blob:");
    expect(interactiveDoc.html).toContain(
      '<script nonce="testnonce" id="vk-motion-runtime">window.__vkTest=\'<\\/script>\';</script>',
    );
    expect(interactiveDoc.html).toContain("data-vk-motion-profile=");

    const staticFrame = renderFrameHtml({
      sanitizedHtml: "<main><h1>Judul</h1></main>",
      tokens,
      platform: "web",
      uiStyle: "minimalism",
      includeInspector: false,
      motionRuntimeCode: "",
    });
    expect(staticFrame.html).toContain("script-src 'none'");
    expect(staticFrame.html).not.toContain("vk-motion-runtime");
  });

  it("generates the local browser motion runtime bundle at public/vk-motion-runtime.js", () => {
    const bundlePath = path.join(process.cwd(), "public/vk-motion-runtime.js");
    expect(existsSync(bundlePath)).toBe(true);
    expect(statSync(bundlePath).size).toBeGreaterThan(10_000);
  });
});
