import { describe, expect, it } from "vitest";
import {
  CANVAS_MAX_SCALE,
  CANVAS_MIN_SCALE,
  cancelLibraryAnimation,
  clampCanvasPanPosition,
  classifyWheelGesture,
  computeExponentialZoomScale,
  computeZoomAroundClientPoint,
  extractWheelZoomDelta,
  normalizeWheelDeltaValue,
} from "@/design/canvas-transform";

describe("DesignKit canvas smooth zoom and scroll-pan helpers", () => {
  it("classifies Shift/Ctrl/Meta wheel as zoom and unmodified wheel as pan", () => {
    expect(classifyWheelGesture({ shiftKey: true })).toBe("zoom");
    expect(classifyWheelGesture({ ctrlKey: true })).toBe("zoom");
    expect(classifyWheelGesture({ metaKey: true })).toBe("zoom");
    expect(classifyWheelGesture({ shiftKey: false, ctrlKey: false })).toBe(
      "pan",
    );
  });

  it("normalizes pixel, line, and page wheel delta modes and supports Shift+deltaX conversion", () => {
    expect(normalizeWheelDeltaValue(100, 0)).toBe(100);
    expect(normalizeWheelDeltaValue(3, 1)).toBe(48);
    expect(normalizeWheelDeltaValue(1, 2)).toBe(400);

    // Browser/OS converting Shift + vertical scroll into horizontal deltaX
    expect(
      extractWheelZoomDelta({
        deltaX: -100,
        deltaY: 0,
        deltaMode: 0,
        shiftKey: true,
      }),
    ).toBe(-100);

    // Standard Shift + vertical scroll with deltaY
    expect(
      extractWheelZoomDelta({
        deltaX: 0,
        deltaY: 100,
        deltaMode: 0,
        shiftKey: true,
      }),
    ).toBe(100);

    // Unmodified horizontal wheel should not fabricate zoom delta
    expect(
      extractWheelZoomDelta({
        deltaX: 80,
        deltaY: 0,
        deltaMode: 0,
        shiftKey: false,
      }),
    ).toBe(0);
  });

  it("scales proportionally without snapping straight to bounds on a single 100px mouse notch", () => {
    const zoomedIn = computeExponentialZoomScale(1, -100);
    const zoomedOut = computeExponentialZoomScale(1, 100);

    expect(zoomedIn).toBeGreaterThan(1.1);
    expect(zoomedIn).toBeLessThan(1.3);
    expect(zoomedOut).toBeLessThan(0.9);
    expect(zoomedOut).toBeGreaterThan(0.75);

    expect(computeExponentialZoomScale(CANVAS_MAX_SCALE, -240)).toBe(
      CANVAS_MAX_SCALE,
    );
    expect(computeExponentialZoomScale(CANVAS_MIN_SCALE, 240)).toBe(
      CANVAS_MIN_SCALE,
    );
  });

  it("keeps the cursor anchor stationary while zooming around a client point", () => {
    const wrapperOrigin = { left: 100, top: 200 };
    const start = { scale: 1, positionX: 40, positionY: -20 };
    const clientX = 500; // localX = 400 -> contentX = 360
    const clientY = 420; // localY = 220 -> contentY = 240
    const next = computeZoomAroundClientPoint(
      start,
      1.5,
      clientX,
      clientY,
      wrapperOrigin,
    );

    const projectedLocalX = next.positionX + 360 * next.scale;
    const projectedLocalY = next.positionY + 240 * next.scale;
    expect(projectedLocalX).toBeCloseTo(400, 6);
    expect(projectedLocalY).toBeCloseTo(220, 6);
  });

  it("allows smooth vertical panning even when only 1 short frame is rendered while preventing full off-screen loss", () => {
    const singleFrameBounds = {
      wrapperWidth: 960,
      wrapperHeight: 540,
      contentWidth: 700,
      contentHeight: 460,
    };

    // Moving vertically upward or downward stays flexible instead of locked at 0
    const movedUp = clampCanvasPanPosition(0, -180, 1, singleFrameBounds);
    const movedDown = clampCanvasPanPosition(0, 180, 1, singleFrameBounds);
    expect(movedUp.y).toBe(-180);
    expect(movedDown.y).toBe(180);

    // Extreme scroll stops before the frame disappears outside viewport
    const tooHigh = clampCanvasPanPosition(0, -2000, 1, singleFrameBounds);
    const tooLow = clampCanvasPanPosition(0, 2000, 1, singleFrameBounds);
    expect(tooHigh.y).toBe(120 - 460);
    expect(tooLow.y).toBe(540 - 120);
  });

  it("cancels active react-zoom-pan-pinch animation frame and resolves pending promise", () => {
    const cancelled: number[] = [];
    const prevCancel = globalThis.cancelAnimationFrame;
    globalThis.cancelAnimationFrame = (id: number) => {
      cancelled.push(id);
    };
    try {
      let resolved = false;
      const fakeInstance = {
        animation: () => {},
        animationFrame: 42,
        animationResolve: () => {
          resolved = true;
        },
      };
      cancelLibraryAnimation(fakeInstance);
      expect(cancelled).toEqual([42]);
      expect(fakeInstance.animation).toBeNull();
      expect(fakeInstance.animationFrame).toBeNull();
      expect(fakeInstance.animationResolve).toBeNull();
      expect(resolved).toBe(true);
    } finally {
      globalThis.cancelAnimationFrame = prevCancel;
    }
  });
});
