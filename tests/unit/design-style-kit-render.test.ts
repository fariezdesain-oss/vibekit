import * as csstree from "css-tree";
import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { sanitizeDesignHtml } from "@/design/sanitize";
import {
  adaptPageShellBgForPattern,
  buildInteractiveStyleCss,
  renderBackgroundPatternCss,
  renderFrameHtml,
  renderKitCss,
  renderKitPaletteBridgeCss,
  renderKitRadiusBridgeCss,
  renderScopedStylePreviewCss,
  scopeCssToSelector,
} from "@/design/render";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import { renderBaseKitCss } from "@/design/styles/kit/base";
import { renderMotionKitCss } from "@/design/styles/kit/motion";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { resolveDesignTokens } from "@/design/tokens";

function hasZeroNonElementSpecificity(selector: csstree.Selector): boolean {
  let hasWhere = false;
  for (const child of selector.children) {
    if (child.type === "PseudoClassSelector" && child.name === "where") {
      hasWhere = true;
      let hasInvalidPseudoElementInsideWhere = false;
      csstree.walk(child, {
        visit: "PseudoElementSelector",
        enter() {
          hasInvalidPseudoElementInsideWhere = true;
        },
      });
      if (hasInvalidPseudoElementInsideWhere) {
        return false;
      }
      continue;
    }
    if (child.type === "PseudoElementSelector") {
      continue;
    }
    return false;
  }
  return hasWhere;
}

function collectRuleSelectorNodes(cssText: string): csstree.Selector[] {
  const selectors: csstree.Selector[] = [];
  const ast = csstree.parse(cssText);

  const visitBlock = (node: csstree.CssNode) => {
    if (node.type === "Atrule") {
      if (node.name.toLowerCase().endsWith("keyframes")) {
        return;
      }
      if (node.block) {
        for (const child of node.block.children) {
          visitBlock(child);
        }
      }
      return;
    }

    if (node.type === "StyleSheet") {
      for (const child of node.children) {
        visitBlock(child);
      }
      return;
    }

    if (node.type === "Rule" && node.prelude.type === "SelectorList") {
      for (const sel of node.prelude.children) {
        if (sel.type === "Selector") {
          selectors.push(sel);
        }
      }
    }
  };

  visitBlock(ast);
  return selectors;
}

function collectRuleSelectors(cssText: string): string[] {
  return collectRuleSelectorNodes(cssText).map((sel) => csstree.generate(sel));
}

describe("DesignKit Style Kit base/motion CSS and renderFrameHtml injection", () => {
  const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;

  it("renderFrameHtml injects <style id=\"vk-kit\"> after #vk-base and before #vk-style", () => {
    const tokens = resolveDesignTokens(ramp, null, "neo-brutalism");
    const rendered = renderFrameHtml({
      sanitizedHtml:
        '<main data-vk-id="v1"><h1>Kasir</h1><button class="nb-btn nb-btn--primary" type="button">Simpan</button></main>',
      tokens,
      platform: "web",
      uiStyle: "neo-brutalism",
    });

    const tokensIdx = rendered.html.indexOf('id="vk-tokens"');
    const baseIdx = rendered.html.indexOf('id="vk-base"');
    const kitIdx = rendered.html.indexOf('id="vk-kit"');
    const styleIdx = rendered.html.indexOf('id="vk-style"');

    expect(tokensIdx).toBeGreaterThan(-1);
    expect(baseIdx).toBeGreaterThan(tokensIdx);
    expect(kitIdx).toBeGreaterThan(baseIdx);
    expect(styleIdx).toBeGreaterThan(kitIdx);
  });

  it("kit CSS never uses transition: all across all 37 styles and both platforms", () => {
    for (const style of DESIGN_UI_STYLES) {
      for (const platform of ["web", "mobile"] as const) {
        const css = renderKitCss(style.slug, platform);
        expect(css).not.toMatch(/transition\s*:\s*all\b/i);
        expect(css).not.toMatch(/transition-property\s*:\s*all\b/i);
      }
    }
  });

  it("kit CSS includes @media (prefers-reduced-motion: reduce) disabling animations and transitions", () => {
    const css = renderKitCss("claymorphism", "web");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");

    const ast = csstree.parse(css);
    let foundReducedMotionRule = false;
    csstree.walk(ast, {
      visit: "Atrule",
      enter(node) {
        if (
          node.name === "media" &&
          node.prelude &&
          csstree.generate(node.prelude).includes("prefers-reduced-motion:reduce")
        ) {
          const blockCss = node.block ? csstree.generate(node.block) : "";
          if (
            blockCss.includes("animation:none") &&
            blockCss.includes("transition:none")
          ) {
            foundReducedMotionRule = true;
          }
        }
      },
    });
    expect(foundReducedMotionRule).toBe(true);
  });

  it("base, motion, dropdown, and sidebar-hover kit selectors use :where(...) so class/state specificity stays 0", () => {
    for (const style of DESIGN_UI_STYLES) {
      const kit = resolveStyleKit(style.slug);
      expect(kit.asset.baseCss.length).toBeGreaterThan(1000);
      for (const platform of ["web", "mobile"] as const) {
        const coreCss = [
          renderBaseKitCss(platform),
          renderMotionKitCss(kit.motion, kit.dials.motion),
        ].join("\n");
        const selectorNodes = collectRuleSelectorNodes(coreCss);
        expect(selectorNodes.length).toBeGreaterThan(20);
        for (const selNode of selectorNodes) {
          expect(hasZeroNonElementSpecificity(selNode)).toBe(true);
        }
      }
    }
  });

  it("emits no infinite animation when motion.enter === \"none\" or dials.motion === 1", () => {
    for (const style of DESIGN_UI_STYLES) {
      const kit = resolveStyleKit(style.slug);
      const css = renderKitCss(style.slug, "web");
      if (kit.motion.enter === "none" || kit.dials.motion === 1) {
        expect(css).not.toMatch(/\binfinite\b/i);
      }
    }

    const activeKit = resolveStyleKit("claymorphism");
    const activeMotionCss = renderMotionKitCss(
      activeKit.motion,
      activeKit.dials.motion,
    );
    expect(activeMotionCss).toContain("infinite");
    expect(activeMotionCss).toContain(".vk-spinner");
  });

  it("enforces R-39 / R-32 / R-03 cursor, focus-visible outline, and mobile 44px tap targets", () => {
    const webCss = renderBaseKitCss("web");
    const mobileCss = renderBaseKitCss("mobile");

    expect(webCss).toContain("cursor: pointer");
    expect(webCss).toContain("cursor: not-allowed");
    expect(webCss).toContain("outline: 2px solid var(--vk-color-accent)");
    expect(mobileCss).toContain("min-height: 44px");
  });

  it("includes all required base kit component classes and enter stagger rules", () => {
    const css = renderKitCss("maximalism", "web");
    const requiredClasses = [
      ".vk-btn",
      ".vk-btn--primary",
      ".vk-btn--secondary",
      ".vk-btn--ghost",
      ".vk-btn--danger",
      ".vk-btn--icon",
      ".vk-btn--sm",
      ".vk-btn--md",
      ".vk-btn--lg",
      ".vk-btn--loading",
      ".vk-card",
      ".vk-card--flat",
      ".vk-card--raised",
      ".vk-field",
      ".vk-input",
      ".vk-select",
      ".vk-textarea",
      ".vk-check",
      ".vk-radio",
      ".vk-switch",
      ".vk-range",
      ".vk-field-help",
      ".vk-field-error",
      ".vk-tabs",
      ".vk-tab-input",
      ".vk-tab-label",
      ".vk-tab-panel",
      ".vk-accordion",
      ".vk-tooltip",
      ".vk-badge",
      ".vk-chip",
      ".vk-alert",
      ".vk-alert--info",
      ".vk-alert--success",
      ".vk-alert--warning",
      ".vk-alert--danger",
      ".vk-toast",
      ".vk-dialog-preview",
      ".vk-nav",
      ".vk-sidebar",
      ".vk-breadcrumb",
      ".vk-pagination",
      ".vk-table",
      ".vk-chart",
      ".vk-bar",
      ".vk-progress",
      ".vk-state",
      ".vk-spinner",
      ".vk-enter",
    ];

    for (const cls of requiredClasses) {
      expect(css).toContain(cls);
    }
    expect(css).toContain("var(--i");
    expect(css).toContain("var(--v");
  });

  it("legacy frame without .vk-* kit classes preserves #vk-style and agent CSS overrides", () => {
    const tokens = resolveDesignTokens(ramp, null, "neo-brutalism");
    const rendered = renderFrameHtml({
      sanitizedHtml:
        '<style>.card { border-radius: 2px; }</style><main data-vk-id="v1"><h1>Warung</h1><div class="card"><button type="button">Bayar</button></div></main>',
      tokens,
      platform: "web",
      uiStyle: "neo-brutalism",
    });

    expect(rendered.html).toContain('id="vk-kit"');
    expect(rendered.html).toContain('id="vk-style"');
    expect(rendered.html).toContain(".vk-btn-pressed");
    expect(rendered.html).toContain(".card { border-radius: 2px; }");
  });

  it("buildInteractiveStyleCss excludes .vk-btn and native kit button classes so #vk-style does not override #vk-kit button motion", () => {
    const interactiveCss = buildInteractiveStyleCss("neumorphism");
    expect(interactiveCss).toContain(":not(.vk-btn)");
    expect(interactiveCss).toContain(":not(.nb-btn)");
    expect(interactiveCss).toContain(":not(.cl-btn)");
    expect(interactiveCss).toContain(":not(.gl-btn)");
    expect(interactiveCss).toContain(":not(.mx-btn)");
    expect(interactiveCss).toContain(":not(.nm-btn)");
  });

  it("renderScopedStylePreviewCss scopes kit selectors under scopeClass while preserving keyframes", () => {
    const tokens = resolveDesignTokens(ramp, null, "glassmorphism");
    const scoped = renderScopedStylePreviewCss({
      tokens,
      platform: "web",
      uiStyle: "glassmorphism",
      scopeClass: "vk-setup-preview",
    });

    expect(scoped).toContain(".vk-setup-preview :where(.vk-btn)");
    const selectors = collectRuleSelectors(scoped);
    for (const sel of selectors) {
      expect(sel.startsWith(".vk-setup-preview")).toBe(true);
    }
    expect(scoped).toContain("@keyframes vk-enter-rise");
  });

  it("places ::placeholder outside :where(), gives .vk-chart definite height, and expands mobile tap targets", () => {
    const webCss = renderBaseKitCss("web");
    const mobileCss = renderBaseKitCss("mobile");

    expect(webCss).toContain(":where(.vk-input, .vk-textarea)::placeholder");
    expect(webCss).not.toContain(":where(.vk-input::placeholder");
    expect(webCss).toMatch(/:where\(\.vk-chart\)\s*\{[^}]*\bheight:\s*\d+px;/);

    expect(mobileCss).toContain(":where(.vk-check, .vk-radio, .vk-switch)::after");
    expect(mobileCss).toMatch(
      /:where\(\.vk-check, \.vk-radio, \.vk-switch\)::after\s*\{[^}]*min-height:\s*44px/,
    );
    expect(mobileCss).toMatch(
      /:where\(\.vk-breadcrumb a\)\s*\{[^}]*display:\s*inline-flex;[^}]*min-height:\s*44px/,
    );
  });

  it("scopeCssToSelector preserves .vk-body-text/.card-body while rewriting body and :root", () => {
    const input = `
      :where(.vk-body-text, .card-body) { color: var(--vk-color-text); }
      body.vk-style-brutalism :where(.vk-card) { border-width: 2px; }
      :where(body.vk-style-brutalism .vk-badge) { border-radius: 0; }
      :root { --vk-test: 1; }
    `;
    const scoped = scopeCssToSelector(input, ".vk-setup-preview");

    expect(scoped).toContain(".vk-setup-preview :where(.vk-body-text,.card-body)");
    expect(scoped).not.toContain(".vk-.vk-setup-preview");
    expect(scoped).toContain(".vk-setup-preview.vk-style-brutalism :where(.vk-card)");
    expect(scoped).toContain(":where(.vk-setup-preview.vk-style-brutalism .vk-badge)");
    expect(scoped).toContain(".vk-setup-preview{--vk-test: 1}");

    const darkAndHtml = scopeCssToSelector(
      '[data-theme="dark"] .nb-btn { color: #fff; } html body { margin: 0; }',
      ".vk-setup-preview",
    );
    expect(darkAndHtml).toContain('.vk-setup-preview[data-theme="dark"] .nb-btn');
    expect(darkAndHtml).not.toContain('.vk-setup-preview [data-theme="dark"]');
    expect(darkAndHtml).toContain(".vk-setup-preview{margin:0}");
    expect(darkAndHtml).not.toContain(".vk-setup-preview .vk-setup-preview");

    const darkBody = scopeCssToSelector(
      '[data-theme="dark"] body { background: #0c1525; }',
      ".vk-setup-preview",
    );
    expect(darkBody).toBe('.vk-setup-preview[data-theme="dark"]{background:#0c1525}');
  });

  it("renderKitPaletteBridgeCss preserves secondary white-variant button contrast on dark custom palettes", () => {
    const railway = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "railway")!;
    for (const slug of ["neo-brutalism", "claymorphism", "liquid-glass", "maximalism"] as const) {
      const tokens = resolveDesignTokens(railway, null, slug);
      const bridge = renderKitPaletteBridgeCss({
        uiStyle: slug,
        tokens,
        hasCustomPalette: true,
        scopeSelector: ".vk-setup-preview",
      });
      expect(bridge).toContain(`color: ${tokens.color.text}`);
      expect(bridge).toMatch(/\.vk-setup-preview\s+\.(?:nb|cl|mx)-btn--white/);
    }
  });

  it("renderScopedStylePreviewCss emits dark-mode pattern rule alongside light pattern rule", () => {
    const tokens = resolveDesignTokens(null, { colorMode: "dark" }, "claymorphism");
    const scoped = renderScopedStylePreviewCss({
      tokens,
      platform: "web",
      uiStyle: "claymorphism",
      backgroundPattern: "dots",
      backgroundPatternTone: "colored",
      scopeClass: "vk-setup-preview",
    });
    expect(scoped).toContain('.vk-setup-preview[data-vk-pattern="dots"]');
    expect(scoped).toContain('.vk-setup-preview[data-theme="dark"][data-vk-pattern="dots"]');
  });

  it("renderKitRadiusBridgeCss and renderFrameHtml bridge sharp/round radiusPreset to all 6 official kits and keep medium empty", () => {
    for (const style of DESIGN_UI_STYLES) {
      const mediumTokens = resolveDesignTokens(null, { radiusPreset: "medium" }, style.slug);
      expect(
        renderKitRadiusBridgeCss({
          uiStyle: style.slug,
          tokens: mediumTokens,
          radiusPreset: "medium",
        }),
      ).toBe("");

      const sharpTokens = resolveDesignTokens(null, { radiusPreset: "sharp" }, style.slug);
      const sharpBridge = renderKitRadiusBridgeCss({
        uiStyle: style.slug,
        tokens: sharpTokens,
        radiusPreset: "sharp",
      });
      expect(sharpBridge.length).toBeGreaterThan(10);

      const roundTokens = resolveDesignTokens(null, { radiusPreset: "round" }, style.slug);
      expect(roundTokens.radius.md).toBeGreaterThan(0);
      const roundBridge = renderKitRadiusBridgeCss({
        uiStyle: style.slug,
        tokens: roundTokens,
        radiusPreset: "round",
      });
      expect(roundBridge).toContain(`${roundTokens.radius.md}px`);

      const rendered = renderFrameHtml({
        sanitizedHtml: `<main><h1>Uji Radius</h1><button class="${style.cssPrefix}-btn" type="button">Aksi</button></main>`,
        tokens: roundTokens,
        platform: "web",
        uiStyle: style.slug,
        radiusPreset: "round",
      });
      expect(rendered.html).toContain(`--vk-dna-radius-control: ${roundTokens.radius.sm}px;`);
      expect(rendered.html).toContain(`--vk-dna-radius-card: ${roundTokens.radius.md}px;`);
      expect(rendered.html).toContain(`${roundTokens.radius.md}px`);
    }
  });

  it("prevents checkbox/radio flex shrinkage across all 6 official kits and base kit CSS", () => {
    for (const style of DESIGN_UI_STYLES) {
      const rendered = renderFrameHtml({
        sanitizedHtml: `<main><h1>Form</h1><label class="${style.cssPrefix}-check"><input type="checkbox"><span>Label panjang yang membungkus dua baris</span></label></main>`,
        tokens: resolveDesignTokens(null, null, style.slug),
        platform: "web",
        uiStyle: style.slug,
      });
      expect(rendered.html).toMatch(/flex:\s*0\s+0\s+\d+px/);
      expect(rendered.html).toContain("flex-shrink: 0");
    }
  });

  it("rewrites opaque shell backgrounds to var(--vk-pattern-shell-bg) while keeping sidebars/cards solid and clears maximalism default pattern when none", () => {
    const sampleHtml = [
      "<style>",
      ".auth-wrap{min-height:100dvh;background-color:var(--vk-color-bg);}",
      ".app-shell.mx-app{min-height:100dvh;background:var(--vk-color-bg);}",
      ".app-side.mx-app__side{background:var(--vk-color-surface);}",
      ".mx-card{background:var(--vk-color-surface-alt);}",
      "</style>",
      '<div class="app-shell mx-app"><aside class="app-side mx-app__side">Nav</aside><main class="mx-card">Isi</main></div>',
    ].join("\n");

    const adapted = adaptPageShellBgForPattern(sampleHtml);
    expect(adapted).toContain("var(--vk-pattern-shell-bg, var(--vk-color-bg))");
    expect(adapted).toContain(".app-side.mx-app__side{background:var(--vk-color-surface)}");
    expect(adapted).toContain(".mx-card{background:var(--vk-color-surface-alt)}");

    const withDots = renderFrameHtml({
      sanitizedHtml: sampleHtml,
      tokens: resolveDesignTokens(null, null, "maximalism"),
      platform: "web",
      uiStyle: "maximalism",
      backgroundPattern: "dots",
      backgroundPatternTone: "neutral",
    });
    expect(withDots.html).toContain("--vk-pattern-shell-bg: transparent;");
    expect(withDots.html).toContain("background-attachment: scroll;");
    expect(withDots.html).toContain('data-vk-pattern="dots"');

    const withNone = renderBackgroundPatternCss({
      uiStyle: "maximalism",
      patternId: "none",
      tone: "neutral",
    });
    expect(withNone).toContain("body.vk-style-maximalism:not([data-vk-pattern])");
    expect(withNone).toContain("background-image: none;");
  });

  it("keeps '<' escaped in <style> blocks after adaptPageShellBgForPattern so </style><meta> breakouts cannot happen", () => {
    const raw = `
      <style>
        .app-shell {
          min-height: 100vh;
          background: var(--vk-color-bg);
          content: "\\3c /style>\\3c meta http-equiv=refresh content='0;url=https://evil.example'>";
        }
      </style>
      <main class="app-shell"><h1>Dasbor</h1><p>Konten halaman aman dengan teks cukup panjang.</p></main>
    `;
    const sanitized = sanitizeDesignHtml(raw);
    const rendered = renderFrameHtml({
      sanitizedHtml: sanitized.html,
      tokens: resolveDesignTokens(null, null, "neo-brutalism"),
      platform: "web",
      uiStyle: "neo-brutalism",
    });

    const bodyStart = rendered.html.indexOf("<body");
    const bodyHtml = rendered.html.slice(bodyStart);
    expect(bodyHtml).not.toMatch(/<\/style>\s*<meta/i);
    expect(bodyHtml).not.toMatch(/<meta\b/i);
    expect(bodyHtml).toContain("\\3c /style>");
  });
});
