import * as csstree from "css-tree";
import { parse } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, it } from "vitest";
import {
  SHOWCASE_QUICK_JUMPS,
  buildStageDoc,
  buildStageDocKey,
  buildTokenPatchMessage,
  filterDesignUiStyles,
  moveStyleSelection,
  resolveShouldResetFrameOnFullscreenStyle,
  resolveStylePreviewClasses,
  resolveUncontrolledPatternId,
  resolveUncontrolledPatternTone,
} from "@/components/design/style-stage-helpers";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import {
  DESIGN_UI_STYLES,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { SHOWCASE_SECTION_IDS } from "@/design/styles/kit/conformance";
import { resolveDesignTokens } from "@/design/tokens";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | undefined {
  return el.attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())?.value;
}

function getText(el: Element): string {
  return el.childNodes
    .map((n) =>
      n.nodeName === "#text"
        ? (n as DefaultTreeAdapterTypes.TextNode).value
        : isElement(n)
          ? getText(n)
          : "",
    )
    .join("");
}

function walkDom(node: Node, visit: (el: Element) => void): void {
  if (isElement(node)) visit(node);
  if ("childNodes" in node && Array.isArray(node.childNodes)) {
    for (const child of node.childNodes) {
      walkDom(child, visit);
    }
  }
}

function stripRandomNonce(html: string): string {
  return html
    .replace(/script-src 'nonce-[^']+'/g, "script-src 'nonce-__NONCE__'")
    .replace(/nonce="[^"]+"/g, 'nonce="__NONCE__"');
}

function extractStageParts(docHtml: string): {
  kitCss: string;
  tokensCss: string;
  sectionIds: string[];
} {
  const doc = parse(docHtml);
  let kitCss = "";
  let tokensCss = "";
  const sectionIds: string[] = [];

  walkDom(doc, (el) => {
    const tag = el.tagName.toLowerCase();
    const id = getAttr(el, "id");
    if (tag === "style" && id === "vk-kit-base") {
      kitCss = getText(el);
    }
    if (tag === "style" && id === "vk-tokens") {
      tokensCss = getText(el);
    }
    if (tag === "section" && id) {
      sectionIds.push(id);
    }
  });

  return { kitCss, tokensCss, sectionIds };
}

describe("style-stage-helpers", () => {
  const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;

  it("moveStyleSelection wraps at both ends and respects the filtered order", () => {
    const filteredOrder: readonly DesignUiStyleSlug[] = [
      "claymorphism",
      "glassmorphism",
      "neo-brutalism",
    ];

    expect(moveStyleSelection(filteredOrder, "claymorphism", "ArrowUp")).toBe(
      "neo-brutalism",
    );
    expect(moveStyleSelection(filteredOrder, "neo-brutalism", "ArrowDown")).toBe(
      "claymorphism",
    );
    expect(moveStyleSelection(filteredOrder, "claymorphism", "ArrowDown")).toBe(
      "glassmorphism",
    );
    expect(moveStyleSelection(filteredOrder, "neo-brutalism", "ArrowUp")).toBe(
      "glassmorphism",
    );
    expect(moveStyleSelection(filteredOrder, "glassmorphism", "Home")).toBe(
      "claymorphism",
    );
    expect(moveStyleSelection(filteredOrder, "claymorphism", "End")).toBe(
      "neo-brutalism",
    );

    // Unknown or filtered-out current falls back to the first item in filtered order
    expect(moveStyleSelection(filteredOrder, "maximalism", "ArrowDown")).toBe(
      "claymorphism",
    );
    expect(moveStyleSelection(filteredOrder, "maximalism", "ArrowUp")).toBe(
      "claymorphism",
    );

    // Empty order keeps current selection unchanged
    expect(moveStyleSelection([], "glassmorphism", "ArrowDown")).toBe(
      "glassmorphism",
    );
    expect(moveStyleSelection([], "glassmorphism", "Home")).toBe(
      "glassmorphism",
    );

    // Single-item list stays on the single item
    expect(moveStyleSelection(["neumorphism"], "neumorphism", "ArrowUp")).toBe(
      "neumorphism",
    );
    expect(moveStyleSelection(["neumorphism"], "neumorphism", "ArrowDown")).toBe(
      "neumorphism",
    );
  });

  it("buildStageDoc is stable for equal inputs", () => {
    const tokens = resolveDesignTokens(ramp, null, "neo-brutalism");
    const docA = buildStageDoc({
      slug: "neo-brutalism",
      tokens,
      platform: "web",
    });
    const docB = buildStageDoc({
      slug: "neo-brutalism",
      tokens,
      platform: "web",
    });

    expect(stripRandomNonce(docA)).toBe(stripRandomNonce(docB));
    expect(docA).toContain('id="vk-showcase-bridge-js"');
    expect(docA).toContain("script-src 'nonce-");

    const deterministicA = buildStageDoc({
      slug: "neo-brutalism",
      tokens,
      platform: "web",
      nonce: "fixed-stage-nonce",
    });
    const deterministicB = buildStageDoc({
      slug: "neo-brutalism",
      tokens,
      platform: "web",
      nonce: "fixed-stage-nonce",
    });
    expect(deterministicA).toBe(deterministicB);
    expect(deterministicA).toContain("script-src 'nonce-fixed-stage-nonce'");
    expect(deterministicA).toContain(
      '<script nonce="fixed-stage-nonce" id="vk-showcase-bridge-js">',
    );

    const mobileDoc = buildStageDoc({
      slug: "neo-brutalism",
      tokens,
      platform: "mobile",
      nonce: "fixed-stage-nonce",
    });
    expect(mobileDoc).toContain("vk-mobile");
    expect(mobileDoc).toContain("--vk-safe-top: 47px;");
  });

  it("buildTokenPatchMessage only contains --vk-* declarations", () => {
    const customTokens = resolveDesignTokens(
      ramp,
      { primary: "#0F766E", radiusPreset: "round" },
      "neo-brutalism",
    );
    const msg = buildTokenPatchMessage(customTokens, "mobile", "neo-brutalism", {
      hasCustomPalette: true,
      hasPrimaryOverride: true,
    });

    expect(msg.type).toBe("vk-set-vars");
    expect(msg.css).toMatch(/^\s*:root\s*\{[\s\S]*\}\s*$/);
    expect(msg.css).not.toMatch(/[<>@\\]|\/\*|\*\/|url\(/i);

    const ast = csstree.parse(msg.css);
    let ruleCount = 0;
    let declCount = 0;
    const props: string[] = [];

    csstree.walk(ast, {
      visit: "Rule",
      enter(rule) {
        ruleCount += 1;
        expect(csstree.generate(rule.prelude)).toBe(":root");
      },
    });

    csstree.walk(ast, {
      visit: "Declaration",
      enter(decl) {
        declCount += 1;
        props.push(decl.property);
        expect(decl.property.startsWith("--vk-")).toBe(true);
      },
    });

    expect(ruleCount).toBe(1);
    expect(declCount).toBeGreaterThan(30);
    expect(props).toContain("--vk-color-primary");
    expect(props).toContain("--vk-radius-md");
    expect(props).toContain("--vk-safe-top");
    expect(msg.css).toContain("--vk-color-primary: #0F766E;");
    expect(msg.css).toContain(`--vk-radius-md: ${customTokens.radius.md}px;`);
    expect(msg.bridgeCss).toContain("--nb-primary:");
  });

  it("stage doc for a different slug differs in #vk-kit and exposes the 6 kit sections", () => {
    const clayTokens = resolveDesignTokens(null, null, "claymorphism");
    const brutalTokens = resolveDesignTokens(null, null, "neo-brutalism");

    const clayDoc = buildStageDoc({
      slug: "claymorphism",
      tokens: clayTokens,
      platform: "web",
      nonce: "same-nonce",
    });
    const brutalDoc = buildStageDoc({
      slug: "neo-brutalism",
      tokens: brutalTokens,
      platform: "web",
      nonce: "same-nonce",
    });

    const clayParts = extractStageParts(clayDoc);
    const brutalParts = extractStageParts(brutalDoc);

    expect(clayParts.kitCss.length).toBeGreaterThan(100);
    expect(brutalParts.kitCss.length).toBeGreaterThan(100);
    expect(clayParts.kitCss).not.toBe(brutalParts.kitCss);
    expect(clayParts.tokensCss).not.toBe(brutalParts.tokensCss);

    const expectedSectionIds = [...SHOWCASE_SECTION_IDS].sort();
    expect([...clayParts.sectionIds].sort()).toEqual(expectedSectionIds);
    expect([...brutalParts.sectionIds].sort()).toEqual(expectedSectionIds);

    for (const jump of SHOWCASE_QUICK_JUMPS) {
      expect(clayParts.sectionIds).toContain(jump.id);
      expect(brutalParts.sectionIds).toContain(jump.id);
    }
  });

  it("filterDesignUiStyles filters by number, name, category, and returns empty array for unmatched query", () => {
    expect(filterDesignUiStyles(DESIGN_UI_STYLES, "", "all")).toHaveLength(
      DESIGN_UI_STYLES.length,
    );

    const byName = filterDesignUiStyles(DESIGN_UI_STYLES, "glassmorphism", "all");
    expect(byName.map((s) => s.slug)).toEqual(["glassmorphism"]);

    const byCategoryAndQuery = filterDesignUiStyles(
      DESIGN_UI_STYLES,
      "glass",
      "Translucent & Fluid",
    );
    expect(byCategoryAndQuery.map((s) => s.slug)).toEqual([
      "glassmorphism",
      "liquid-glass",
    ]);

    expect(
      filterDesignUiStyles(DESIGN_UI_STYLES, "tidak-ada-gaya-ini", "all"),
    ).toEqual([]);
  });

  it("buildStageDocKey produces a fresh key when simulation revision increments for manual reload", () => {
    const k0 = buildStageDocKey({
      slug: "maximalism",
      platform: "web",
      hasMotionRuntime: true,
      revision: 0,
    });
    const k1 = buildStageDocKey({
      slug: "maximalism",
      platform: "web",
      hasMotionRuntime: true,
      revision: 1,
    });
    expect(k0).toBe("maximalism:web:m1:0");
    expect(k1).toBe("maximalism:web:m1:1");
    expect(k0).not.toBe(k1);
  });

  it("preserves controlled props in uncontrolled pattern/tone resolvers until locally overridden and skips reload on same style", () => {
    expect(resolveUncontrolledPatternId("dot-grid", undefined, null)).toBe("dot-grid");
    expect(resolveUncontrolledPatternId("dot-grid", undefined, "diagonal-hatch")).toBe(
      "diagonal-hatch",
    );
    expect(
      resolveUncontrolledPatternId("dot-grid", () => {}, "diagonal-hatch"),
    ).toBe("dot-grid");

    expect(resolveUncontrolledPatternTone("colored", undefined, null)).toBe("colored");
    expect(resolveUncontrolledPatternTone("colored", undefined, "neutral")).toBe("neutral");
    expect(
      resolveUncontrolledPatternTone("colored", () => {}, "neutral"),
    ).toBe("colored");

    expect(resolveShouldResetFrameOnFullscreenStyle("glassmorphism", "glassmorphism")).toBe(
      false,
    );
    expect(resolveShouldResetFrameOnFullscreenStyle("glassmorphism", "claymorphism")).toBe(
      true,
    );
  });

  it("resolveStylePreviewClasses returns authentic kit card, badge, and primary/secondary button classes for all 6 styles", () => {
    const nb = resolveStylePreviewClasses("neo-brutalism");
    expect(nb.prefix).toBe("nb");
    expect(nb.cardClass).toBe("nb-card vk-card");
    expect(nb.badgeClass).toBe("nb-badge nb-badge--pill");
    expect(nb.primaryBtnClass).toBe("nb-btn nb-btn--primary nb-btn--sm vk-btn vk-btn--primary vk-btn--sm");
    expect(nb.secondaryBtnClass).toBe("nb-btn nb-btn--white nb-btn--sm vk-btn vk-btn--secondary vk-btn--sm");

    const gl = resolveStylePreviewClasses("glassmorphism");
    expect(gl.prefix).toBe("gl");
    expect(gl.primaryBtnClass).toBe("gl-btn gl-btn--primary gl-btn--sm vk-btn vk-btn--primary vk-btn--sm");
    expect(gl.secondaryBtnClass).toBe("gl-btn gl-btn--sm vk-btn vk-btn--secondary vk-btn--sm");

    const nm = resolveStylePreviewClasses("neumorphism");
    expect(nm.prefix).toBe("nm");
    expect(nm.primaryBtnClass).toBe("nm-btn nm-btn--primary nm-btn--sm vk-btn vk-btn--primary vk-btn--sm");
    expect(nm.secondaryBtnClass).toBe("nm-btn nm-btn--sm vk-btn vk-btn--secondary vk-btn--sm");

    for (const slug of ["claymorphism", "liquid-glass", "maximalism"] as const) {
      const cls = resolveStylePreviewClasses(slug);
      expect(cls.cardClass).toContain(`${cls.prefix}-card`);
      expect(cls.primaryBtnClass).toContain(`${cls.prefix}-btn--primary`);
      expect(cls.secondaryBtnClass).toContain(`${cls.prefix}-btn--white`);
    }
  });

  it("threads effectLevel and radiusPreset into buildStageDocKey, buildStageDoc, and buildTokenPatchMessage", () => {
    const calmKey = buildStageDocKey({
      slug: "neo-brutalism",
      platform: "web",
      hasMotionRuntime: true,
      effectLevel: "calm",
      revision: 1,
    });
    const expKey = buildStageDocKey({
      slug: "neo-brutalism",
      platform: "web",
      hasMotionRuntime: true,
      effectLevel: "expressive",
      revision: 1,
    });
    expect(calmKey).not.toBe(expKey);

    const roundTokens = resolveDesignTokens(
      null,
      { radiusPreset: "round", effectLevel: "calm" },
      "neo-brutalism",
    );
    const stageDoc = buildStageDoc({
      slug: "neo-brutalism",
      tokens: roundTokens,
      platform: "web",
      effectLevel: "calm",
      radiusPreset: "round",
      motionRuntimeCode: "window.__vkTest=1;",
    });
    expect(stageDoc).toContain("&quot;lenis&quot;:{&quot;enabled&quot;:false");
    expect(stageDoc).toContain(`--nb-radius: ${roundTokens.radius.md}px;`);

    const patch = buildTokenPatchMessage(roundTokens, "web", "neo-brutalism", {
      effectLevel: "calm",
      radiusPreset: "round",
    });
    expect(patch.css).toContain("--vk-btn-hover-transform: none;");
    expect(patch.css).toContain(`--vk-dna-radius-card: ${roundTokens.radius.md}px;`);
    expect(patch.bridgeCss).toContain(`--nb-radius: ${roundTokens.radius.md}px;`);
  });
});
