import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadMotionRuntimeCode,
  resetMotionRuntimeCacheForTest,
} from "@/components/design/use-motion-runtime-url";
import { injectMotionRuntimeIntoSrcDoc } from "@/design/motion-inject";
import { renderFrameHtml } from "@/design/render";
import { resolveDesignTokens } from "@/design/tokens";

describe("DesignKit motion runtime injection & loader retry", () => {
  afterEach(() => {
    resetMotionRuntimeCacheForTest();
    vi.unstubAllGlobals();
  });

  it("injects runtime code containing $&, $1, and </script> without corrupting </body>", () => {
    const srcDoc = [
      "<!doctype html>",
      "<html>",
      "<head><meta http-equiv=\"Content-Security-Policy\" content=\"script-src 'nonce-testNonce123456'\"></head>",
      "<body>",
      "<main><h1>Kasir</h1></main>",
      "</body>",
      "</html>",
    ].join("\n");

    const runtimeCode =
      'var re = str.replace(/foo/g, "$&-$1"); var end = "</script>";';

    const result = injectMotionRuntimeIntoSrcDoc(srcDoc, runtimeCode);

    expect(result.match(/<\/body>/gi)).toHaveLength(1);
    expect(result).toContain('id="vk-motion-runtime"');
    expect(result).toContain('nonce="testNonce123456"');
    expect(result).toContain('"$&-$1"');
    expect(result).toContain("<\\/script>");
    expect(result.indexOf('id="vk-motion-runtime"')).toBeLessThan(
      result.indexOf("</body>"),
    );
  });

  it("is idempotent when vk-motion-runtime is already injected or nonce is missing", () => {
    const withRuntime =
      '<html><head><meta content="script-src \'nonce-abc1234567890123\'"></head><body><script id="vk-motion-runtime"></script></body></html>';
    expect(injectMotionRuntimeIntoSrcDoc(withRuntime, "console.log(1)")).toBe(
      withRuntime,
    );

    const noNonce = "<html><head></head><body><main></main></body></html>";
    expect(injectMotionRuntimeIntoSrcDoc(noNonce, "console.log(1)")).toBe(
      noNonce,
    );
  });

  it("clears failed inflight fetch cache so subsequent mounts can retry loading runtime", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({
        ok: false,
        text: async () => "",
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "window.__vkMotionLoaded = true;",
      });

    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", fetchMock);

    expect(await loadMotionRuntimeCode()).toBeNull();
    expect(await loadMotionRuntimeCode()).toBeNull();
    expect(await loadMotionRuntimeCode()).toBe("window.__vkMotionLoaded = true;");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("marks body with data-vk-canvas-frame='true' only when canvasMode is enabled", () => {
    const baseOpts = {
      sanitizedHtml: "<main><h1>Beranda</h1></main>",
      tokens: resolveDesignTokens(null, null, "swiss-grid"),
      platform: "web" as const,
      uiStyle: "swiss-grid" as const,
      nonce: "nonce-1234567890",
    };

    const canvasResult = renderFrameHtml({ ...baseOpts, canvasMode: true });
    expect(canvasResult.html).toContain('data-vk-canvas-frame="true"');

    const exportResult = renderFrameHtml(baseOpts);
    expect(exportResult.html).not.toContain("data-vk-canvas-frame");
  });
});

