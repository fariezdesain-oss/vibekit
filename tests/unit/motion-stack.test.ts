import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import {
  buildCustomMotionStackContract,
  buildCustomMotionStackMarkdownSection,
  buildMotionStackContract,
  buildMotionStackMarkdownSection,
  resolveCustomMotionStackProfile,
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
      expect(calm.gsapWords.enabled).toBe(true);
      expect(calm.motionCard.enabled).toBe(true);
      expect(calm.motionCard.enterY).toBeGreaterThanOrEqual(10);
      expect(
        calm.motionCard.hoverY !== 0 ||
          calm.motionCard.hoverX !== 0,
      ).toBe(true);
    }
  });

  it("resolves unified custom-modern motion stack profile, contract, and markdown for Mode Gaya Bebas", () => {
    const balanced = resolveCustomMotionStackProfile("balanced");
    expect(balanced.slug).toBe("custom");
    expect(balanced.tier).toBe("custom-modern");
    expect(balanced.packages).toEqual(["gsap", "motion", "lenis"]);
    expect(balanced.lenis.enabled).toBe(true);
    expect(balanced.gsapWords.enabled).toBe(true);
    expect(balanced.gsapWords.y).toBe(14);
    expect(balanced.motionCard.enabled).toBe(true);
    expect(balanced.motionCard.enterY).toBe(14);
    expect(balanced.motionCard.hoverY).toBe(-3);
    expect(balanced.motionCard.hoverScale).toBe(1.01);

    const calm = resolveCustomMotionStackProfile("calm");
    expect(calm.tier).toBe("custom-modern");
    expect(calm.lenis.enabled).toBe(false);
    expect(calm.gsapWords.enabled).toBe(true);
    expect(calm.motionCard.enterY).toBeGreaterThanOrEqual(10);
    expect(calm.motionCard.hoverY).toBe(-2);
    expect(calm.motionCard.hoverScale).toBe(1.005);

    const contract = buildCustomMotionStackContract("balanced");
    expect(contract.tier).toBe("custom-modern");
    expect(contract.packages).toEqual(["gsap", "motion", "lenis"]);
    expect(contract.lenis.enabled).toBe(true);
    expect(contract.gsap_scroll_words.y).toBe(14);
    expect(contract.motion_cards.hoverY).toBe(-3);
    expect(contract.reduced_motion_rule).toContain("prefers-reduced-motion");

    const md = buildCustomMotionStackMarkdownSection("balanced");
    expect(md).toContain("custom-modern");
    expect(md).toContain("GSAP + ScrollTrigger");
    expect(md).toContain("motion.dev");
    expect(md).toContain("lenis.dev");
    expect(md).toContain("prefers-reduced-motion: reduce");
  });

  it("exposes motion_stack contract and DESIGN.md markdown section with all 3 libraries", () => {
    const contract = buildMotionStackContract("liquid-glass", "balanced");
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
      "liquid-glass",
    );

    const staticDoc = renderStyleShowcaseDocument({
      slug: "liquid-glass",
      tokens,
      platform: "web",
      interactive: false,
      motionRuntimeCode: "console.log('runtime');",
    });
    expect(staticDoc.html).toContain("script-src 'none'");
    expect(staticDoc.html).not.toContain("vk-motion-runtime");

    const interactiveDoc = renderStyleShowcaseDocument({
      slug: "liquid-glass",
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
      uiStyle: "neo-brutalism",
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

  it("splitElementIntoWords preserves nested child elements and data-vk-id attributes inside headings", async () => {
    const { splitElementIntoWords } = await import("@/design/motion/words");

    const createTextNode = (text: string) => ({ nodeType: 3, textContent: text });
    const childSpan = {
      nodeType: 1,
      tagName: "SPAN",
      attrs: { "data-vk-id": "v2" },
      childNodes: [createTextNode("Kasir")],
      textContent: "Kasir",
    };
    const heading = {
      nodeType: 1,
      dataset: {} as Record<string, string>,
      attrs: {} as Record<string, string>,
      childNodes: [childSpan, createTextNode(" Pintar")] as unknown[],
      textContent: "Kasir Pintar",
      getAttribute(k: string) {
        return this.attrs[k] ?? null;
      },
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
      querySelectorAll() {
        return [];
      },
      replaceChild(newNode: unknown, oldNode: unknown) {
        const idx = this.childNodes.indexOf(oldNode);
        if (idx >= 0) this.childNodes.splice(idx, 1, newNode);
      },
      insertBefore(newNode: unknown, refNode: unknown) {
        const idx = this.childNodes.indexOf(refNode);
        if (idx >= 0) this.childNodes.splice(idx, 0, newNode);
      },
    };
    const fakeDoc = {
      createTextNode,
      createDocumentFragment() {
        const nodes: unknown[] = [];
        return {
          _nodes: nodes,
          appendChild(n: unknown) {
            nodes.push(n);
          },
        };
      },
      createElement(tag: string) {
        return {
          nodeType: 1,
          tagName: tag.toUpperCase(),
          className: "",
          style: {} as Record<string, string>,
          attrs: {} as Record<string, string>,
          textContent: "",
          setAttribute(k: string, v: string) {
            this.attrs[k] = v;
          },
        };
      },
    };

    const words = splitElementIntoWords(
      heading as unknown as HTMLElement,
      fakeDoc as unknown as Document,
    );
    expect(words.length).toBeGreaterThanOrEqual(2);
    expect(heading.childNodes).toContain(childSpan);
    expect(childSpan.attrs["data-vk-id"]).toBe("v2");
  });

  it("includes preset card classes, headings, text content, and buttons in the built motion runtime bundle and emits data-vk-motion-profile for prototype viewer", async () => {
    const bundlePath = path.join(process.cwd(), "public/vk-motion-runtime.js");
    const bundle = readFileSync(bundlePath, "utf8");
    for (const selector of [
      ".nb-card",
      ".cl-card",
      ".gl-card",
      ".mx-card",
      ".nm-card",
      "main h1",
      'data-vk-reveal="text"',
      'data-vk-reveal="button"',
    ]) {
      expect(bundle).toContain(selector);
    }

    const { buildInteractiveStyleCss, renderFrameHtml } = await import("@/design/render");
    const { resolveDesignTokens } = await import("@/design/tokens");
    const { buildClientPrototypeViewerHtml } = await import("@/design/prototype-viewer");

    const customBtnCss = buildInteractiveStyleCss("custom");
    expect(customBtnCss).toContain("@media (hover: hover) and (pointer: fine)");

    const standalone = renderFrameHtml({
      sanitizedHtml:
        '<main><h1>Judul</h1><section><p>Pengantar</p><div class="nb-card">Kartu</div></section><button type="button" data-link="next">Lanjut</button></main>',
      tokens: resolveDesignTokens(null, null, "custom"),
      platform: "web",
      uiStyle: "custom",
      includeInspector: false,
    }).html;

    expect(standalone).toContain("script-src 'none'");
    expect(standalone).not.toContain("<script");
    expect(standalone).toContain("data-vk-motion-profile=");
    const profileAttrMatch = /data-vk-motion-profile="([^"]+)"/.exec(standalone);
    expect(profileAttrMatch).not.toBeNull();
    const decodedProfile = JSON.parse(
      profileAttrMatch![1]!.replaceAll("&quot;", '"'),
    ) as {
      lenis: { enabled: boolean };
      gsapWords: { y: number };
      motionCard: { enterY: number; hoverY: number };
    };
    const expectedCustom = resolveCustomMotionStackProfile("balanced");
    expect(decodedProfile.lenis.enabled).toBe(expectedCustom.lenis.enabled);
    expect(decodedProfile.gsapWords.y).toBe(expectedCustom.gsapWords.y);
    expect(decodedProfile.motionCard.enterY).toBe(expectedCustom.motionCard.enterY);
    expect(decodedProfile.motionCard.hoverY).toBe(expectedCustom.motionCard.hoverY);

    const viewerHtml = buildClientPrototypeViewerHtml({
      projectTitle: "Demo Motion",
      platform: "web",
      uiStyleName: "Bebas",
      motionRuntimeCode: "window.__vkTest = 1;",
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          platform: "web",
          file: "pages/beranda.html",
          standaloneHtml: standalone,
        },
      ],
    });
    const scriptMatch =
      /<script type="application\/json" id="vk-prototype-pages">([\s\S]*?)<\/script>/.exec(
        viewerHtml,
      );
    expect(scriptMatch).not.toBeNull();
    const pages = JSON.parse(scriptMatch![1]!) as Array<{ html: string }>;
    expect(pages[0]?.html).toContain("data-vk-motion-profile=");
    expect(pages[0]?.html).toContain('id="vk-motion-runtime"');
  });
});
