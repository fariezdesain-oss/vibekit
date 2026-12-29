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
import { BANNED_FILLER_DATA_RE } from "@/design/styles/kit/conformance";
import type { StyleKitSpec } from "@/design/styles/kit/types";
import type { DesignLintResultJson } from "@/design/types";
import type {
  DesignPageState,
  DesignPlatform,
  DesignRadiusPreset,
  DesignSurfaceMode,
} from "@/lib/schemas/design";

export interface LintPageParams {
  html: string;
  rawHtmlBytes?: number;
  cssText: string;
  sharedCss?: string | null;
  visibleText: string;
  plannedStates: readonly DesignPageState[];
  platform: DesignPlatform;
  surfaceMode?: DesignSurfaceMode;
  allowedCustomHexes?: readonly string[];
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
  nestedCardCount: number;
  decorativeLeftStripeCount: number;
  eyebrowPillAboveH1Count: number;
  decorativePulseDotCount: number;
  unsizedMediaCount: number;
  fillerDataHits: number;
  defaultAiGradientCount: number;
  excessiveUniformPillCount: number;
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
  let nestedCardCount = 0;
  let decorativeLeftStripeCount = 0;
  let eyebrowPillAboveH1Count = 0;
  let decorativePulseDotCount = 0;
  interface UnsizedImgNode {
    classes: Set<string>;
    id: string | null;
    ancestorClasses: Set<string>;
    ancestorIds: Set<string>;
  }
  const unsizedImgs: UnsizedImgNode[] = [];
  const globalFillerRe = new RegExp(
    BANNED_FILLER_DATA_RE.source,
    BANNED_FILLER_DATA_RE.flags.includes("g")
      ? BANNED_FILLER_DATA_RE.flags
      : `${BANNED_FILLER_DATA_RE.flags}g`,
  );
  let fillerDataHits = (params.visibleText.match(globalFillerRe) ?? []).length;
  const allowedHexSet = new Set(
    (params.allowedCustomHexes ?? []).map((h) => h.trim().toLowerCase()),
  );
  const CRAFT_CARD_CLASS_RE =
    /(?:^|\s)(?:(?:vk|nb|cl|gl|mx|nm)-)?(?:card|stat|tile|bento-card)(?=$|\s)/i;
  const STATUS_STRIPE_EXEMPT_RE =
    /\b(?:alert|toast|callout|warning|danger|error|vk-state|notice|vk-alert|nav|tab|menu|sidebar|active|current|selected)\b/i;
  let defaultAiGradientCount = 0;
  let excessiveUniformPillCount = 0;
  const DEFAULT_AI_GRADIENT_HEX_RE =
    /#(?:6366f1|7c3aed|8b5cf6|a855f7|ec4899|06b6d4)\b/gi;

  const hasAnyClassPrefix = (cls: string, re: RegExp) => re.test(cls);
  const kitPrefixPattern = activeStyleKit
    ? activeStyleKit.prefix
    : "(?:nb|cl|gl|mx|nm)";
  const KIT_BTN_CLASS_RE = new RegExp(
    `\\b(?:vk-(?:btn|chip|dropdown-option|tab|icon-btn)|${kitPrefixPattern}-(?:btn|chip|tab|icon-btn))\\b`,
  );
  const KIT_FIELD_CTRL_CLASS_RE = new RegExp(
    `\\b(?:vk-(?:input|select|textarea|check|radio|switch|range|tab-input)|${kitPrefixPattern}-(?:input|select|textarea|check|radio|switch|range))\\b`,
  );
  const FAKE_BTN_TOKEN_RE =
    /^(?:(?:vk|nb|cl|gl|mx|nm)-)?(?:btn|button)(?:--[a-z0-9-]+)?$/i;
  const KIT_LABEL_CHECK_ANCESTOR_RE = new RegExp(
    `^(?:vk|${kitPrefixPattern})-(?:check|radio|switch)$`,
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

  const walk = (
    node: LintNode,
    insideLabel = false,
    cardDepth = 0,
    ancestorClasses: ReadonlySet<string> = new Set(),
    ancestorIds: ReadonlySet<string> = new Set(),
  ) => {
    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      const elementChildren = node.childNodes.filter(isElement);
      for (let i = 0; i < elementChildren.length - 1; i += 1) {
        const curr = elementChildren[i]!;
        const next = elementChildren[i + 1]!;
        if (next.tagName.toLowerCase() === "h1") {
          const currTag = curr.tagName.toLowerCase();
          const currCls = getAttr(curr, "class") ?? "";
          const currStyle = getAttr(curr, "style") ?? "";
          const currText = getTextContent(curr).trim();
          const looksLikePill =
            /\b(?:badge|pill|eyebrow)\b/i.test(currCls) ||
            /border-radius\s*:\s*999\d*px/i.test(currStyle);
          if (
            ["span", "div", "p", "a", "small"].includes(currTag) &&
            looksLikePill &&
            currText.length > 0 &&
            currText.length <= 48 &&
            !getAttr(curr, "data-state")
          ) {
            eyebrowPillAboveH1Count += 1;
          }
        }
      }
    }

    if (isElement(node)) {
      const tag = node.tagName.toLowerCase();
      const rawClassAttr = getAttr(node, "class");
      const nodeClasses = new Set(
        (rawClassAttr ?? "").split(/\s+/).filter(Boolean),
      );
      const nodeId = getAttr(node, "id")?.trim() || null;
      if (rawClassAttr) {
        for (const clsToken of nodeClasses) {
          usedHtmlClasses.add(clsToken);
        }
      }
      if (/^h[1-6]$/.test(tag)) {
        headings.push(Number(tag[1]));
      }
      const dataState = getAttr(node, "data-state");
      if (dataState) {
        foundStates.add(dataState.trim().toLowerCase());
      }
      if (tag === "img") {
        if (!getAttr(node, "alt")?.trim()) {
          imgWithoutAlt += 1;
        }
        const hasWidthHeight = Boolean(
          getAttr(node, "width")?.trim() && getAttr(node, "height")?.trim(),
        );
        const imgStyle = getAttr(node, "style") ?? "";
        const hasAspectRatio = /\baspect-ratio\s*:/i.test(imgStyle);
        const hasInlineWidthHeight =
          /\bwidth\s*:/i.test(imgStyle) && /\bheight\s*:/i.test(imgStyle);
        if (!hasWidthHeight && !hasAspectRatio && !hasInlineWidthHeight) {
          unsizedImgs.push({
            classes: nodeClasses,
            id: nodeId,
            ancestorClasses: new Set(ancestorClasses),
            ancestorIds: new Set(ancestorIds),
          });
        }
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
        const valAttr = getAttr(node, "value");
        if (valAttr && BANNED_FILLER_DATA_RE.test(valAttr)) {
          fillerDataHits += 1;
        }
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
          const isCheckOrRadioWrappedInKitLabel =
            insideLabel &&
            (type === "checkbox" || type === "radio") &&
            [...ancestorClasses].some((t) => KIT_LABEL_CHECK_ANCESTOR_RE.test(t));
          if (
            hasAnyClassPrefix(cls, KIT_FIELD_CTRL_CLASS_RE) ||
            isCheckOrRadioWrappedInKitLabel
          ) {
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
        const rawW = (getAttr(node, "width") ?? "").trim().toLowerCase();
        const rawH = (getAttr(node, "height") ?? "").trim().toLowerCase();
        const isRelativeLarge =
          /[%]|vw|vh/i.test(rawW) || /[%]|vw|vh/i.test(rawH);
        const parseDimPx = (raw: string): number | null => {
          if (!raw || /[%]|vw|vh/i.test(raw)) return null;
          const n = Number.parseFloat(raw);
          return Number.isFinite(n) && n > 0 ? n : null;
        };
        const widthPx = parseDimPx(rawW);
        const heightPx = parseDimPx(rawH);
        const vbParts = viewBox.trim().split(/[\s,]+/).map(Number);
        const vbMax =
          vbParts.length === 4 &&
          vbParts.every((n) => Number.isFinite(n)) &&
          vbParts[2]! > 0 &&
          vbParts[3]! > 0
            ? Math.max(vbParts[2]!, vbParts[3]!)
            : null;
        const effectiveMaxDim =
          widthPx !== null || heightPx !== null
            ? Math.max(widthPx ?? 0, heightPx ?? 0)
            : isRelativeLarge
              ? Number.POSITIVE_INFINITY
              : (vbMax ?? 24);
        const isIconSized =
          !cls.includes("vk-chart") &&
          effectiveMaxDim <= 48 &&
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
          let descendantShapeCount = 0;
          let hasOpacityToneLayer = Boolean(getAttr(node, "opacity"));
          let hasFilledLayer = Boolean(fillAttr && fillAttr !== "none");
          let hasStrokeLayer = Boolean(getAttr(node, "stroke") && getAttr(node, "stroke") !== "none");
          let hasGradientOrFilter =
            Boolean(getAttr(node, "filter")) ||
            (getAttr(node, "style") ?? "").toLowerCase().includes("drop-shadow");

          const inspectSvgDescendant = (elNode: LintNode) => {
            if (!isElement(elNode)) return;
            const cTag = elNode.tagName.toLowerCase();
            const isShape =
              cTag === "path" ||
              cTag === "circle" ||
              cTag === "rect" ||
              cTag === "ellipse" ||
              cTag === "polygon" ||
              cTag === "polyline" ||
              cTag === "line";
            if (isShape) {
              hasAnyShape = true;
              descendantShapeCount += 1;
              if (cTag !== "rect") {
                hasRectOnly = false;
              }
            } else if (
              cTag === "filter" ||
              cTag === "lineargradient" ||
              cTag === "radialgradient"
            ) {
              hasGradientOrFilter = true;
            }
            if (
              getAttr(elNode, "opacity") ||
              getAttr(elNode, "fill-opacity") ||
              getAttr(elNode, "stroke-opacity")
            ) {
              hasOpacityToneLayer = true;
            }
            const cFill = getAttr(elNode, "fill")?.toLowerCase();
            if (cFill && cFill !== "none") {
              hasFilledLayer = true;
            }
            const cStroke = getAttr(elNode, "stroke")?.toLowerCase();
            if (cStroke && cStroke !== "none") {
              hasStrokeLayer = true;
            }
            if (
              getAttr(elNode, "filter") ||
              (getAttr(elNode, "style") ?? "").toLowerCase().includes("drop-shadow")
            ) {
              hasGradientOrFilter = true;
            }
            for (const nested of elNode.childNodes) {
              inspectSvgDescendant(nested);
            }
          };

          for (const child of node.childNodes) {
            inspectSvgDescendant(child);
          }

          if (viewBox === "0 0 12 12" && hasAnyShape && hasRectOnly) {
            seenIconModes.add("pixel");
          } else if (fillAttr === "currentcolor") {
            seenIconModes.add("solid");
          } else if (fillAttr === "none" && !Number.isNaN(strokeWidth)) {
            seenIconModes.add(strokeWidth >= 2.0 ? "bold" : "fine");
          }

          const hasEmbossCue =
            hasGradientOrFilter ||
            (hasOpacityToneLayer && descendantShapeCount >= 2) ||
            (hasFilledLayer && hasStrokeLayer && descendantShapeCount >= 2);
          const hasDuotoneCue =
            hasGradientOrFilter ||
            (hasOpacityToneLayer && descendantShapeCount >= 2) ||
            (hasFilledLayer && descendantShapeCount >= 2);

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
            } else if (activeStyleKit.iconDialect === "emboss") {
              if (fillAttr === "none" && !hasEmbossCue) {
                svgDialectViolations += 1;
              }
            } else if (activeStyleKit.iconDialect === "duotone") {
              if (hasAnyShape && !hasDuotoneCue) {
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
      if (
        tag === "a" &&
        (getAttr(node, "data-vk-target") || getAttr(node, "data-link"))
      ) {
        semanticInteractiveCount += 1;
        if (hasAnyClassPrefix(getAttr(node, "class") ?? "", KIT_BTN_CLASS_RE)) {
          kitStyledInteractiveCount += 1;
        }
      }
      if (tag === "div" || tag === "span" || tag === "i") {
        const cls = getAttr(node, "class") ?? "";
        const role = getAttr(node, "role")?.toLowerCase();
        const styleAttr = getAttr(node, "style") ?? "";
        if (
          tag !== "i" &&
          role !== "button" &&
          cls
            .split(/\s+/)
            .filter(Boolean)
            .some((token) => FAKE_BTN_TOKEN_RE.test(token))
        ) {
          nonSemanticFakeButtons += 1;
        }
        const isTinyDotNode = getTextContent(node).trim().length <= 1;
        const hasPulseSignal =
          /\banimate-(?:pulse|ping|bounce)\b/i.test(cls) ||
          (/animation\s*:[^;]*(?:pulse|ping|bounce)/i.test(styleAttr) &&
            /\b(?:dot|indicator|pulse)\b/i.test(cls));
        if (
          isTinyDotNode &&
          hasPulseSignal &&
          !getAttr(node, "data-state") &&
          role !== "status"
        ) {
          decorativePulseDotCount += 1;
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
        const hasUniformInlineBorder =
          /(?:^|;)\s*border(?:-width)?\s*:/i.test(inlineStyle);
        const isStripeExemptElement =
          STATUS_STRIPE_EXEMPT_RE.test(getAttr(node, "class") ?? "") ||
          tag === "blockquote" ||
          tag === "nav" ||
          tag === "a" ||
          tag === "li" ||
          getAttr(node, "role") === "alert" ||
          getAttr(node, "role") === "tab" ||
          getAttr(node, "role") === "menuitem" ||
          Boolean(getAttr(node, "aria-current")) ||
          Boolean(dataState) ||
          hasUniformInlineBorder;
        if (
          /(?:^|;)\s*border-(?:left|inline-start)\s*:\s*(?:[3-9]|\d{2,})px\b/i.test(
            inlineStyle,
          ) &&
          !isStripeExemptElement
        ) {
          decorativeLeftStripeCount += 1;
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
        if (isCustomStyle) {
          const inlineCls = getAttr(node, "class") ?? "";
          const isInlineContainerPill =
            /\b(?:card|input|textarea|select|panel|modal)\b/i.test(inlineCls) &&
            !/\b(?:btn|button|badge|pill|chip)\b/i.test(inlineCls);
          if (
            isInlineContainerPill &&
            /(?:^|;)\s*border-radius\s*:\s*999\d*px\b/i.test(inlineStyle)
          ) {
            excessiveUniformPillCount += 1;
          }
          const inlineBgMatch =
            /(?:^|;)\s*background(?:-image)?\s*:\s*([^;]+)/i.exec(inlineStyle);
          if (inlineBgMatch && /gradient\s*\(/i.test(inlineBgMatch[1]!)) {
            const matches = [...inlineBgMatch[1]!.matchAll(DEFAULT_AI_GRADIENT_HEX_RE)];
            const unapproved = matches.filter(
              (m) => !allowedHexSet.has(m[0]!.toLowerCase()),
            );
            if (unapproved.length >= 2) {
              defaultAiGradientCount += 1;
            }
          }
        }
      }

      const elClasses = getAttr(node, "class") ?? "";
      const isCardContainer =
        ["div", "article", "section", "li"].includes(tag) &&
        CRAFT_CARD_CLASS_RE.test(elClasses) &&
        !/\b(?:vk-showcase|vk-dialog-preview)\b/i.test(elClasses);
      if (isCardContainer && cardDepth >= 1) {
        nestedCardCount += 1;
      }
      const nextCardDepth = isCardContainer ? cardDepth + 1 : cardDepth;

      const nextInsideLabel = insideLabel || tag === "label";
      const nextAncestorClasses =
        nodeClasses.size > 0
          ? new Set([...ancestorClasses, ...nodeClasses])
          : ancestorClasses;
      const nextAncestorIds = nodeId
        ? new Set([...ancestorIds, nodeId])
        : ancestorIds;
      node.childNodes.forEach((c) =>
        walk(
          c,
          nextInsideLabel,
          nextCardDepth,
          nextAncestorClasses,
          nextAncestorIds,
        ),
      );
      return;
    }

    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      node.childNodes.forEach((c) =>
        walk(c, insideLabel, cardDepth, ancestorClasses, ancestorIds),
      );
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
  let globalImgSized = false;
  const sizedImgSelectors: Array<{
    targetsImgTag: boolean;
    requiredClasses: string[];
    requiredIds: string[];
  }> = [];

  const recordSizedImgRule = (selectors: readonly string[]) => {
    for (const sel of selectors) {
      const trimmedSel = sel.trim();
      const isGlobalImg =
        /^(?:(?:html|body|main)\s*[>\s]+)*img(?:\s*:(?:not|is|where)\([^)]*\))?$/i.test(
          trimmedSel,
        );
      if (isGlobalImg) {
        globalImgSized = true;
      } else {
        const targetsImgTag = /(?:^|[\s,+>~])img(?=$|[:.\[#\s,+>~])/i.test(
          trimmedSel,
        );
        const requiredClasses = [
          ...trimmedSel.matchAll(/\.([A-Za-z_-][A-Za-z0-9_-]*)/g),
        ].map((m) => m[1]!);
        const requiredIds = [
          ...trimmedSel.matchAll(/#([A-Za-z_-][A-Za-z0-9_-]*)/g),
        ].map((m) => m[1]!);
        if (
          targetsImgTag ||
          requiredClasses.length > 0 ||
          requiredIds.length > 0
        ) {
          sizedImgSelectors.push({
            targetsImgTag,
            requiredClasses,
            requiredIds,
          });
        }
      }
    }
  };

  if (params.sharedCss && params.sharedCss.trim()) {
    try {
      const sharedAst = csstree.parse(params.sharedCss);
      csstree.walk(sharedAst, {
        visit: "Atrule",
        enter(node) {
          if (
            node.name.toLowerCase() === "media" &&
            node.prelude &&
            /prefers-reduced-motion(?:\s*:\s*reduce)?\b/i.test(
              csstree.generate(node.prelude),
            )
          ) {
            hasReducedMotionQuery = true;
          }
        },
      });
      csstree.walk(sharedAst, {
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
          let ruleHasAspectRatio = false;
          let ruleHasWidth = false;
          let ruleHasHeight = false;
          for (const declNode of rule.block.children) {
            if (declNode.type !== "Declaration") continue;
            const p = declNode.property.toLowerCase();
            const v = csstree.generate(declNode.value).trim();
            if (p === "aspect-ratio" && v.toLowerCase() !== "auto") {
              ruleHasAspectRatio = true;
            }
            if (p === "width" && v.toLowerCase() !== "auto") {
              ruleHasWidth = true;
            }
            if (p === "height" && v.toLowerCase() !== "auto") {
              ruleHasHeight = true;
            }
          }
          if (ruleHasAspectRatio || (ruleHasWidth && ruleHasHeight)) {
            recordSizedImgRule(selectors);
          }
        },
      });
    } catch {
      // Abaikan sharedCss tidak valid agar linter tidak gagal keras.
    }
  }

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
          /prefers-reduced-motion(?:\s*:\s*reduce)?\b/i.test(
            csstree.generate(node.prelude),
          )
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
        const isOfficialMarqueeSelector =
          hasReducedMotionQuery && /\[data-vk-marquee\b/i.test(joinedSelectors);

        let ruleHasViewportMinHeight = false;
        let ruleHasOpaqueShellBg = false;
        let ruleHasUniformBorder = false;
        let ruleHasThickLeftStripe = false;
        let ruleHasAspectRatio = false;
        let ruleHasWidth = false;
        let ruleHasHeight = false;
        const isContainerPillTarget =
          /\b(?:card|input|textarea|select|panel|modal)\b/i.test(
            joinedSelectors,
          ) && !/\b(?:btn|button|badge|pill|chip)\b/i.test(joinedSelectors);
        const isStripeExemptSelector =
          /(?:alert|toast|callout|warning|danger|error|blockquote|status|notice|vk-state|nav|tab|menu|sidebar|active|current|selected|aria-current)/i.test(
            joinedSelectors,
          );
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
          if (p === "border" || p === "border-width") {
            ruleHasUniformBorder = true;
          }
          if (
            !isStripeExemptSelector &&
            (p === "border-left" ||
              p === "border-left-width" ||
              p === "border-inline-start" ||
              p === "border-inline-start-width") &&
            /\b(?:[3-9]|\d{2,})px\b/i.test(v)
          ) {
            ruleHasThickLeftStripe = true;
          }
          if (p === "aspect-ratio" && v.toLowerCase() !== "auto") {
            ruleHasAspectRatio = true;
          }
          if (p === "width" && v.toLowerCase() !== "auto") {
            ruleHasWidth = true;
          }
          if (p === "height" && v.toLowerCase() !== "auto") {
            ruleHasHeight = true;
          }
          if (
            isCustomStyle &&
            isContainerPillTarget &&
            p === "border-radius" &&
            /\b999\d*px\b/i.test(v)
          ) {
            excessiveUniformPillCount += 1;
          }
          if (
            isCustomStyle &&
            (p === "background" || p === "background-image") &&
            /gradient\s*\(/i.test(v)
          ) {
            const matches = [...v.matchAll(DEFAULT_AI_GRADIENT_HEX_RE)];
            const unapproved = matches.filter(
              (m) => !allowedHexSet.has(m[0]!.toLowerCase()),
            );
            if (unapproved.length >= 2) {
              defaultAiGradientCount += 1;
            }
          }
        }
        if (ruleHasThickLeftStripe && !ruleHasUniformBorder) {
          decorativeLeftStripeCount += 1;
        }
        if (ruleHasViewportMinHeight && ruleHasOpaqueShellBg) {
          opaqueShellBackgroundCount += 1;
        }
        if (ruleHasAspectRatio || (ruleHasWidth && ruleHasHeight)) {
          recordSizedImgRule(selectors);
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
              !isOfficialMarqueeSelector &&
              (prop === "transition" ||
                prop === "transition-duration" ||
                prop === "animation" ||
                prop === "animation-duration")
            ) {
              for (const m of val.matchAll(/((?:\d+(?:\.\d+)?|\.\d+))(ms|s)\b/gi)) {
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
              if (
                (!isLoadingSelector && !isOfficialMarqueeSelector) ||
                activeStyleKit?.dials.motion === 1
              ) {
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
        const isBodyOrParaSel =
          /(?:^|[\s,+>~])(?:body|p|article)(?=$|[:.\[#\s,+>~])/i.test(selText);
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
                /(?:^|[\s,])(?:width|height|letter-spacing|margin(?:-(?:top|left))?|top|left)(?=$|[\s,;])/i.test(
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
                /cubic-bezier\(\s*[^,]+,\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*[^,]+,\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*\)/gi,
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
          const pxMatches = [...val.matchAll(/((?:\d+(?:\.\d+)?|\.\d+))px/gi)];
          for (const m of pxMatches) {
            const num = Number(m[1]);
            if (num > 2 && num % 4 !== 0) {
              non4Spacing += 1;
            }
          }
        }

        if (prop === "font-size" && !/\b(?:calc|clamp|min|max)\s*\(/i.test(val)) {
          const pxMatch = /((?:\d+(?:\.\d+)?|\.\d+))px/i.exec(val);
          const remMatch = /((?:\d+(?:\.\d+)?|\.\d+))rem\b/i.exec(val);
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
    nestedCardCount,
    decorativeLeftStripeCount,
    eyebrowPillAboveH1Count,
    decorativePulseDotCount,
    unsizedMediaCount: globalImgSized
      ? 0
      : unsizedImgs.filter((img) => {
          return !sizedImgSelectors.some((desc) => {
            if (desc.targetsImgTag) {
              return (
                desc.requiredClasses.every(
                  (c) => img.classes.has(c) || img.ancestorClasses.has(c),
                ) &&
                desc.requiredIds.every(
                  (idVal) => img.id === idVal || img.ancestorIds.has(idVal),
                )
              );
            }
            if (
              desc.requiredClasses.length === 0 &&
              desc.requiredIds.length === 0
            ) {
              return false;
            }
            return (
              desc.requiredClasses.every((c) => img.classes.has(c)) &&
              desc.requiredIds.every((idVal) => img.id === idVal)
            );
          });
        }).length,
    fillerDataHits,
    defaultAiGradientCount,
    excessiveUniformPillCount,
  };
}
