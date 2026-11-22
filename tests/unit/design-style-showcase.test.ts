import * as csstree from "css-tree";
import { parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, it } from "vitest";
import { contrastRatio, mixHex } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { lintDesignPage } from "@/design/lint";
import { renderKitCss } from "@/design/render";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { CHART_KINDS } from "@/design/styles/kit/charts";
import {
  assertShowcaseConformance,
  BANNED_BUZZWORDS,
  BANNED_CTAS,
  BANNED_EM_DASH,
  BANNED_EMOJI_RE,
  BANNED_TRUST_CLAIMS_RE,
  PILOT_STYLE_SLUGS,
  SHOWCASE_SECTION_IDS,
  SHOWCASE_SECTIONS,
} from "@/design/styles/kit/conformance";
import { ICON_NAMES } from "@/design/styles/kit/icons";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import {
  renderStyleShowcaseBody,
  renderStyleShowcaseDocument,
} from "@/design/styles/kit/showcase";
import { resolveDesignTokens } from "@/design/tokens";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const TEST_FOUNDATIONS = ["ramp", "railway", "editorial-tegas"] as const;
const MAX_SHOWCASE_BYTES = 204_800;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | undefined {
  return el.attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())?.value;
}

function walkDom(node: Node, visit: (el: Element) => void): void {
  if (isElement(node)) {
    visit(node);
  }
  if ("childNodes" in node && Array.isArray(node.childNodes)) {
    for (const child of node.childNodes) {
      walkDom(child, visit);
    }
  }
}

function normalizeDynamicReadouts(html: string): string {
  const fragment = parseFragment(html);
  const strip = (node: Node) => {
    if (isElement(node)) {
      const readoutAttr = getAttr(node, "data-vk-token-readout");
      if (readoutAttr !== undefined) {
        node.childNodes = [
          {
            nodeName: "#text",
            value: "__READOUT__",
            parentNode: node,
          } as DefaultTreeAdapterTypes.TextNode,
        ];
        return;
      }
    }
    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      for (const child of node.childNodes) {
        strip(child);
      }
    }
  };
  strip(fragment);
  return serialize(fragment);
}

function countBackdropFilterRules(cssText: string): number {
  if (!cssText.trim()) return 0;
  let count = 0;
  const ast = csstree.parse(cssText);
  csstree.walk(ast, {
    visit: "Declaration",
    enter(decl) {
      const prop = decl.property.toLowerCase();
      if (prop === "backdrop-filter" || prop === "-webkit-backdrop-filter") {
        const val = csstree.generate(decl.value).trim().toLowerCase();
        if (val !== "none") {
          count += 1;
        }
      }
    },
  });
  return count;
}

describe("DesignKit Style Showcase composer & 4 pilot skins", () => {
  it("exports all 13 section ids and metadata plus 4 pilot style slugs", () => {
    expect(PILOT_STYLE_SLUGS).toEqual([
      "minimalism",
      "neubrutalism",
      "glassmorphism",
      "pixel-art-8bit",
    ]);
    expect(SHOWCASE_SECTION_IDS).toEqual([
      "identitas",
      "tipografi",
      "warna",
      "tombol",
      "form",
      "kartu",
      "navigasi",
      "ikon",
      "grafik",
      "umpan-balik",
      "state",
      "gerak",
      "tabel",
    ]);
    expect(SHOWCASE_SECTIONS.map((s) => s.id)).toEqual([...SHOWCASE_SECTION_IDS]);
  });

  it("wires non-empty skinCss for all 4 pilot styles", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const kit = resolveStyleKit(slug);
      expect(kit.skinCss.trim().length).toBeGreaterThan(0);
    }
  });

  it("showcase contains all 13 section ids plus style signature blocks across 4 pilot styles x 3 foundations", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const kit = resolveStyleKit(slug);
      for (const foundationSlug of TEST_FOUNDATIONS) {
        const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
          (f) => f.slug === foundationSlug,
        )!;
        const tokens = resolveDesignTokens(foundation, null, slug);
        const body = renderStyleShowcaseBody({
          slug,
          tokens,
          platform: "web",
        });
        const fragment = parseFragment(body);
        const ids = new Set<string>();
        const signatureNodes: Element[] = [];

        walkDom(fragment, (el) => {
          const id = getAttr(el, "id");
          if (id) ids.add(id);
          if (getAttr(el, "data-vk-showcase-signature") !== undefined) {
            signatureNodes.push(el);
          }
        });

        for (const sectionId of SHOWCASE_SECTION_IDS) {
          expect(ids.has(`vk-sec-${sectionId}`)).toBe(true);
        }

        expect(signatureNodes.length).toBeGreaterThanOrEqual(1);
        const sigBlockList = signatureNodes
          .map((n) => getAttr(n, "data-signature-blocks") ?? "")
          .join(" ");
        for (const sigKey of kit.signatureBlocks) {
          expect(sigBlockList).toContain(sigKey);
        }
      }
    }
  });

  it("showcase body survives sanitizeDesignHtml with an empty sanitized list", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      for (const foundationSlug of TEST_FOUNDATIONS) {
        const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
          (f) => f.slug === foundationSlug,
        )!;
        const tokens = resolveDesignTokens(foundation, null, slug);
        for (const platform of ["web", "mobile"] as const) {
          const body = renderStyleShowcaseBody({ slug, tokens, platform });
          const clean = sanitizeDesignHtml(body);
          expect(clean.sanitized).toEqual([]);
        }
      }
    }
  });

  it("lintDesignPage on showcase returns zero errors and zero warnings on web and mobile", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      for (const foundationSlug of TEST_FOUNDATIONS) {
        const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
          (f) => f.slug === foundationSlug,
        )!;
        const tokens = resolveDesignTokens(foundation, null, slug);
        for (const platform of ["web", "mobile"] as const) {
          const body = renderStyleShowcaseBody({ slug, tokens, platform });
          const clean = sanitizeDesignHtml(body);
          const lint = lintDesignPage({
            html: clean.html,
            cssText: clean.cssText,
            visibleText: clean.visibleText,
            plannedStates: ["empty", "loading", "error", "success"],
            platform,
            uiStyle: slug,
            sanitized: clean.sanitized,
          });

          expect(lint.errors).toEqual([]);
          expect(lint.warnings).toEqual([]);
          expect(lint.info ?? []).toEqual([]);
        }
      }
    }
  });

  it("body html structural skeleton is identical across foundations once --vk-* readouts are normalized", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      for (const platform of ["web", "mobile"] as const) {
        const normalizedBodies = TEST_FOUNDATIONS.map((foundationSlug) => {
          const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
            (f) => f.slug === foundationSlug,
          )!;
          const tokens = resolveDesignTokens(foundation, null, slug);
          const body = renderStyleShowcaseBody({ slug, tokens, platform });
          return normalizeDynamicReadouts(body);
        });

        expect(normalizedBodies[0]).toBe(normalizedBodies[1]);
        expect(normalizedBodies[0]).toBe(normalizedBodies[2]);
      }
    }
  });

  it("anti-slop scan and assertShowcaseConformance pass on all pilot styles and catch violations", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
      const tokens = resolveDesignTokens(ramp, null, slug);
      const body = renderStyleShowcaseBody({ slug, tokens, platform: "web" });
      const clean = sanitizeDesignHtml(body);

      expect(body).not.toContain(BANNED_EM_DASH);
      expect(clean.visibleText).not.toContain(BANNED_EM_DASH);
      expect(clean.visibleText).not.toMatch(BANNED_EMOJI_RE);
      expect(clean.visibleText).not.toMatch(BANNED_TRUST_CLAIMS_RE);

      for (const cta of BANNED_CTAS) {
        expect(clean.visibleText.toLowerCase()).not.toContain(cta.toLowerCase());
      }
      for (const buzz of BANNED_BUZZWORDS) {
        expect(clean.visibleText.toLowerCase()).not.toMatch(
          new RegExp(`\\b${buzz}\\b`, "i"),
        );
      }

      expect(() =>
        assertShowcaseConformance({
          html: clean.html,
          visibleText: clean.visibleText,
          cssText: renderKitCss(slug, "web"),
          slug,
        }),
      ).not.toThrow();
    }

    expect(() =>
      assertShowcaseConformance({
        html: '<div class="vk-btn">Mulai Sekarang \u2014 Revolusioner</div>',
        visibleText: "Mulai Sekarang \u2014 Revolusioner 10.000+ pengguna",
      }),
    ).toThrow();
  });

  it("every interactive control is semantic (button/a/input/label-for/summary), includes 24 icons, 5 charts, and decision table", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
      const tokens = resolveDesignTokens(ramp, null, slug);
      const body = renderStyleShowcaseBody({ slug, tokens, platform: "web" });
      const fragment = parseFragment(body);

      let buttonCount = 0;
      let labelForCount = 0;
      let summaryCount = 0;
      let radioTabCount = 0;
      let fakeButtons = 0;
      const thTexts: string[] = [];

      walkDom(fragment, (el) => {
        const tag = el.tagName.toLowerCase();
        const cls = getAttr(el, "class") ?? "";
        if (tag === "button") buttonCount += 1;
        if (tag === "label" && getAttr(el, "for")) labelForCount += 1;
        if (tag === "summary") summaryCount += 1;
        if (
          tag === "input" &&
          getAttr(el, "type") === "radio" &&
          cls.includes("vk-tab-input")
        ) {
          radioTabCount += 1;
        }
        if (
          (tag === "div" || tag === "span") &&
          /\b(?:vk-btn|btn|button)\b/i.test(cls)
        ) {
          fakeButtons += 1;
        }
        if (tag === "th") {
          const text = el.childNodes
            .map((c) =>
              "value" in c ? (c as DefaultTreeAdapterTypes.TextNode).value : "",
            )
            .join("")
            .trim();
          thTexts.push(text);
        }
      });

      expect(fakeButtons).toBe(0);
      expect(buttonCount).toBeGreaterThanOrEqual(8);
      expect(labelForCount).toBeGreaterThanOrEqual(6);
      expect(summaryCount).toBeGreaterThanOrEqual(1);
      expect(radioTabCount).toBeGreaterThanOrEqual(2);
      expect(thTexts).not.toEqual(["Nama", "Status", "Tanggal"]);
      expect(thTexts.length).toBeGreaterThanOrEqual(4);

      for (const iconName of ICON_NAMES) {
        expect(body).toContain(iconName);
      }
      for (const chartKind of CHART_KINDS) {
        expect(body).toContain(`data-chart-kind="${chartKind}"`);
      }
      expect(body).toContain("Data contoh");
    }
  });

  it("body and full document sizes remain strictly below 204800 bytes", () => {
    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    for (const slug of PILOT_STYLE_SLUGS) {
      const tokens = resolveDesignTokens(ramp, null, slug);
      const body = renderStyleShowcaseBody({ slug, tokens, platform: "web" });
      const docStatic = renderStyleShowcaseDocument({
        slug,
        tokens,
        platform: "web",
        interactive: false,
      });
      const docInteractive = renderStyleShowcaseDocument({
        slug,
        tokens,
        platform: "web",
        interactive: true,
      });

      expect(Buffer.byteLength(body, "utf8")).toBeLessThan(MAX_SHOWCASE_BYTES);
      expect(Buffer.byteLength(docStatic.html, "utf8")).toBeLessThan(
        MAX_SHOWCASE_BYTES,
      );
      expect(Buffer.byteLength(docInteractive.html, "utf8")).toBeLessThan(
        MAX_SHOWCASE_BYTES,
      );
    }
  });

  it("button label/primary, chip, alert, and tab-active pairs meet WCAG AA (>= 4.5) across all 25 foundations x 4 pilot styles", () => {
    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
      for (const slug of PILOT_STYLE_SLUGS) {
        const tokens = resolveDesignTokens(foundation, null, slug);
        const {
          bg,
          surface,
          surfaceAlt,
          text,
          primary,
          primaryContrast,
          accent,
          success,
          warning,
          danger,
        } = tokens.color;

        // Primary button & active primary tab
        expect(contrastRatio(primaryContrast, primary)).toBeGreaterThanOrEqual(4.5);
        // Secondary button & default chip
        expect(contrastRatio(text, surfaceAlt)).toBeGreaterThanOrEqual(4.5);
        // Danger button (bg text on danger surface)
        expect(contrastRatio(bg, danger)).toBeGreaterThanOrEqual(4.5);
        // Default tab-active (text on surface)
        expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5);
        // Alert variants (10% semantic tint mixed with surface)
        for (const tint of [accent, success, warning, danger]) {
          const alertBg = mixHex(surface, tint, 0.1);
          expect(contrastRatio(text, alertBg)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("no animation with infinite iteration except loading indicator with prefers-reduced-motion, and glassmorphism limits backdrop-filter to <= 2 surfaces", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
      const tokens = resolveDesignTokens(ramp, null, slug);
      const body = renderStyleShowcaseBody({ slug, tokens, platform: "web" });
      const clean = sanitizeDesignHtml(body);
      const combinedCss = `${renderKitCss(slug, "web")}\n${clean.cssText}`;
      const ast = csstree.parse(combinedCss);

      let hasReducedMotion = false;
      csstree.walk(ast, {
        visit: "Atrule",
        enter(node) {
          if (
            node.name === "media" &&
            node.prelude &&
            csstree.generate(node.prelude).includes("prefers-reduced-motion:reduce")
          ) {
            hasReducedMotion = true;
          }
        },
      });
      expect(hasReducedMotion).toBe(true);

      csstree.walk(ast, {
        visit: "Rule",
        enter(rule) {
          if (rule.prelude.type !== "SelectorList") return;
          const selectorText = csstree.generate(rule.prelude);
          let hasInfinite = false;
          csstree.walk(rule.block, {
            visit: "Declaration",
            enter(decl) {
              const prop = decl.property.toLowerCase();
              if (prop === "animation" || prop === "animation-iteration-count") {
                const val = csstree.generate(decl.value);
                if (/\binfinite\b/i.test(val)) {
                  hasInfinite = true;
                }
              }
            },
          });
          if (hasInfinite) {
            expect(selectorText).toMatch(/\.vk-spinner|\.vk-btn--loading/);
          }
        },
      });

      if (slug === "glassmorphism") {
        const kit = resolveStyleKit("glassmorphism");
        expect(countBackdropFilterRules(kit.skinCss)).toBeLessThanOrEqual(2);
        expect(countBackdropFilterRules(clean.cssText)).toBe(0);
      }
    }
  });

  it("renderStyleShowcaseDocument injects postMessage scroll/vars bridge only when interactive is true", () => {
    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    const tokens = resolveDesignTokens(ramp, null, "minimalism");

    const staticDoc = renderStyleShowcaseDocument({
      slug: "minimalism",
      tokens,
      platform: "web",
      interactive: false,
    });
    expect(staticDoc.html).not.toContain("<script");
    expect(staticDoc.html).toContain("script-src 'none'");

    const interactiveDoc = renderStyleShowcaseDocument({
      slug: "minimalism",
      tokens,
      platform: "web",
      interactive: true,
    });
    expect(interactiveDoc.html).toContain(`script-src 'nonce-${interactiveDoc.nonce}'`);
    expect(interactiveDoc.html).toContain(`<script nonce="${interactiveDoc.nonce}"`);
    expect(interactiveDoc.html).toContain("ev.source !== window.parent");
    expect(interactiveDoc.html).toContain("vk-scroll-to");
    expect(interactiveDoc.html).toContain("vk-set-vars");
    expect(interactiveDoc.html).toContain("prefers-reduced-motion");
  });
});
