import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getFrameInspectorScript } from "@/design/inspector-script";
import { injectPluginRuntimesIntoSrcDoc } from "@/design/plugin-inject";
import { renderFrameHtml } from "@/design/render";
import { CUSTOM_STYLE_NATIVE_LIGHT_TOKENS } from "@/design/styles/catalog";

describe("injectPluginRuntimesIntoSrcDoc", () => {
  it("injects enabled plugin scripts with the frame CSP nonce and handles $& safely", () => {
    const { html, nonce } = renderFrameHtml({
      sanitizedHtml: `<main><h1>Demo</h1><div data-vk-carousel></div></main>`,
      tokens: CUSTOM_STYLE_NATIVE_LIGHT_TOKENS,
      platform: "web",
      uiStyle: "custom",
    });

    const injected = injectPluginRuntimesIntoSrcDoc(html, {
      carousel: 'console.log("$& $1 carousel-ready");',
      charts: 'console.log("charts-ready");',
    });

    expect(injected).toContain(
      `<script nonce="${nonce}" data-vk-plugin="carousel">console.log("$& $1 carousel-ready");</script>`,
    );
    expect(injected).toContain(
      `<script nonce="${nonce}" data-vk-plugin="charts">console.log("charts-ready");</script>`,
    );

    // Idempotent when called again
    const twice = injectPluginRuntimesIntoSrcDoc(injected, {
      carousel: "should-not-duplicate",
    });
    expect(twice).toBe(injected);
  });

  it("escapes </script sequences inside plugin code", () => {
    const { html } = renderFrameHtml({
      sanitizedHtml: "<main><h1>Demo</h1></main>",
      tokens: CUSTOM_STYLE_NATIVE_LIGHT_TOKENS,
      platform: "web",
      uiStyle: "custom",
    });

    const injected = injectPluginRuntimesIntoSrcDoc(html, {
      portfolio: 'var s = "</script><script>alert(1)</script>";',
    });
    expect(injected).not.toContain('var s = "</script>');
    expect(injected).toContain("<\\/script>");
  });

  it("marks carousel pause and portfolio lightbox controls and exempts [data-vk-tab] in inspector", () => {
    const carouselSource = readFileSync(
      path.join(process.cwd(), "src/design/plugins/runtime/carousel.ts"),
      "utf8",
    );
    const portfolioSource = readFileSync(
      path.join(process.cwd(), "src/design/plugins/runtime/portfolio.ts"),
      "utf8",
    );
    expect(carouselSource).toContain("data-vk-carousel-pause");
    expect(portfolioSource).toContain("data-vk-lightbox");

    const inspectorScript = getFrameInspectorScript();
    expect(inspectorScript).toContain("[data-vk-tab]");
    expect(inspectorScript).toContain("[data-vk-carousel-pause]");
    expect(inspectorScript).toContain("[data-vk-lightbox]");
  });
});
