import { describe, expect, it } from "vitest";
import { shouldDisableCanvasIframePointer } from "@/design/canvas-scale";
import { getFrameInspectorScript } from "@/design/inspector-script";

describe("DesignKit Mobile & PWA Prototype Mode", () => {
  it("allows iframe touch pointer in Prototype Mode and Comment Mode, while keeping Select Mode overlay active on coarse pointers", () => {
    expect(
      shouldDisableCanvasIframePointer({
        spacePanning: false,
        iframePanning: false,
        isCoarsePointer: true,
        commentMode: false,
        prototypeMode: true,
      }),
    ).toBe(false);

    expect(
      shouldDisableCanvasIframePointer({
        spacePanning: false,
        iframePanning: false,
        isCoarsePointer: true,
        commentMode: true,
        prototypeMode: false,
      }),
    ).toBe(false);

    expect(
      shouldDisableCanvasIframePointer({
        spacePanning: false,
        iframePanning: false,
        isCoarsePointer: true,
        commentMode: false,
        prototypeMode: false,
      }),
    ).toBe(true);

    expect(
      shouldDisableCanvasIframePointer({
        spacePanning: true,
        iframePanning: false,
        isCoarsePointer: true,
        commentMode: false,
        prototypeMode: true,
      }),
    ).toBe(true);

    expect(
      shouldDisableCanvasIframePointer({
        spacePanning: false,
        iframePanning: true,
        isCoarsePointer: false,
        commentMode: false,
        prototypeMode: true,
      }),
    ).toBe(true);
  });

  it("includes single-finger touch tap vs drag-to-pan handling without breaking comment long-press", () => {
    const script = getFrameInspectorScript();
    expect(script).toContain("TOUCH_PAN_THRESHOLD_PX");
    expect(script).toContain("touchPanCandidate");
    expect(script).toContain("prototypeMode && forwardWheel");
    expect(script).toContain("vk-pan-start");
    expect(script).toContain("vk-pan-move");
    expect(script).toContain("vk-pan-end");
    expect(script).toContain("LONG_PRESS_MS");
    expect(script).toContain("touchcancel");
    expect(script).toContain("finishIframePan(true, 350)");
    expect(script).toMatch(/vk-pan-reset[\s\S]{0,120}touchPanCandidate\s*=\s*null/);
  });
});
