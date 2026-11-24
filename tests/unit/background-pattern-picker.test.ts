import { isValidElement, type ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackgroundPatternPicker } from "@/components/design/BackgroundPatternPicker";
import { PagePatternOverrideControl } from "@/components/design/PagePatternOverrideControl";
import {
  mergePageBackgroundPatternOverride,
  resolveEffectivePagePattern,
} from "@/design/styles/catalog";

const BACKGROUND_LONGHAND_KEYS = [
  "backgroundSize",
  "backgroundImage",
  "backgroundPosition",
  "backgroundPositionX",
  "backgroundPositionY",
  "backgroundRepeat",
  "backgroundColor",
  "backgroundOrigin",
  "backgroundClip",
  "backgroundAttachment",
] as const;

function collectInlineStyles(
  node: ReactNode,
  out: Array<Record<string, unknown>> = [],
): Array<Record<string, unknown>> {
  if (Array.isArray(node)) {
    for (const child of node) {
      collectInlineStyles(child, out);
    }
    return out;
  }
  if (!isValidElement<{ style?: Record<string, unknown>; children?: ReactNode }>(node)) {
    return out;
  }
  if (node.props.style && typeof node.props.style === "object") {
    out.push(node.props.style);
  }
  if (node.props.children) {
    collectInlineStyles(node.props.children, out);
  }
  return out;
}

describe("DesignKit pattern picker inline style safety", () => {
  it("never mixes shorthand background with backgroundSize or other longhand background props", () => {
    const pickerTree = BackgroundPatternPicker({
      uiStyle: "neo-brutalism",
      value: "dots",
      onChange: () => {},
      tone: "neutral",
      onChangeTone: () => {},
      combo: [{ pattern: "grid", tone: "colored" }],
      onChangeCombo: () => {},
      colorMode: "light",
    });

    const darkPickerTree = BackgroundPatternPicker({
      uiStyle: "liquid-glass",
      value: "waves",
      onChange: () => {},
      tone: "colored",
      onChangeTone: () => {},
      colorMode: "dark",
    });

    const overrideTree = PagePatternOverrideControl({
      uiStyle: "claymorphism",
      defaultPattern: "dots",
      defaultTone: "neutral",
      colorMode: "dark",
      patternCombo: [{ pattern: "bubbles", tone: "colored" }],
      override: null,
      onChange: () => {},
    });

    const styles = [
      ...collectInlineStyles(pickerTree),
      ...collectInlineStyles(darkPickerTree),
      ...collectInlineStyles(overrideTree),
    ];

    expect(styles.length).toBeGreaterThanOrEqual(4);
    for (const style of styles) {
      if ("background" in style && style.background !== undefined) {
        for (const longhand of BACKGROUND_LONGHAND_KEYS) {
          expect(style[longhand]).toBeUndefined();
        }
      }
    }
  });

  it("mergePageBackgroundPatternOverride updates and clears per-page pattern overrides cleanly", () => {
    const initial = {
      colorMode: "dark" as const,
      backgroundPattern: "dots",
      backgroundPatternTone: "neutral" as const,
    };
    const withPage = mergePageBackgroundPatternOverride(initial, "kasir", {
      pattern: "grid",
      tone: "colored",
    });
    expect(withPage.colorMode).toBe("dark");
    expect(
      resolveEffectivePagePattern({
        uiStyle: "neo-brutalism",
        tokensOverride: withPage,
        pageKey: "kasir",
      }),
    ).toMatchObject({
      pattern: { id: "grid" },
      tone: "colored",
      source: "page",
    });

    const cleared = mergePageBackgroundPatternOverride(withPage, "kasir", null);
    expect(cleared.pageBackgroundPatterns).toBeUndefined();
    expect(
      resolveEffectivePagePattern({
        uiStyle: "neo-brutalism",
        tokensOverride: cleared,
        pageKey: "kasir",
      }),
    ).toMatchObject({
      pattern: { id: "dots" },
      tone: "neutral",
      source: "project",
    });
  });

  it("disables Netral/Berwarna toggle when pattern is none and enables it for active patterns", () => {
    const noneHtml = renderToStaticMarkup(
      createElement(PagePatternOverrideControl, {
        uiStyle: "maximalism",
        defaultPattern: "none",
        defaultTone: "neutral",
        override: null,
        onChange: () => {},
      }),
    );
    expect(noneHtml).toContain("Polos / Bawaan");
    expect(noneHtml).not.toContain("Polos / Bawaan (Netral)");
    expect(noneHtml).toMatch(/<button[^>]*disabled=""[^>]*>Netral<\/button>/);
    expect(noneHtml).toMatch(/<button[^>]*disabled=""[^>]*>Berwarna<\/button>/);

    const dotsHtml = renderToStaticMarkup(
      createElement(PagePatternOverrideControl, {
        uiStyle: "maximalism",
        defaultPattern: "dots",
        defaultTone: "neutral",
        override: null,
        onChange: () => {},
      }),
    );
    expect(dotsHtml).toContain("Konfeti Titik (Netral)");
    expect(dotsHtml).not.toMatch(/<button[^>]*disabled=""[^>]*>Netral<\/button>/);
    expect(dotsHtml).not.toMatch(/<button[^>]*disabled=""[^>]*>Berwarna<\/button>/);
  });
});

