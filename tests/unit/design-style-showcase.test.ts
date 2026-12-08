import vm from "node:vm";
import { parse, parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { DESIGN_KIT_ASSETS } from "@/design/kits";
import { renderBackgroundPatternCss } from "@/design/render";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import {
  BANNED_EM_DASH,
  BANNED_EMOJI_RE,
  SHOWCASE_SECTION_IDS,
  SHOWCASE_SECTIONS,
} from "@/design/styles/kit/conformance";
import { STYLE_KIT_SPECS } from "@/design/styles/kit/registry";
import {
  renderStyleShowcaseBody,
  renderStyleShowcaseDocument,
} from "@/design/styles/kit/showcase";
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const TEST_FOUNDATIONS = ["ramp", "railway", "editorial-tegas"] as const;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | undefined {
  return el.attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())?.value;
}

function getElementText(el: Element): string {
  return el.childNodes
    .map((n) =>
      n.nodeName === "#text"
        ? (n as DefaultTreeAdapterTypes.TextNode).value
        : isElement(n)
          ? getElementText(n)
          : "",
    )
    .join("");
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

function extractDocumentAssets(docHtml: string): {
  stylesById: Map<string, string>;
  scripts: Array<{ id?: string; nonce?: string; text: string }>;
} {
  const doc = parse(docHtml);
  const stylesById = new Map<string, string>();
  const scripts: Array<{ id?: string; nonce?: string; text: string }> = [];

  walkDom(doc, (el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === "style") {
      const id = getAttr(el, "id");
      if (id) stylesById.set(id, getElementText(el));
    } else if (tag === "script") {
      scripts.push({
        id: getAttr(el, "id"),
        nonce: getAttr(el, "nonce"),
        text: getElementText(el),
      });
    }
  });

  return { stylesById, scripts };
}

describe("DesignKit Style Showcase (6 Official Kit Assets)", () => {
  it("exports the 6 official showcase section ids and metadata matching design/*.zip", () => {
    expect(SHOWCASE_SECTION_IDS).toEqual([
      "foundation",
      "interface",
      "layout",
      "icons",
      "diagram",
      "motion",
    ]);
    expect(SHOWCASE_SECTIONS.map((s) => s.id)).toEqual([...SHOWCASE_SECTION_IDS]);
  });

  it("renders authentic 6-section catalog body + SVG sprite for all 6 official styles", () => {
    for (const style of DESIGN_UI_STYLES) {
      const tokens = resolveDesignTokens(null, null, style.slug);
      const body = renderStyleShowcaseBody({
        slug: style.slug,
        tokens,
        platform: "web",
      });
      const fragment = parseFragment(body);
      const sectionIds = new Set<string>();

      walkDom(fragment, (el) => {
        if (el.tagName.toLowerCase() === "section") {
          const id = getAttr(el, "id");
          if (id) sectionIds.add(id);
        }
      });

      for (const expectedId of SHOWCASE_SECTION_IDS) {
        expect(sectionIds.has(expectedId), `${style.slug} missing #${expectedId}`).toBe(
          true,
        );
      }
      expect(body).toContain("<svg");
      expect(body).not.toContain(BANNED_EM_DASH);
      expect(body).not.toMatch(BANNED_EMOJI_RE);
    }
  });

  it("injects native tokens, baseCss, extrasCss, optional palette bridge, and background patterns cleanly", () => {
    for (const { slug } of STYLE_KIT_SPECS) {
      const nativeTokens = resolveDesignTokens(null, null, slug);
      const staticDoc = renderStyleShowcaseDocument({
        slug,
        tokens: nativeTokens,
        platform: "web",
        interactive: false,
        hasCustomPalette: false,
      });
      const staticAssets = extractDocumentAssets(staticDoc.html);
      expect(staticAssets.stylesById.get("vk-tokens")).toContain("--vk-color-primary:");
      expect(staticAssets.stylesById.get("vk-kit-base")?.length).toBeGreaterThan(1000);
      expect(staticAssets.stylesById.get("vk-kit-bridge")).toBe("");
      expect(staticAssets.scripts).toHaveLength(0);
      expect(staticDoc.html).toContain("script-src 'none'");

      for (const foundationSlug of TEST_FOUNDATIONS) {
        const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
          (f) => f.slug === foundationSlug,
        )!;
        const customTokens = resolveDesignTokens(foundation, null, slug);
        const doc = renderStyleShowcaseDocument({
          slug,
          tokens: customTokens,
          platform: "web",
          interactive: false,
          hasCustomPalette: true,
          backgroundPattern: "grid",
        });
        const assets = extractDocumentAssets(doc.html);
        expect(assets.stylesById.get("vk-kit-bridge")?.length).toBeGreaterThan(20);
        expect(assets.stylesById.get("vk-pattern")).toContain("background-image");
        expect(doc.html).toContain('data-vk-pattern="grid"');
      }
    }
  });

  it("interactive bridge validates ev.source, handles vk-scroll-to, vk-set-vars (with bridgeCss + mode), vk-set-pattern, and rejects unsafe CSS", () => {
    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    const railway = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "railway")!;
    const tokens = resolveDesignTokens(null, null, "neo-brutalism");

    const interactiveDoc = renderStyleShowcaseDocument({
      slug: "neo-brutalism",
      tokens,
      platform: "web",
      interactive: true,
    });
    const assets = extractDocumentAssets(interactiveDoc.html);
    expect(assets.scripts).toHaveLength(1);
    expect(assets.scripts[0]?.nonce).toBe(interactiveDoc.nonce);
    expect(interactiveDoc.html).toContain(
      `script-src 'nonce-${interactiveDoc.nonce}'`,
    );

    let listener: ((ev: { source: unknown; data: unknown }) => void) | null = null;
    const scrollCalls: Array<{ id: string; behavior: string }> = [];
    const tokensStyleEl = { textContent: "INITIAL_TOKENS" };
    const bridgeStyleEl = { textContent: "" };
    const patternStyleEl = { textContent: "" };
    const rootAttrs = new Map<string, string>();
    const bodyAttrs = new Map<string, string>();
    const parentWindow = { id: "parent" };
    let reducedMotionEnabled = false;

    const sandbox = {
      setTimeout,
      clearTimeout,
      window: {
        parent: parentWindow,
        addEventListener(
          type: string,
          cb: (ev: { source: unknown; data: unknown }) => void,
        ) {
          if (type === "message") listener = cb;
        },
        matchMedia() {
          return { matches: reducedMotionEnabled };
        },
      },
      document: {
        documentElement: {
          setAttribute(k: string, v: string) {
            rootAttrs.set(k, v);
          },
          getAttribute(k: string) {
            return rootAttrs.get(k) ?? null;
          },
          removeAttribute(k: string) {
            rootAttrs.delete(k);
          },
        },
        body: {
          setAttribute(k: string, v: string) {
            bodyAttrs.set(k, v);
          },
          getAttribute(k: string) {
            return bodyAttrs.get(k) ?? null;
          },
          removeAttribute(k: string) {
            bodyAttrs.delete(k);
          },
        },
        querySelectorAll() {
          return [];
        },
        getElementById(id: string) {
          if (id === "vk-tokens") return tokensStyleEl;
          if (id === "vk-kit-bridge") return bridgeStyleEl;
          if (id === "vk-pattern") return patternStyleEl;
          if (id === "diagram" || id === "motion") {
            return {
              scrollIntoView(opts: { behavior: string }) {
                scrollCalls.push({ id, behavior: opts.behavior });
              },
            };
          }
          return null;
        },
      },
    };

    vm.runInNewContext(assets.scripts[0]!.text, sandbox);
    expect(listener).not.toBeNull();

    listener!({
      source: { id: "stranger" },
      data: { type: "vk-set-vars", css: ":root { --vk-color-bg: #000000; }" },
    });
    expect(tokensStyleEl.textContent).toBe("INITIAL_TOKENS");

    listener!({
      source: parentWindow,
      data: { type: "vk-scroll-to", sectionId: "diagram" },
    });
    reducedMotionEnabled = true;
    listener!({
      source: parentWindow,
      data: { type: "vk-scroll-to", sectionId: "motion" },
    });
    expect(scrollCalls).toEqual([
      { id: "diagram", behavior: "smooth" },
      { id: "motion", behavior: "auto" },
    ]);

    const maliciousPayloads = [
      '@import url("https://evil.test/x.css");',
      "body { background: red; }",
      ":root { --vk-color-bg: url(https://evil.test/x.png); }",
      ":root { --vk-color-bg: #000000; </style><script>alert(1)</script> }",
      ":root { --vk-color-bg: expression(alert(1)); }",
      ":root { --vk-color-bg: #000000; /* comment */ }",
    ];
    for (const badCss of maliciousPayloads) {
      listener!({
        source: parentWindow,
        data: { type: "vk-set-vars", css: badCss },
      });
      expect(tokensStyleEl.textContent).toBe("INITIAL_TOKENS");
    }

    const railwayTokens = resolveDesignTokens(railway, null, "neo-brutalism");
    const railwayVars = renderCssVariables(railwayTokens, "web", "neo-brutalism");
    const rampBridge = `:root, [data-theme="dark"] {\n  --nb-primary: ${ramp.tokens.color.primary};\n}\nbody .nb-btn--primary { background: ${ramp.tokens.color.primary}; color: #ffffff; }`;

    listener!({
      source: parentWindow,
      data: {
        type: "vk-set-vars",
        css: railwayVars,
        bridgeCss: rampBridge,
        mode: "light",
      },
    });
    expect(tokensStyleEl.textContent).toContain(`--vk-color-primary: ${railwayTokens.color.primary};`);
    expect(bridgeStyleEl.textContent).toContain(`--nb-primary: ${ramp.tokens.color.primary};`);
    expect(bridgeStyleEl.textContent).toContain(":root");
    expect(bridgeStyleEl.textContent).toContain("body .nb-btn--primary");
    expect(rootAttrs.has("data-theme")).toBe(false);

    listener!({
      source: parentWindow,
      data: {
        type: "vk-set-vars",
        css: railwayVars,
        bridgeCss: `:root { --nb-primary: ${ramp.tokens.color.primary}; }`,
        mode: "dark",
      },
    });
    expect(rootAttrs.get("data-theme")).toBe("dark");

    // Invalid nonces passed to renderStyleShowcaseDocument must be rejected and replaced with a safe nonce
    const badNonceDoc = renderStyleShowcaseDocument({
      slug: "neo-brutalism",
      tokens,
      platform: "web",
      interactive: true,
      nonce: "bad'nonce;alert(1)",
    });
    expect(badNonceDoc.nonce).toMatch(/^[A-Za-z0-9+/=_-]{16,128}$/);
    expect(badNonceDoc.html).not.toContain("bad'nonce");

    listener!({
      source: parentWindow,
      data: {
        type: "vk-set-pattern",
        pattern: "dots",
        tone: "colored",
        css: renderBackgroundPatternCss({
          uiStyle: "neo-brutalism",
          patternId: "dots",
          tone: "colored",
        }),
      },
    });
    expect(bodyAttrs.get("data-vk-pattern")).toBe("dots");
    expect(patternStyleEl.textContent).toContain("background-image");
    expect(patternStyleEl.textContent).toContain(
      'html[data-theme="dark"] body[data-vk-pattern="dots"][data-vk-pattern-tone="colored"]',
    );

    listener!({
      source: parentWindow,
      data: {
        type: "vk-set-pattern",
        pattern: "none",
        css: "",
      },
    });
    expect(bodyAttrs.has("data-vk-pattern")).toBe(false);
    expect(patternStyleEl.textContent).toBe("");

    listener!({
      source: parentWindow,
      data: {
        type: "vk-set-pattern",
        pattern: "none",
        css: renderBackgroundPatternCss({
          uiStyle: "maximalism",
          patternId: "none",
        }),
      },
    });
    expect(patternStyleEl.textContent).toContain(
      "body.vk-style-maximalism:not([data-vk-pattern])",
    );
  });

  it("ensures claymorphism switch slides horizontally and all 6 kits preserve clean dark-mode button/badge contrast", () => {
    const clayCss = DESIGN_KIT_ASSETS.claymorphism.baseCss;
    expect(clayCss).toContain(".cl-check input.cl-switch{");
    expect(clayCss).toContain(".cl-check input.cl-switch::after{");
    expect(clayCss).toContain("clip-path:none");
    expect(clayCss).toContain("translateX(28px)");
    expect(clayCss).toContain('[data-theme="dark"] .cl-btn--white');

    const liquidCss = DESIGN_KIT_ASSETS["liquid-glass"].baseCss;
    expect(liquidCss).toMatch(/\[data-theme="dark"\] \.nb-btn\{[^}]*box-shadow:var\(--nb-shadow-sm\)/);
    expect(liquidCss).toContain('[data-theme="dark"] .nb-badge');

    expect(DESIGN_KIT_ASSETS["neo-brutalism"].baseCss).toContain('[data-theme="dark"] .nb-btn--ghost');
    expect(DESIGN_KIT_ASSETS.maximalism.baseCss).toContain('[data-theme="dark"] .mx-btn--ghost');
  });

  it("applies effectLevel motion profile and radiusPreset bridge to showcase documents", () => {
    const tokens = resolveDesignTokens(
      null,
      { radiusPreset: "round", effectLevel: "calm" },
      "claymorphism",
    );
    const doc = renderStyleShowcaseDocument({
      slug: "claymorphism",
      tokens,
      platform: "web",
      effectLevel: "calm",
      radiusPreset: "round",
      interactive: true,
    });
    expect(doc.html).toContain("&quot;lenis&quot;:{&quot;enabled&quot;:false");
    expect(doc.html).toContain(`--cl-r-card: ${tokens.radius.lg}px;`);
    expect(doc.html).toContain(`--vk-dna-radius-card: ${tokens.radius.md}px;`);
  });
});
