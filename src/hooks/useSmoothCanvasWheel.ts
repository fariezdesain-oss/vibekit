"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { ReactZoomPanPinchContentRef } from "react-zoom-pan-pinch";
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
  type WheelGestureKind,
} from "@/design/canvas-transform";

const SMOOTH_TAU_MS = 45;
const ORIGIN_ZERO = { left: 0, top: 0 };

export interface SmoothWheelInput {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  clientX: number;
  clientY: number;
}

interface WheelAnimationTarget {
  active: boolean;
  mode: WheelGestureKind;
  scale: number;
  positionX: number;
  positionY: number;
  anchorLocalX: number;
  anchorLocalY: number;
}

/**
 * Intercepts wheel events inside the DesignKit canvas wrapper (and forwarded
 * wheel messages from inside preview iframes) so unmodified scrolling pans
 * smoothly up/down and Shift+Scroll (plus pinch Ctrl/Meta) zooms smoothly at 60fps.
 */
export function useSmoothCanvasWheel(
  containerRef: RefObject<HTMLDivElement | null>,
  transformRef: RefObject<ReactZoomPanPinchContentRef | null>,
  enabled: boolean,
  onTransformChange?: () => void,
) {
  const targetRef = useRef<WheelAnimationTarget | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const processWheelRef = useRef<((input: SmoothWheelInput) => void) | null>(
    null,
  );
  const onTransformChangeRef = useRef(onTransformChange);

  useEffect(() => {
    onTransformChangeRef.current = onTransformChange;
  }, [onTransformChange]);

  const cancelSmoothWheel = useCallback(() => {
    cancelLibraryAnimation(transformRef.current?.instance);
    targetRef.current = null;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, [transformRef]);

  const handleIframeWheel = useCallback((input: SmoothWheelInput) => {
    processWheelRef.current?.(input);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!enabled || !container) {
      processWheelRef.current = null;
      cancelSmoothWheel();
      return;
    }

    const measureDims = () => {
      const ctx = transformRef.current;
      const wrapper = ctx?.instance.wrapperComponent;
      const content = ctx?.instance.contentComponent;
      if (!ctx || !wrapper || !content) return null;
      return {
        ctx,
        wrapper,
        content,
        dims: {
          wrapperWidth: wrapper.clientWidth,
          wrapperHeight: wrapper.clientHeight,
          contentWidth: content.offsetWidth,
          contentHeight: content.offsetHeight,
        },
      };
    };

    const startAnimationLoop = () => {
      if (rafIdRef.current !== null) return;
      let lastTime = performance.now();

      const step = (now: number) => {
        const tgt = targetRef.current;
        const measured = measureDims();
        if (!tgt || !tgt.active || !measured) {
          rafIdRef.current = null;
          return;
        }

        const dt = Math.min(40, Math.max(1, now - lastTime));
        lastTime = now;
        const factor = 1 - Math.exp(-dt / SMOOTH_TAU_MS);
        const cur = measured.ctx.instance.state;

        if (tgt.mode === "zoom") {
          const scaleDiff = Math.abs(tgt.scale - cur.scale);
          const settled = scaleDiff < 0.0008;
          const nextScale = settled
            ? tgt.scale
            : cur.scale + (tgt.scale - cur.scale) * factor;
          const anchored = computeZoomAroundClientPoint(
            cur,
            nextScale,
            tgt.anchorLocalX,
            tgt.anchorLocalY,
            ORIGIN_ZERO,
          );
          const clamped = clampCanvasPanPosition(
            anchored.positionX,
            anchored.positionY,
            nextScale,
            measured.dims,
          );
          measured.ctx.instance.setState(nextScale, clamped.x, clamped.y);
          onTransformChangeRef.current?.();
          if (settled) {
            targetRef.current = null;
            rafIdRef.current = null;
            return;
          }
        } else {
          const dx = tgt.positionX - cur.positionX;
          const dy = tgt.positionY - cur.positionY;
          const settled = Math.abs(dx) < 0.35 && Math.abs(dy) < 0.35;
          const nextX = settled ? tgt.positionX : cur.positionX + dx * factor;
          const nextY = settled ? tgt.positionY : cur.positionY + dy * factor;
          measured.ctx.instance.setState(cur.scale, nextX, nextY);
          onTransformChangeRef.current?.();
          if (settled) {
            targetRef.current = null;
            rafIdRef.current = null;
            return;
          }
        }

        rafIdRef.current = requestAnimationFrame(step);
      };

      rafIdRef.current = requestAnimationFrame(step);
    };

    const processWheelInput = (input: SmoothWheelInput) => {
      const measured = measureDims();
      if (!measured) return;

      const { ctx, wrapper, dims } = measured;
      cancelLibraryAnimation(ctx.instance);
      const curState = ctx.instance.state;
      const gesture = classifyWheelGesture(input);
      const existing =
        targetRef.current?.active && targetRef.current.mode === gesture
          ? targetRef.current
          : null;
      const baseScale = existing ? existing.scale : curState.scale;
      const baseX = existing ? existing.positionX : curState.positionX;
      const baseY = existing ? existing.positionY : curState.positionY;
      let nextTarget: WheelAnimationTarget;

      if (gesture === "zoom") {
        const zoomDelta = extractWheelZoomDelta(input);
        if (zoomDelta === 0) return;

        const nextScale = computeExponentialZoomScale(
          baseScale,
          zoomDelta,
          CANVAS_MIN_SCALE,
          CANVAS_MAX_SCALE,
        );
        const wrapperRect = wrapper.getBoundingClientRect();
        const anchored = computeZoomAroundClientPoint(
          { scale: baseScale, positionX: baseX, positionY: baseY },
          nextScale,
          input.clientX,
          input.clientY,
          wrapperRect,
        );
        const clamped = clampCanvasPanPosition(
          anchored.positionX,
          anchored.positionY,
          nextScale,
          dims,
        );
        nextTarget = {
          active: true,
          mode: "zoom",
          scale: nextScale,
          positionX: clamped.x,
          positionY: clamped.y,
          anchorLocalX: input.clientX - wrapperRect.left,
          anchorLocalY: input.clientY - wrapperRect.top,
        };
      } else {
        const moveX = normalizeWheelDeltaValue(input.deltaX, input.deltaMode);
        const moveY = normalizeWheelDeltaValue(input.deltaY, input.deltaMode);
        if (moveX === 0 && moveY === 0) return;

        const clamped = clampCanvasPanPosition(
          baseX - moveX,
          baseY - moveY,
          baseScale,
          dims,
        );
        nextTarget = {
          active: true,
          mode: "pan",
          scale: baseScale,
          positionX: clamped.x,
          positionY: clamped.y,
          anchorLocalX: 0,
          anchorLocalY: 0,
        };
      }

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (prefersReducedMotion) {
        cancelSmoothWheel();
        ctx.instance.setState(
          nextTarget.scale,
          nextTarget.positionX,
          nextTarget.positionY,
        );
        onTransformChangeRef.current?.();
        return;
      }

      targetRef.current = nextTarget;
      startAnimationLoop();
    };

    processWheelRef.current = processWheelInput;

    const handleNativeWheel = (event: WheelEvent) => {
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      if (
        targetEl?.closest(
          '[data-canvas-overlay], [role="toolbar"], textarea, input, select',
        )
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      processWheelInput({
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        clientX: event.clientX,
        clientY: event.clientY,
      });
    };

    container.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => {
      processWheelRef.current = null;
      container.removeEventListener("wheel", handleNativeWheel);
      cancelSmoothWheel();
    };
  }, [containerRef, transformRef, enabled, cancelSmoothWheel]);

  return { cancelSmoothWheel, handleIframeWheel };
}
