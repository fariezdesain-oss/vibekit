import * as csstree from "css-tree";
import { parseFragment } from "parse5";
import { contrastRatio, isValidHexColor } from "@/design/contrast";
import {
  expandHex6,
  getAttr,
  getTextContent,
  hasPositiveBorderRadius,
  INTERACTIVE_PSEUDO_RE,
  INTERACTIVE_SELECTOR_RE,
  isElement,
  type LintNode,
} from "@/design/lint/helpers";
import type { SanitizedItemReport } from "@/design/sanitize";
import {
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { StyleKitSpec } from "@/design/styles/kit/types";
import type { DesignLintResultJson } from "@/design/types";
import type {
  DesignPageState,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

export interface LintPageParams {
  html: string;
  cssText: string;
  sharedCss?: string | null;
  visibleText: string;
  plannedStates: readonly DesignPageState[];
  platform: DesignPlatform;
  uiStyle?: DesignUiStyleSelection | string | null;
  radiusPreset?: DesignRadiusPreset | null;
  sanitized: readonly SanitizedItemReport[];
}

export interface LintBuckets {
  errors: DesignLintResultJson["errors"];
  warnings: DesignLintResultJson["warnings"];
  info: NonNullable<DesignLintResultJson["info"]>;
}

export interface LintAnalysisContext {
  params: LintPageParams;
  isCustomStyle: boolean;
  activeStyleDef: ReturnType<typeof resolveDesignUiStyleBySlug> | null;
  activeStyleKit: StyleKitSpec | null;
  isZeroRadiusStyle: boolean;
  headings: number[];
  foundStates: Set<string>;
  usedHtmlClasses: Set<string>;
  imgWithoutAlt: number;
  inputWithoutLabel: number;
  buttonWithoutText: number;
  semanticInteractiveCount: number;
  nonSemanticFakeButtons: number;
  mobileNavTooMany: number;
  mobileSmallTouchTargets: number;
  lowContrastPairs: number;
  inlineStyleViolations: number;
  kitControlViolations: number;
  kitStyledInteractiveCount: number;
  kitStyledFieldCount: number;
  kitStyledCardCount: number;
  svgDialectViolations: number;
  seenIconModes: Set<string>;
  inlineBackdropFilterCount: number;
  inlineAccentGlowCount: number;
  opaqueShellBackgroundCount: number;
  literalColors: number;
  non4Spacing: number;
  tinyFonts: number;
  hasInteractiveButtonPseudo: boolean;
  cssStyleViolations: number;
  motionViolations: number;
  cssKeyframesCount: number;
  hasReducedMotionQuery: boolean;
  cssBackdropFilterCount: number;
  cssAccentGlowCount: number;
  modalCrudViolations: number;
  readabilityViolations: number;
  effectBudgetViolations: number;
}

export function collectLintContext(params: LintPageParams): LintAnalysisContext {
  const fragment = parseFragment(params.html);
  const headings: number[] = [];
  const foundStates = new Set<string>();
  const labelForSet = new Set<string>();
  const usedHtmlClasses = new Set<string>();
  let imgWithoutAlt = 0;
  let inputWithoutLabel = 0;
  let buttonWithoutText = 0;
  let semanticInteractiveCount = 0;
  let nonSemanticFakeButtons = 0;
  let mobileNavTooMany = 0;
  let mobileSmallTouchTargets = 0;
  let lowContrastPairs = 0;
  let inlineStyleViolations = 0;

  const isCustomStyle = isCustomDesignUiStyle(params.uiStyle);
  const activeStyleDef =
    !isCustomStyle && params.uiStyle
      ? resolveDesignUiStyleBySlug(params.uiStyle)
      : null;
  const activeStyleKit = activeStyleDef
    ? resolveStyleKit(activeStyleDef.slug)
    : null;
  const isZeroRadiusStyle =
    activeStyleKit?.dna.shape.card === "0px" &&
    params.radiusPreset !== "round";

  let kitControlViolations = 0;
  let kitStyledInteractiveCount = 0;
  let kitStyledFieldCount = 0;
  let kitStyledCardCount = 0;
  let svgDialectViolations = 0;
  const seenIconModes = new Set<string>();
  let inlineBackdropFilterCount = 0;
  let inlineAccentGlowCount = 0;
  let opaqueShellBackgroundCount = 0;

  const hasAnyClassPrefix = (cls: string, re: RegExp) => re.test(cls);
  const kitPrefixPattern = activeStyleKit
    ? activeStyleKit.prefix
    : "(?:nb|cl|gl|mx|nm)";
  const KIT_BTN_CLASS_RE = new RegExp(
    `\\b(?:vk-(?:btn|chip|dropdown-option)|${kitPrefixPattern}-(?:btn|chip))\\b`,
  );
  const KIT_FIELD_CTRL_CLASS_RE = new RegExp(
    `\\b(?:vk-(?:input|select|textarea|check|radio|switch|range|tab-input)|${kitPrefixPattern}-(?:input|select|textarea|check|radio|switch|range))\\b`,
  );
  const KIT_CARD_SAFE_CLASS_RE = new RegExp(
    `\\b(?:vk-(?:card|showcase|chart|state|alert|toast|dialog-preview|accordion|tab-panel|sidebar|table-wrap|sig-)|${kitPrefixPattern}-(?:card|stat|alert|toast|accordion|sidebar|bento|split|section|panel))\\b`,
  );

  const collectLabels = (node: LintNode) => {
    if (isElement(node) && node.tagName.toLowerCase() === "label") {
      const f = getAttr(node, "for");
      if (f) labelForSet.add(f);
    }
    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      node.childNodes.forEach(collectLabels);
    }
  };
  collectLabels(fragment);

  const walk = (node: LintNode, insideLabel = false) => {
    if (isElement(node)) {
      const tag = node.tagName.toLowerCase();
      const rawClassAttr = getAttr(node, "class");
      if (rawClassAttr) {
        for (const clsToken of rawClassAttr.split(/\s+/)) {
          if (clsToken) usedHtmlClasses.add(clsToken);
        }
      }
      if (/^h[1-6]$/.test(tag)) {
        headings.push(Number(tag[1]));
      }
      const dataState = getAttr(node, "data-state");
      if (dataState) {
        foundStates.add(dataState.trim().toLowerCase());
      }
      if (tag === "img" && !getAttr(node, "alt")?.trim()) {
        imgWithoutAlt += 1;
      }
      if (tag === "button") {
        semanticInteractiveCount += 1;
        const text = getTextContent(node).trim();
        const aria = getAttr(node, "aria-label")?.trim();
        if (!text && !aria) {
          buttonWithoutText += 1;
        }
        const cls = getAttr(node, "class") ?? "";
        if (hasAnyClassPrefix(cls, KIT_BTN_CLASS_RE)) {
          kitStyledInteractiveCount += 1;
        } else {
          kitControlViolations += 1;
        }
      }
      if (tag === "input" || tag === "textarea" || tag === "select") {
        const id = getAttr(node, "id");
        const aria = getAttr(node, "aria-label")?.trim();
        const ariaLabelledBy = getAttr(node, "aria-labelledby")?.trim();
        const type = getAttr(node, "type")?.toLowerCase();
        const isHidden = getAttr(node, "hidden") !== undefined;
        const isActionInput =
          tag === "input" &&
          (type === "submit" || type === "button" || type === "reset");
        const cls = getAttr(node, "class") ?? "";
        if (
          type !== "hidden" &&
          !isHidden &&
          !isActionInput &&
          !aria &&
          !ariaLabelledBy &&
          !insideLabel &&
          !(id && labelForSet.has(id))
        ) {
          inputWithoutLabel += 1;
        }
        if (isActionInput) {
          if (type === "submit" || type === "button") {
            semanticInteractiveCount += 1;
            if (hasAnyClassPrefix(cls, KIT_BTN_CLASS_RE)) {
              kitStyledInteractiveCount += 1;
            } else {
              kitControlViolations += 1;
            }
          }
        } else if (type !== "hidden" && !isHidden) {
          if (hasAnyClassPrefix(cls, KIT_FIELD_CTRL_CLASS_RE)) {
            kitStyledFieldCount += 1;
          } else {
            kitControlViolations += 1;
          }
        }
      }
      if (tag === "div" || tag === "article" || tag === "section") {
        const cls = getAttr(node, "class") ?? "";
        const inlineBg =
          /(?:^|;)\s*background(?:-color)?\s*:/i.test(
            getAttr(node, "style") ?? "",
          );
        if (hasAnyClassPrefix(cls, KIT_CARD_SAFE_CLASS_RE)) {
          kitStyledCardCount += 1;
        } else if (
          /\bcard\b/i.test(cls) ||
          (tag === "article" && inlineBg)
        ) {
          kitControlViolations += 1;
        }
      }
      if (tag === "svg" && (activeStyleKit || isCustomStyle)) {
        const cls = getAttr(node, "class") ?? "";
        const viewBox = getAttr(node, "viewBox") ?? "";
        const widthNum = Number(getAttr(node, "width") ?? "24");
        const heightNum = Number(getAttr(node, "height") ?? "24");
        const isIconSized =
          !cls.includes("vk-chart") &&
          Math.max(widthNum || 24, heightNum || 24) <= 48 &&
          (isCustomStyle ||
            viewBox === "0 0 24 24" ||
            viewBox === "0 0 12 12" ||
            viewBox === "");
        if (isIconSized) {
          const fillAttr = getAttr(node, "fill")?.toLowerCase() ?? "";
          const strokeWidthAttr = getAttr(node, "stroke-width");
          const strokeWidth = strokeWidthAttr ? Number(strokeWidthAttr) : NaN;
          let hasRectOnly = true;
          let hasAnyShape = false;
          for (const child of node.childNodes) {
            if (isElement(child)) {
              hasAnyShape = true;
              if (child.tagName.toLowerCase() !== "rect") {
                hasRectOnly = false;
              }
            }
          }
          if (viewBox === "0 0 12 12" && hasAnyShape && hasRectOnly) {
            seenIconModes.add("pixel");
          } else if (fillAttr === "currentcolor") {
            seenIconModes.add("solid");
          } else if (fillAttr === "none" && !Number.isNaN(strokeWidth)) {
            seenIconModes.add(strokeWidth >= 2.0 ? "bold" : "fine");
          }

          if (activeStyleKit) {
            if (activeStyleKit.iconDialect === "pixel") {
              if (viewBox !== "0 0 12 12" || (hasAnyShape && !hasRectOnly)) {
                svgDialectViolations += 1;
              }
            } else if (activeStyleKit.iconDialect === "solid") {
              if (fillAttr === "none" && !Number.isNaN(strokeWidth)) {
                svgDialectViolations += 1;
              }
            } else if (activeStyleKit.iconDialect === "line-fine") {
              if (!Number.isNaN(strokeWidth) && strokeWidth >= 2.1) {
                svgDialectViolations += 1;
              }
            } else if (activeStyleKit.iconDialect === "line-bold") {
              if (
                fillAttr === "none" &&
                !Number.isNaN(strokeWidth) &&
                strokeWidth < 2.0
              ) {
                svgDialectViolations += 1;
              }
            }
          } else if (isCustomStyle) {
            if (!viewBox.trim()) {
              svgDialectViolations += 1;
            } else if (
              fillAttr === "none" &&
              !Number.isNaN(strokeWidth) &&
              strokeWidth > 2.5
            ) {
              svgDialectViolations += 1;
            }
          }
        }
      }
      if (tag === "input") {
        const inputType = getAttr(node, "type")?.toLowerCase();
        if (inputType === "submit" || inputType === "button") {
          semanticInteractiveCount += 1;
        }
      }
      if (
        tag === "a" &&
        (getAttr(node, "data-vk-target") || getAttr(node, "data-link"))
      ) {
        semanticInteractiveCount += 1;
        if (hasAnyClassPrefix(getAttr(node, "class") ?? "", KIT_BTN_CLASS_RE)) {
          kitStyledInteractiveCount += 1;
        }
      }
      if (tag === "div" || tag === "span") {
        const cls = getAttr(node, "class") ?? "";
        const role = getAttr(node, "role")?.toLowerCase();
        if (/\b(?:btn|button)\b/i.test(cls) && role !== "button") {
          nonSemanticFakeButtons += 1;
        }
      }
      if (params.platform === "mobile") {
        const cls = getAttr(node, "class") ?? "";
        if (tag === "nav" && cls.includes("vk-bottom-nav")) {
          const itemCount = node.childNodes.filter(
            (c) =>
              isElement(c) &&
              ["a", "button", "li"].includes(c.tagName.toLowerCase()),
          ).length;
          if (itemCount > 5) mobileNavTooMany += 1;
        }
        if (tag === "button" || tag === "a") {
          const style = getAttr(node, "style") ?? "";
          const heightMatch = /(?:^|;)\s*(?:min-)?height\s*:\s*(\d+)px/i.exec(
            style,
          );
          if (heightMatch && Number(heightMatch[1]) < 44) {
            mobileSmallTouchTargets += 1;
          }
        }
      }

      const inlineStyle = getAttr(node, "style") ?? "";
      if (inlineStyle) {
        const colorMatch = /(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6})\b/i.exec(
          inlineStyle,
        );
        const bgMatch =
          /(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})\b/i.exec(
            inlineStyle,
          );
        const fgHex = colorMatch ? expandHex6(colorMatch[1]!) : null;
        const bgHex = bgMatch ? expandHex6(bgMatch[1]!) : null;
        if (
          fgHex &&
          bgHex &&
          isValidHexColor(fgHex) &&
          isValidHexColor(bgHex) &&
          contrastRatio(fgHex, bgHex) < 4.5
        ) {
          lowContrastPairs += 1;
        }

        if (isZeroRadiusStyle) {
          const radiusMatch = /(?:^|;)\s*border-radius\s*:\s*([^;]+)/i.exec(
            inlineStyle,
          );
          if (radiusMatch && hasPositiveBorderRadius(radiusMatch[1]!)) {
            inlineStyleViolations += 1;
          }
        }
        const inlineBackdropMatch =
          /(?:^|;)\s*(?:-webkit-)?backdrop-filter\s*:\s*([^;]+)/i.exec(
            inlineStyle,
          );
        if (
          inlineBackdropMatch &&
          inlineBackdropMatch[1]!.trim().toLowerCase() !== "none"
        ) {
          inlineBackdropFilterCount += 1;
        }
        const inlineShadowMatch =
          /(?:^|;)\s*box-shadow\s*:\s*([^;]+)/i.exec(inlineStyle);
        if (inlineShadowMatch) {
          const sVal = inlineShadowMatch[1]!;
          if (
            !/\binset\b/i.test(sVal) &&
            /--vk-color-(?:accent|primary)/i.test(sVal)
          ) {
            const pxVals = [
              ...sVal.matchAll(/(-?\d+(?:\.\d+)?)px/gi),
            ].map((m) => Number(m[1]));
            const blurPx = pxVals.length >= 3 ? pxVals[2]! : 0;
            if (blurPx >= 24) {
              inlineAccentGlowCount += 1;
            }
          }
        }
      }

      const nextInsideLabel = insideLabel || tag === "label";
      node.childNodes.forEach((c) => walk(c, nextInsideLabel));
      return;
    }

    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      node.childNodes.forEach((c) => walk(c, insideLabel));
    }
  };
  walk(fragment);

  let modalCrudViolations = 0;
  const inspectModals = (node: LintNode) => {
    if (isElement(node)) {
      const cls = getAttr(node, "class") ?? "";
      const classTokens = cls.split(/\s+/).filter(Boolean);
      const role = getAttr(node, "role")?.toLowerCase() ?? "";
      if (classTokens.includes("vk-modal") || role === "dialog") {
        const hasLabel = Boolean(
          getAttr(node, "aria-labelledby")?.trim() ||
            getAttr(node, "aria-label")?.trim(),
        );
        if (!hasLabel) {
          modalCrudViolations += 1;
        }
        const modalText = getTextContent(node);
        let hasCloseControl = false;
        const scanModalChildren = (child: LintNode) => {
          if (isElement(child)) {
            const cTag = child.tagName.toLowerCase();
            if (cTag === "a" || cTag === "button") {
              const href = getAttr(child, "href") ?? "";
              const aria = getAttr(child, "aria-label") ?? "";
              const txt = getTextContent(child);
              if (
                href === "#" ||
                href === "#vk-close" ||
                /\b(tutup|batal|close|cancel)\b/i.test(`${aria} ${txt}`)
              ) {
                hasCloseControl = true;
              }
            }
            child.childNodes.forEach(scanModalChildren);
          }
        };
        node.childNodes.forEach(scanModalChildren);
        if (!hasCloseControl) {
          modalCrudViolations += 1;
        }
        if (
          classTokens.includes("vk-confirm") &&
          !/\b(batal|cancel)\b/i.test(modalText)
        ) {
          modalCrudViolations += 1;
        }
      }
      node.childNodes.forEach(inspectModals);
    } else if ("childNodes" in node && Array.isArray(node.childNodes)) {
      node.childNodes.forEach(inspectModals);
    }
  };
  inspectModals(fragment);

  let literalColors = 0;
  let non4Spacing = 0;
  let tinyFonts = 0;
  let hasInteractiveButtonPseudo = false;
  let cssStyleViolations = 0;
  let motionViolations = 0;
  let cssKeyframesCount = 0;
  let hasReducedMotionQuery = false;
  let cssBackdropFilterCount = 0;
  let cssAccentGlowCount = 0;
  let readabilityViolations = 0;
  let effectBudgetViolations = 0;

  try {
    const ast = csstree.parse(params.cssText);
    csstree.walk(ast, {
      visit: "Atrule",
      enter(node) {
        const name = node.name.toLowerCase();
        if (name.endsWith("keyframes")) {
          cssKeyframesCount += 1;
        } else if (
          name === "media" &&
          node.prelude &&
          csstree.generate(node.prelude).includes("prefers-reduced-motion:reduce")
        ) {
          hasReducedMotionQuery = true;
        }
      },
    });

    csstree.walk(ast, {
      visit: "Rule",
      enter(rule) {
        if (rule.prelude.type !== "SelectorList") return;
        const selectors: string[] = [];
        for (const sel of rule.prelude.children) {
          const text = csstree.generate(sel);
          selectors.push(text);
          if (
            INTERACTIVE_PSEUDO_RE.test(text) &&
            INTERACTIVE_SELECTOR_RE.test(text)
          ) {
            hasInteractiveButtonPseudo = true;
          }
        }

        const joinedSelectors = selectors.join(",");
        const isLoadingSelector = /\.vk-spinner|\.vk-btn--loading/.test(
          joinedSelectors,
        );

        let ruleHasViewportMinHeight = false;
        let ruleHasOpaqueShellBg = false;
        for (const declNode of rule.block.children) {
          if (declNode.type !== "Declaration") continue;
          const p = declNode.property.toLowerCase();
          const v = csstree.generate(declNode.value).trim();
          if (
            (p === "min-height" || p === "height") &&
            /\b100(?:d|s)?vh\b/i.test(v)
          ) {
            ruleHasViewportMinHeight = true;
          }
          if (
            (p === "background" || p === "background-color") &&
            /^var\(\s*--(?:vk-color-bg|nb-bg|nb-paper|cl-bg|gl-bg|mx-bg|mx-paper|nm-bg)\b/i.test(
              v,
            ) &&
            !v.includes("--vk-pattern-shell-bg")
          ) {
            ruleHasOpaqueShellBg = true;
          }
        }
        if (ruleHasViewportMinHeight && ruleHasOpaqueShellBg) {
          opaqueShellBackgroundCount += 1;
        }

        csstree.walk(rule.block, {
          visit: "Declaration",
          enter(decl) {
            const prop = decl.property.toLowerCase();
            const val = csstree.generate(decl.value).trim();

            if (
              (prop === "transition" || prop === "transition-property") &&
              /\ball\b/i.test(val)
            ) {
              motionViolations += 1;
            }

            if (
              !isLoadingSelector &&
              (prop === "transition" ||
                prop === "transition-duration" ||
                prop === "animation" ||
                prop === "animation-duration")
            ) {
              for (const m of val.matchAll(/(\d+(?:\.\d+)?)(ms|s)\b/gi)) {
                const ms =
                  m[2]!.toLowerCase() === "s"
                    ? Number(m[1]) * 1000
                    : Number(m[1]);
                if (ms > 400) {
                  motionViolations += 1;
                }
              }
            }

            if (
              (prop === "animation" || prop === "animation-iteration-count") &&
              /\binfinite\b/i.test(val)
            ) {
              if (!isLoadingSelector || activeStyleKit?.dials.motion === 1) {
                motionViolations += 1;
              }
            }

            if (
              (prop === "backdrop-filter" ||
                prop === "-webkit-backdrop-filter") &&
              val.toLowerCase() !== "none"
            ) {
              cssBackdropFilterCount += 1;
            }

            if (prop === "box-shadow" && !/\binset\b/i.test(val)) {
              const hasAccentRef = /--vk-color-(?:accent|primary)/i.test(val);
              const pxVals = [
                ...val.matchAll(/(-?\d+(?:\.\d+)?)px/gi),
              ].map((m) => Number(m[1]));
              const blurPx = pxVals.length >= 3 ? pxVals[2]! : 0;
              if (hasAccentRef && blurPx >= 24) {
                cssAccentGlowCount += 1;
              }
            }
          },
        });
      },
    });

    const walkCssRule = (node: csstree.CssNode, inHoverMedia: boolean) => {
      if (node.type === "StyleSheet") {
        for (const child of node.children) {
          walkCssRule(child, inHoverMedia);
        }
        return;
      }
      if (node.type === "Atrule") {
        const name = node.name.toLowerCase();
        const nextHoverMedia =
          inHoverMedia ||
          (name === "media" &&
            Boolean(node.prelude) &&
            /hover\s*:\s*hover/i.test(csstree.generate(node.prelude!)));
        if (node.block) {
          for (const child of node.block.children) {
            walkCssRule(child, nextHoverMedia);
          }
        }
        return;
      }
      if (node.type === "Rule" && node.prelude.type === "SelectorList") {
        const selText = csstree.generate(node.prelude);
        const isHoverSel = /:hover\b/i.test(selText);
        const isBodyOrParaSel = /\b(body|p|article)\b/i.test(selText);
        csstree.walk(node.block, {
          visit: "Declaration",
          enter(decl) {
            const prop = decl.property.toLowerCase();
            const val = csstree.generate(decl.value).trim();

            if (prop === "max-width") {
              const chMatch = /(\d+(?:\.\d+)?)ch\b/i.exec(val);
              if (chMatch && Number(chMatch[1]) > 75) {
                readabilityViolations += 1;
              }
            }
            if (prop === "line-height" && isBodyOrParaSel) {
              const lhMatch = /^(\d+(?:\.\d+)?)$/.exec(val);
              if (lhMatch && Number(lhMatch[1]) < 1.4) {
                readabilityViolations += 1;
              }
            }
            if (prop === "transition" || prop === "transition-property") {
              if (
                /\b(width|height|letter-spacing|margin|margin-top|margin-left|top|left)\b/i.test(
                  val,
                )
              ) {
                effectBudgetViolations += 1;
              }
            }
            if (
              prop === "transition" ||
              prop === "transition-timing-function" ||
              prop === "animation" ||
              prop === "animation-timing-function"
            ) {
              for (const bm of val.matchAll(
                /cubic-bezier\(\s*[^,]+,\s*(-?\d+(?:\.\d+)?)\s*,\s*[^,]+,\s*(-?\d+(?:\.\d+)?)\s*\)/gi,
              )) {
                if (Number(bm[1]) > 1.15 || Number(bm[2]) > 1.15) {
                  effectBudgetViolations += 1;
                }
              }
            }
            if (
              isHoverSel &&
              !inHoverMedia &&
              prop === "transform" &&
              val.toLowerCase() !== "none"
            ) {
              effectBudgetViolations += 1;
            }
          },
        });
      }
    };
    walkCssRule(ast, false);

    csstree.walk(ast, {
      visit: "Declaration",
      enter(decl) {
        const prop = decl.property.toLowerCase();
        const val = csstree.generate(decl.value);

        const isShadowOrGradientProp =
          prop === "box-shadow" ||
          prop === "text-shadow" ||
          prop === "backdrop-filter" ||
          prop === "background-image";
        const hexMatches = isShadowOrGradientProp
          ? null
          : val.match(/#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\(/gi);
        if (hexMatches) {
          literalColors += hexMatches.length;
        }

        if (
          prop.startsWith("padding") ||
          prop.startsWith("margin") ||
          prop === "gap" ||
          prop === "row-gap" ||
          prop === "column-gap"
        ) {
          const pxMatches = [...val.matchAll(/(\d+(?:\.\d+)?)px/gi)];
          for (const m of pxMatches) {
            const num = Number(m[1]);
            if (num > 2 && num % 4 !== 0) {
              non4Spacing += 1;
            }
          }
        }

        if (prop === "font-size") {
          const pxMatch = /(\d+(?:\.\d+)?)px/i.exec(val);
          const remMatch = /(\d+(?:\.\d+)?)(rem|em)\b/i.exec(val);
          if (
            (pxMatch && Number(pxMatch[1]) < 12) ||
            (remMatch && Number(remMatch[1]) * 16 < 12)
          ) {
            tinyFonts += 1;
          }
        }

        if (isZeroRadiusStyle && prop === "border-radius") {
          if (hasPositiveBorderRadius(val)) {
            cssStyleViolations += 1;
          }
        }
      },
    });
  } catch {
    // ignore unparseable css edge cases
  }

  return {
    params,
    isCustomStyle,
    activeStyleDef,
    activeStyleKit,
    isZeroRadiusStyle,
    headings,
    foundStates,
    usedHtmlClasses,
    imgWithoutAlt,
    inputWithoutLabel,
    buttonWithoutText,
    semanticInteractiveCount,
    nonSemanticFakeButtons,
    mobileNavTooMany,
    mobileSmallTouchTargets,
    lowContrastPairs,
    inlineStyleViolations,
    kitControlViolations,
    kitStyledInteractiveCount,
    kitStyledFieldCount,
    kitStyledCardCount,
    svgDialectViolations,
    seenIconModes,
    inlineBackdropFilterCount,
    inlineAccentGlowCount,
    opaqueShellBackgroundCount,
    literalColors,
    non4Spacing,
    tinyFonts,
    hasInteractiveButtonPseudo,
    cssStyleViolations,
    motionViolations,
    cssKeyframesCount,
    hasReducedMotionQuery,
    cssBackdropFilterCount,
    cssAccentGlowCount,
    modalCrudViolations,
    readabilityViolations,
    effectBudgetViolations,
  };
}
