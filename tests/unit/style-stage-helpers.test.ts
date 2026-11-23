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
  hasSignatureTarget: boolean;
} {
  const doc = parse(docHtml);
  let kitCss = "";
  let tokensCss = "";
  const sectionIds: string[] = [];
  let hasSignatureTarget = false;

  walkDom(doc, (el) => {
    const tag = el.tagName.toLowerCase();
    const id = getAttr(el, "id");
    if (tag === "style" && id === "vk-kit") {
      kitCss = getText(el);
    }
    if (tag === "style" && id === "vk-tokens") {
      tokensCss = getText(el);
    }
    if (id && id.startsWith("vk-sec-")) {
      sectionIds.push(id);
    }
    if (
      id === "vk-sec-khas" &&
      getAttr(el, "data-vk-showcase-signature") !== undefined
    ) {
      hasSignatureTarget = true;
    }
  });

  return { kitCss, tokensCss, sectionIds, hasSignatureTarget };
}

describe("style-stage-helpers", () => {
  const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;

  it("moveStyleSelection wraps at both ends and respects the filtered order", () => {
    const filteredOrder: readonly DesignUiStyleSlug[] = [
      "minimalism",
      "glassmorphism",
      "neubrutalism",
    ];

    expect(moveStyleSelection(filteredOrder, "minimalism", "ArrowUp")).toBe(
      "neubrutalism",
    );
    expect(moveStyleSelection(filteredOrder, "neubrutalism", "ArrowDown")).toBe(
      "minimalism",
    );
    expect(moveStyleSelection(filteredOrder, "minimalism", "ArrowDown")).toBe(
      "glassmorphism",
    );
    expect(moveStyleSelection(filteredOrder, "neubrutalism", "ArrowUp")).toBe(
      "glassmorphism",
    );
    expect(moveStyleSelection(filteredOrder, "glassmorphism", "Home")).toBe(
      "minimalism",
    );
    expect(moveStyleSelection(filteredOrder, "minimalism", "End")).toBe(
      "neubrutalism",
    );

    // Unknown or filtered-out current falls back to the first item in filtered order
    expect(moveStyleSelection(filteredOrder, "pixel-art-8bit", "ArrowDown")).toBe(
      "minimalism",
    );
    expect(moveStyleSelection(filteredOrder, "pixel-art-8bit", "ArrowUp")).toBe(
      "minimalism",
    );

    // Empty order keeps current selection unchanged
    expect(moveStyleSelection([], "glassmorphism", "ArrowDown")).toBe(
      "glassmorphism",
    );
    expect(moveStyleSelection([], "glassmorphism", "Home")).toBe(
      "glassmorphism",
    );

    // Single-item list stays on the single item
    expect(moveStyleSelection(["brutalism"], "brutalism", "ArrowUp")).toBe(
      "brutalism",
    );
    expect(moveStyleSelection(["brutalism"], "brutalism", "ArrowDown")).toBe(
      "brutalism",
    );
  });

  it("buildStageDoc is stable for equal inputs", () => {
    const tokens = resolveDesignTokens(ramp, null, "minimalism");
    const docA = buildStageDoc({
      slug: "minimalism",
      tokens,
      platform: "web",
    });
    const docB = buildStageDoc({
      slug: "minimalism",
      tokens,
      platform: "web",
    });

    expect(stripRandomNonce(docA)).toBe(stripRandomNonce(docB));
    expect(docA).toContain('id="vk-showcase-bridge"');
    expect(docA).toContain("script-src 'nonce-");

    const deterministicA = buildStageDoc({
      slug: "minimalism",
      tokens,
      platform: "web",
      nonce: "fixed-stage-nonce",
    });
    const deterministicB = buildStageDoc({
      slug: "minimalism",
      tokens,
      platform: "web",
      nonce: "fixed-stage-nonce",
    });
    expect(deterministicA).toBe(deterministicB);
    expect(deterministicA).toContain("script-src 'nonce-fixed-stage-nonce'");
    expect(deterministicA).toContain(
      '<script nonce="fixed-stage-nonce" id="vk-showcase-bridge">',
    );

    const mobileDoc = buildStageDoc({
      slug: "minimalism",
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
      "neubrutalism",
    );
    const msg = buildTokenPatchMessage(customTokens, "mobile", "neubrutalism");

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
  });

  it("stage doc for a different slug differs in #vk-kit but not in the body section ids", () => {
    const minimalTokens = resolveDesignTokens(ramp, null, "minimalism");
    const brutalTokens = resolveDesignTokens(ramp, null, "neubrutalism");

    const minimalDoc = buildStageDoc({
      slug: "minimalism",
      tokens: minimalTokens,
      platform: "web",
      nonce: "same-nonce",
    });
    const brutalDoc = buildStageDoc({
      slug: "neubrutalism",
      tokens: brutalTokens,
      platform: "web",
      nonce: "same-nonce",
    });

    const minimalParts = extractStageParts(minimalDoc);
    const brutalParts = extractStageParts(brutalDoc);

    expect(minimalParts.kitCss.length).toBeGreaterThan(100);
    expect(brutalParts.kitCss.length).toBeGreaterThan(100);
    expect(minimalParts.kitCss).not.toBe(brutalParts.kitCss);
    expect(minimalParts.tokensCss).not.toBe(brutalParts.tokensCss);

    const expectedSectionIds = [
      ...SHOWCASE_SECTION_IDS.map((id) => `vk-sec-${id}`),
      "vk-sec-khas",
    ].sort();
    expect([...minimalParts.sectionIds].sort()).toEqual(expectedSectionIds);
    expect([...brutalParts.sectionIds].sort()).toEqual(expectedSectionIds);
    expect(minimalParts.hasSignatureTarget).toBe(true);
    expect(brutalParts.hasSignatureTarget).toBe(true);

    // Every quick-jump target id resolves to an actual #vk-sec-<id> element in the document
    for (const jump of SHOWCASE_QUICK_JUMPS) {
      expect(minimalParts.sectionIds).toContain(`vk-sec-${jump.id}`);
      expect(brutalParts.sectionIds).toContain(`vk-sec-${jump.id}`);
    }
  });

  it("filterDesignUiStyles filters by number, name, category, and returns empty array for unmatched query", () => {
    expect(filterDesignUiStyles(DESIGN_UI_STYLES, "", "all")).toHaveLength(
      DESIGN_UI_STYLES.length,
    );

    const byNumber = filterDesignUiStyles(DESIGN_UI_STYLES, "16", "all");
    expect(byNumber.map((s) => s.slug)).toEqual(["pixel-art-8bit"]);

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
      slug: "scrollytelling",
      platform: "web",
      hasMotionRuntime: true,
      revision: 0,
    });
    const k1 = buildStageDocKey({
      slug: "scrollytelling",
      platform: "web",
      hasMotionRuntime: true,
      revision: 1,
    });
    expect(k0).toBe("scrollytelling:web:m1:0");
    expect(k1).toBe("scrollytelling:web:m1:1");
    expect(k0).not.toBe(k1);
  });
});
