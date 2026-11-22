import vm from "node:vm";
import * as csstree from "css-tree";
import { parse, parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, it } from "vitest";
import { contrastRatio, isValidHexColor, mixHex } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { lintDesignPage } from "@/design/lint";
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
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";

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
  allStyles: string[];
  scripts: Array<{ id?: string; nonce?: string; text: string }>;
} {
  const doc = parse(docHtml);
  const stylesById = new Map<string, string>();
  const allStyles: string[] = [];
  const scripts: Array<{ id?: string; nonce?: string; text: string }> = [];

  walkDom(doc, (el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === "style") {
      const text = getElementText(el);
      allStyles.push(text);
      const id = getAttr(el, "id");
      if (id) stylesById.set(id, text);
    } else if (tag === "script") {
      scripts.push({
        id: getAttr(el, "id"),
        nonce: getAttr(el, "nonce"),
        text: getElementText(el),
      });
    }
  });

  return { stylesById, allStyles, scripts };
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

function parseCssVars(tokensCss: string): Map<string, string> {
  const map = new Map<string, string>();
  const ast = csstree.parse(tokensCss);
  csstree.walk(ast, {
    visit: "Declaration",
    enter(decl) {
      if (decl.property.startsWith("--vk-")) {
        map.set(decl.property, csstree.generate(decl.value).trim());
      }
    },
  });
  return map;
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      parts.push(input.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(input.slice(start).trim());
  return parts;
}

function resolveColorValue(
  rawVal: string,
  vars: Map<string, string>,
  backdropHex: string,
): string | null {
  const val = rawVal.trim();
  if (isValidHexColor(val)) return val.toUpperCase();
  if (val.toLowerCase() === "transparent") return backdropHex;

  const varMatch = /^var\(\s*(--vk-[a-z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)$/i.exec(val);
  if (varMatch) {
    const tokenVal = vars.get(varMatch[1]!);
    if (tokenVal) return resolveColorValue(tokenVal, vars, backdropHex);
    if (varMatch[2]) return resolveColorValue(varMatch[2], vars, backdropHex);
    return null;
  }

  const mixMatch = /^color-mix\(\s*in\s+srgb\s*,\s*(.+)\)$/i.exec(val);
  if (mixMatch) {
    const parts = splitTopLevelCommas(mixMatch[1]!);
    if (parts.length !== 2) return null;
    const parseSide = (side: string): { expr: string; pct?: number } => {
      const m = /^(.*?)\s+(\d+(?:\.\d+)?)%\s*$/.exec(side);
      if (m) return { expr: m[1]!.trim(), pct: Number(m[2]) };
      return { expr: side.trim() };
    };
    const left = parseSide(parts[0]!);
    const right = parseSide(parts[1]!);
    const leftPct =
      left.pct ?? (right.pct !== undefined ? 100 - right.pct : 50);
    const leftHex = resolveColorValue(left.expr, vars, backdropHex);
    const rightHex = resolveColorValue(right.expr, vars, backdropHex);
    if (!leftHex || !rightHex) return null;
    return mixHex(rightHex, leftHex, leftPct / 100);
  }

  return null;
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

  it("showcase body and full static document survive sanitizeDesignHtml with an empty sanitized list", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      for (const foundationSlug of TEST_FOUNDATIONS) {
        const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
          (f) => f.slug === foundationSlug,
        )!;
        const tokens = resolveDesignTokens(foundation, null, slug);
        for (const platform of ["web", "mobile"] as const) {
          const body = renderStyleShowcaseBody({ slug, tokens, platform });
          expect(sanitizeDesignHtml(body).sanitized).toEqual([]);

          const doc = renderStyleShowcaseDocument({
            slug,
            tokens,
            platform,
            interactive: false,
          });
          expect(sanitizeDesignHtml(doc.html).sanitized).toEqual([]);
        }
      }
    }
  });

  it("lintDesignPage on showcase body and extracted document CSS passes with zero errors and zero warnings", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      for (const foundationSlug of TEST_FOUNDATIONS) {
        const foundation = DEFAULT_DESIGN_FOUNDATIONS.find(
          (f) => f.slug === foundationSlug,
        )!;
        const tokens = resolveDesignTokens(foundation, null, slug);
        for (const platform of ["web", "mobile"] as const) {
          const body = renderStyleShowcaseBody({ slug, tokens, platform });
          const cleanBody = sanitizeDesignHtml(body);
          const bodyLint = lintDesignPage({
            html: cleanBody.html,
            cssText: cleanBody.cssText,
            visibleText: cleanBody.visibleText,
            plannedStates: ["empty", "loading", "error", "success"],
            platform,
            uiStyle: slug,
            sanitized: cleanBody.sanitized,
          });

          expect(bodyLint.errors).toEqual([]);
          expect(bodyLint.warnings).toEqual([]);
          expect(bodyLint.info ?? []).toEqual([]);

          const doc = renderStyleShowcaseDocument({
            slug,
            tokens,
            platform,
            interactive: false,
          });
          const assets = extractDocumentAssets(doc.html);
          const tokensCss = assets.stylesById.get("vk-tokens") ?? "";
          const kitCss = assets.stylesById.get("vk-kit") ?? "";
          expect(tokensCss).toContain("--vk-color-primary:");
          expect(kitCss).toContain(".vk-btn");

          const docLint = lintDesignPage({
            html: cleanBody.html,
            cssText: `${kitCss}\n${tokensCss}\n${cleanBody.cssText}`,
            visibleText: cleanBody.visibleText,
            plannedStates: ["empty", "loading", "error", "success"],
            platform,
            uiStyle: slug,
            sanitized: cleanBody.sanitized,
          });

          expect(docLint.errors).toEqual([]);
          // #vk-tokens defines --vk-* color variables (L12 counts hex values in declarations) and base.ts
          // sets default pill 999px before pixel-art-8bit skin overrides it to 0px (L20); every other
          // lint rule (L10, L11, L13, L14, L15, L16, L17, L18, L19) must remain strictly zero-warning.
          const unexpectedWarnings = docLint.warnings.filter(
            (w) =>
              w.rule !== "L12" &&
              !(slug === "pixel-art-8bit" && w.rule === "L20"),
          );
          expect(unexpectedWarnings).toEqual([]);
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

  it("anti-slop scan and assertShowcaseConformance pass on extracted document CSS and catch violations", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
      const tokens = resolveDesignTokens(ramp, null, slug);
      const doc = renderStyleShowcaseDocument({
        slug,
        tokens,
        platform: "web",
        interactive: false,
      });
      const assets = extractDocumentAssets(doc.html);
      const clean = sanitizeDesignHtml(doc.html);

      expect(doc.html).not.toContain(BANNED_EM_DASH);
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
          cssText: assets.allStyles.join("\n"),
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

  it("actual CSS skin pairs (btn-primary, btn-secondary, btn-danger, chip, chip-active, badge, alert ok/warn/danger/info, tab-active, tab-inactive, glass pane) meet WCAG AA (>= 4.5) across all 25 foundations x 4 pilot styles", () => {
    const componentTargets: ReadonlyArray<{
      name: string;
      selectors: readonly string[];
    }> = [
      { name: "btn-primary", selectors: [".vk-btn", ".vk-btn--primary"] },
      { name: "btn-secondary", selectors: [".vk-btn", ".vk-btn--secondary"] },
      { name: "btn-danger", selectors: [".vk-btn", ".vk-btn--danger"] },
      { name: "chip", selectors: [".vk-chip"] },
      { name: "chip-active", selectors: [".vk-chip", '.vk-chip[data-active="true"]'] },
      { name: "badge", selectors: [".vk-badge"] },
      { name: "alert-info", selectors: [".vk-alert", ".vk-alert--info"] },
      { name: "alert-success", selectors: [".vk-alert", ".vk-alert--success"] },
      { name: "alert-warning", selectors: [".vk-alert", ".vk-alert--warning"] },
      { name: "alert-danger", selectors: [".vk-alert", ".vk-alert--danger"] },
      { name: "tab-inactive", selectors: [".vk-tab-label"] },
      {
        name: "tab-active",
        selectors: [".vk-tab-label", ".vk-tab-input:checked+.vk-tab-label"],
      },
      { name: "card", selectors: [".vk-card"] },
      { name: "card-flat", selectors: [".vk-card", ".vk-card--flat"] },
      { name: "card-raised", selectors: [".vk-card", ".vk-card--raised"] },
      { name: "toast", selectors: [".vk-toast"] },
      { name: "dialog-preview", selectors: [".vk-dialog-preview"] },
      { name: "glass-pane", selectors: [".vk-sig-glass-pane"] },
    ];

    const kitCssBySlug = new Map<string, csstree.CssNode>();
    for (const slug of PILOT_STYLE_SLUGS) {
      const sampleTokens = resolveDesignTokens(
        DEFAULT_DESIGN_FOUNDATIONS[0]!,
        null,
        slug,
      );
      const doc = renderStyleShowcaseDocument({
        slug,
        tokens: sampleTokens,
        platform: "web",
        interactive: false,
      });
      const assets = extractDocumentAssets(doc.html);
      kitCssBySlug.set(slug, csstree.parse(assets.stylesById.get("vk-kit") ?? ""));
    }

    const resolveFromAst = (
      ast: csstree.CssNode,
      selectorChain: readonly string[],
    ): { color?: string; backgroundColor?: string } => {
      const resolved: { color?: string; backgroundColor?: string } = {};
      csstree.walk(ast, {
        visit: "Rule",
        enter(rule) {
          if (rule.prelude.type !== "SelectorList") return;
          const ruleSelectors: string[] = [];
          for (const sel of rule.prelude.children) {
            const text = csstree.generate(sel);
            const whereMatch = /^:where\((.+)\)$/.exec(text);
            if (whereMatch) {
              for (const sub of splitTopLevelCommas(whereMatch[1]!)) {
                ruleSelectors.push(sub.replace(/\s+/g, " ").trim());
              }
            } else {
              ruleSelectors.push(text.replace(/\s+/g, " ").trim());
            }
          }
          if (!selectorChain.some((t) => ruleSelectors.includes(t))) return;
          csstree.walk(rule.block, {
            visit: "Declaration",
            enter(decl) {
              const prop = decl.property.toLowerCase();
              const val = csstree.generate(decl.value).trim();
              if (prop === "color") resolved.color = val;
              if (prop === "background-color") resolved.backgroundColor = val;
            },
          });
        },
      });
      return resolved;
    };

    const resolvedPairsBySlug = new Map<
      string,
      Array<{ name: string; color?: string; backgroundColor?: string }>
    >();
    for (const slug of PILOT_STYLE_SLUGS) {
      const ast = kitCssBySlug.get(slug)!;
      resolvedPairsBySlug.set(
        slug,
        componentTargets.map((target) => ({
          name: target.name,
          ...resolveFromAst(ast, target.selectors),
        })),
      );
    }

    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
      for (const slug of PILOT_STYLE_SLUGS) {
        const tokens = resolveDesignTokens(foundation, null, slug);
        const vars = parseCssVars(renderCssVariables(tokens, "web", slug));
        const pairs = resolvedPairsBySlug.get(slug)!;
        const worstCaseGlassBackdrop =
          slug === "glassmorphism"
            ? mixHex(tokens.color.surface, tokens.color.primary, 0.28)
            : tokens.color.surface;

        for (const target of pairs) {
          const fgHex = resolveColorValue(
            target.color ?? "var(--vk-color-text)",
            vars,
            worstCaseGlassBackdrop,
          );
          const bgHex = resolveColorValue(
            target.backgroundColor ?? "var(--vk-color-surface)",
            vars,
            worstCaseGlassBackdrop,
          );

          expect(
            fgHex,
            `${foundation.slug}/${slug}/${target.name} missing fg`,
          ).not.toBeNull();
          expect(
            bgHex,
            `${foundation.slug}/${slug}/${target.name} missing bg`,
          ).not.toBeNull();
          expect(
            contrastRatio(fgHex!, bgHex!),
            `${foundation.slug}/${slug}/${target.name} contrast (${fgHex} on ${bgHex})`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("extracted document CSS enforces loading-only infinite animation with prefers-reduced-motion override and backdrop-filter <= 2 per document", () => {
    for (const slug of PILOT_STYLE_SLUGS) {
      const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
      const tokens = resolveDesignTokens(ramp, null, slug);
      for (const platform of ["web", "mobile"] as const) {
        const doc = renderStyleShowcaseDocument({
          slug,
          tokens,
          platform,
          interactive: false,
        });
        const assets = extractDocumentAssets(doc.html);
        const combinedDocCss = assets.allStyles.join("\n");
        const ast = csstree.parse(combinedDocCss);

        let reducedMotionDisablesSpinner = false;
        let reducedMotionDisablesBtnLoading = false;
        csstree.walk(ast, {
          visit: "Atrule",
          enter(node) {
            if (
              node.name === "media" &&
              node.prelude &&
              csstree
                .generate(node.prelude)
                .includes("prefers-reduced-motion:reduce") &&
              node.block
            ) {
              csstree.walk(node.block, {
                visit: "Rule",
                enter(innerRule) {
                  const sel = csstree.generate(innerRule.prelude);
                  const blockText = csstree.generate(innerRule.block);
                  if (blockText.includes("animation:none")) {
                    if (sel.includes(".vk-spinner")) {
                      reducedMotionDisablesSpinner = true;
                    }
                    if (sel.includes(".vk-btn--loading")) {
                      reducedMotionDisablesBtnLoading = true;
                    }
                  }
                },
              });
            }
          },
        });
        expect(reducedMotionDisablesSpinner).toBe(true);
        expect(reducedMotionDisablesBtnLoading).toBe(true);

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
                if (
                  prop === "animation" ||
                  prop === "animation-iteration-count"
                ) {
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

        expect(countBackdropFilterRules(combinedDocCss)).toBeLessThanOrEqual(2);
      }
    }
  });

  it("emits 0 scripts when static and 1 nonce-protected script when interactive that validates ev.source, scrollIntoView, and vk-set-vars CSS injection", () => {
    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    const railway = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "railway")!;
    const tokens = resolveDesignTokens(ramp, null, "minimalism");
    const body = renderStyleShowcaseBody({
      slug: "minimalism",
      tokens,
      platform: "web",
    });

    // Body has 0 <script> elements
    const bodyScripts: Element[] = [];
    walkDom(parseFragment(body), (el) => {
      if (el.tagName.toLowerCase() === "script") bodyScripts.push(el);
    });
    expect(bodyScripts).toHaveLength(0);

    // Static document has 0 <script> elements
    const staticDoc = renderStyleShowcaseDocument({
      slug: "minimalism",
      tokens,
      platform: "web",
      interactive: false,
    });
    const staticAssets = extractDocumentAssets(staticDoc.html);
    expect(staticAssets.scripts).toHaveLength(0);
    expect(staticDoc.html).toContain("script-src 'none'");

    // Interactive document has exactly 1 <script nonce="...">
    const interactiveDoc = renderStyleShowcaseDocument({
      slug: "minimalism",
      tokens,
      platform: "web",
      interactive: true,
    });
    const interactiveAssets = extractDocumentAssets(interactiveDoc.html);
    expect(interactiveAssets.scripts).toHaveLength(1);
    expect(interactiveAssets.scripts[0]?.nonce).toBe(interactiveDoc.nonce);
    expect(interactiveDoc.html).toContain(
      `script-src 'nonce-${interactiveDoc.nonce}'`,
    );

    // Execute the actual injected bridge script in an isolated VM context
    let listener: ((ev: { source: unknown; data: unknown }) => void) | null = null;
    const scrollCalls: Array<{ id: string; behavior: string }> = [];
    const tokensStyleEl = { textContent: "INITIAL_TOKENS" };
    const parentWindow = { id: "parent" };
    let reducedMotionEnabled = false;

    const sandbox = {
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
        getElementById(id: string) {
          if (id === "vk-tokens") return tokensStyleEl;
          if (id.startsWith("vk-sec-")) {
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

    vm.runInNewContext(interactiveAssets.scripts[0]!.text, sandbox);
    expect(listener).not.toBeNull();

    // Untrusted source is ignored
    listener!({
      source: { id: "stranger" },
      data: { type: "vk-set-vars", css: ":root { --vk-color-bg: #000000; }" },
    });
    expect(tokensStyleEl.textContent).toBe("INITIAL_TOKENS");

    // Scroll respects prefers-reduced-motion
    listener!({
      source: parentWindow,
      data: { type: "vk-scroll-to", sectionId: "tabel" },
    });
    reducedMotionEnabled = true;
    listener!({
      source: parentWindow,
      data: { type: "vk-scroll-to", sectionId: "gerak" },
    });
    expect(scrollCalls).toEqual([
      { id: "vk-sec-tabel", behavior: "smooth" },
      { id: "vk-sec-gerak", behavior: "auto" },
    ]);

    // Malicious CSS payloads are rejected without touching #vk-tokens
    const maliciousPayloads = [
      '@import url("https://evil.test/x.css");',
      "body { background: red; }",
      ":root { --vk-color-bg: url(https://evil.test/x.png); }",
      ":root { --vk-color-bg: #000000; } body { display: none; }",
      ":root { --vk-color-bg: #000000; </style><script>alert(1)</script> }",
      ":root { --non-vk-prop: 12px; }",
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

    // Mixed valid --vk-* + non-vk-* declaration strips the non-vk property cleanly
    listener!({
      source: parentWindow,
      data: {
        type: "vk-set-vars",
        css: ":root { --vk-color-bg: #111827; --evil-custom: red; }",
      },
    });
    expect(tokensStyleEl.textContent).toContain("--vk-color-bg: #111827;");
    expect(tokensStyleEl.textContent).not.toContain("--evil-custom");

    // Real renderCssVariables output from another foundation updates #vk-tokens cleanly
    const railwayTokens = resolveDesignTokens(railway, null, "minimalism");
    const railwayVars = renderCssVariables(railwayTokens, "web", "minimalism");
    listener!({
      source: parentWindow,
      data: { type: "vk-set-vars", css: railwayVars },
    });
    expect(tokensStyleEl.textContent).toBe(railwayVars.trim());
    expect(tokensStyleEl.textContent).toContain(
      `--vk-color-primary: ${railwayTokens.color.primary};`,
    );
  });
});
