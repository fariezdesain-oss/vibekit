"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactZoomPanPinchContentRef } from "react-zoom-pan-pinch";
import type { CanvasTool } from "@/design/canvas-flow";
import { CANVAS_MIN_SCALE, clampCanvasPanPosition } from "@/design/canvas-transform";
import type {
  IframeKeydownPayload,
  IframeKeyupPayload,
  IframePanPayload,
} from "@/design/inspector-helpers";
import type { DesignPageViewItem, DeviceViewportKey } from "@/design/types";
import {
  matchCanvasShortcutAction,
  useCanvasShortcuts,
} from "@/hooks/useCanvasShortcuts";
import { useSmoothCanvasWheel } from "@/hooks/useSmoothCanvasWheel";
import type { DesignPlatform } from "@/lib/schemas/design";

interface IframePanSession {
  mode: "screen" | "client";
  lastX: number;
  lastY: number;
}

export function useDesignCanvasTransform(params: {
  platform: DesignPlatform;
  canvasActive: boolean;
  visiblePages: readonly DesignPageViewItem[];
  selectedPageKey: string | null;
  focusedPageKey: string | null;
  setupEditorOpen: boolean;
  styleRefOpen: boolean;
  patternEditorOpen: boolean;
  hasBlockingModal?: boolean;
  onClosePatternEditor: () => void;
  onSetPlatformFilterAll: () => void;
  onClearCommentAndDummyOnToolChange: (nextTool: CanvasTool) => void;
  onEscape: () => void;
  notifyTransformAnchor: () => void;
}) {
  const {
    platform,
    canvasActive,
    visiblePages,
    selectedPageKey,
    focusedPageKey,
    setupEditorOpen,
    styleRefOpen,
    patternEditorOpen,
    hasBlockingModal = false,
    onClosePatternEditor,
    onSetPlatformFilterAll,
    onClearCommentAndDummyOnToolChange,
    onEscape,
    notifyTransformAnchor,
  } = params;

  const defaultViewport: DeviceViewportKey =
    platform === "mobile" ? "mobile_390" : "desktop";
  const [viewportSelection, setViewportSelection] = useState<{
    platform: DesignPlatform;
    value: DeviceViewportKey;
  } | null>(null);
  const viewport =
    viewportSelection && viewportSelection.platform === platform
      ? viewportSelection.value
      : defaultViewport;
  const setViewport = useCallback(
    (next: DeviceViewportKey) => {
      setViewportSelection({ platform, value: next });
    },
    [platform],
  );

  const [activeTool, setActiveTool] = useState<CanvasTool>("select");
  const [spacePanning, setSpacePanning] = useState(false);
  const [canvasFullscreen, setCanvasFullscreen] = useState(false);
  const [iframePanning, setIframePanning] = useState(false);

  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const openingFileDialogRef = useRef(false);
  const openingFileDialogTimerRef = useRef<number | null>(null);
  const transformRef = useRef<ReactZoomPanPinchContentRef | null>(null);
  const iframePanRef = useRef<IframePanSession | null>(null);
  const panStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const justPannedUntilRef = useRef(0);

  useEffect(() => {
    return () => {
      if (openingFileDialogTimerRef.current !== null) {
        window.clearTimeout(openingFileDialogTimerRef.current);
      }
    };
  }, []);

  const { cancelSmoothWheel, handleIframeWheel } = useSmoothCanvasWheel(
    canvasViewportRef,
    transformRef,
    canvasActive,
    notifyTransformAnchor,
  );

  const applyIframePanPoint = useCallback(
    (clientX: number, clientY: number) => {
      const pan = iframePanRef.current;
      const ctx = transformRef.current;
      const wrapper = ctx?.instance.wrapperComponent;
      const content = ctx?.instance.contentComponent;
      if (!pan || !ctx || !wrapper || !content) return;

      const dx = clientX - pan.lastX;
      const dy = clientY - pan.lastY;
      pan.lastX = clientX;
      pan.lastY = clientY;
      if (dx === 0 && dy === 0) return;

      const cur = ctx.instance.state;
      const clamped = clampCanvasPanPosition(
        cur.positionX + dx,
        cur.positionY + dy,
        cur.scale,
        {
          wrapperWidth: wrapper.clientWidth,
          wrapperHeight: wrapper.clientHeight,
          contentWidth: content.offsetWidth,
          contentHeight: content.offsetHeight,
        },
      );
      ctx.instance.setState(cur.scale, clamped.x, clamped.y);
      notifyTransformAnchor();
    },
    [notifyTransformAnchor],
  );

  const endIframePan = useCallback(() => {
    if (!iframePanRef.current) return;
    iframePanRef.current = null;
    justPannedUntilRef.current = performance.now() + 120;
    setIframePanning(false);
  }, []);

  const handleIframePan = useCallback(
    (payload: IframePanPayload) => {
      if (payload.type === "vk-pan-start") {
        cancelSmoothWheel();
        const useScreen =
          typeof payload.screenX === "number" &&
          typeof payload.screenY === "number";
        iframePanRef.current = {
          mode: useScreen ? "screen" : "client",
          lastX: (useScreen ? payload.screenX : payload.clientX) ?? 0,
          lastY: (useScreen ? payload.screenY : payload.clientY) ?? 0,
        };
        setIframePanning(true);
        return;
      }
      if (payload.type === "vk-pan-move") {
        const mode = iframePanRef.current?.mode ?? "screen";
        const panX = mode === "screen" ? payload.screenX : payload.clientX;
        const panY = mode === "screen" ? payload.screenY : payload.clientY;
        if (typeof panX === "number" && typeof panY === "number") {
          applyIframePanPoint(panX, panY);
        }
        return;
      }
      endIframePan();
    },
    [applyIframePanPoint, cancelSmoothWheel, endIframePan],
  );

  useEffect(() => {
    if (!iframePanning) return;
    const onMove = (ev: MouseEvent) => {
      if ((ev.buttons & 1) === 0) {
        endIframePan();
        return;
      }
      const mode = iframePanRef.current?.mode ?? "screen";
      applyIframePanPoint(
        mode === "screen" ? ev.screenX : ev.clientX,
        mode === "screen" ? ev.screenY : ev.clientY,
      );
    };
    const onUp = () => endIframePan();
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
    window.addEventListener("touchcancel", onUp);
    window.addEventListener("blur", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
      window.removeEventListener("touchcancel", onUp);
      window.removeEventListener("blur", onUp);
    };
  }, [iframePanning, applyIframePanPoint, endIframePan]);

  const handleSelectTool = useCallback(
    (nextTool: CanvasTool) => {
      setActiveTool(nextTool);
      onClearCommentAndDummyOnToolChange(nextTool);
    },
    [onClearCommentAndDummyOnToolChange],
  );

  const handleFitAll = useCallback(() => {
    cancelSmoothWheel();
    transformRef.current?.fitToView({
      mode: "contain",
      minScale: CANVAS_MIN_SCALE,
      maxScale: 1,
      animationTime: 240,
      animationType: "easeOut",
    });
  }, [cancelSmoothWheel]);

  const handleZoomToPage = useCallback(
    (pageKey: string) => {
      cancelSmoothWheel();
      transformRef.current?.zoomToElement(
        `canvas-frame-${pageKey}`,
        undefined,
        260,
        "easeOut",
      );
    },
    [cancelSmoothWheel],
  );

  const revealAndZoomToPage = useCallback(
    (pageKey: string) => {
      const currentlyVisible = visiblePages.some((p) => p.key === pageKey);
      if (!currentlyVisible) {
        onSetPlatformFilterAll();
        window.requestAnimationFrame(() => handleZoomToPage(pageKey));
        return;
      }
      handleZoomToPage(pageKey);
    },
    [visiblePages, onSetPlatformFilterAll, handleZoomToPage],
  );

  const handleZoomToSelected = useCallback(() => {
    if (!selectedPageKey) return;
    handleZoomToPage(selectedPageKey);
  }, [selectedPageKey, handleZoomToPage]);

  const markOpeningFileDialog = useCallback(() => {
    openingFileDialogRef.current = true;
    if (openingFileDialogTimerRef.current !== null) {
      window.clearTimeout(openingFileDialogTimerRef.current);
    }
    openingFileDialogTimerRef.current = window.setTimeout(() => {
      openingFileDialogRef.current = false;
    }, 1500);
  }, []);

  const toggleCanvasFullscreen = useCallback(async () => {
    const next = !canvasFullscreen;
    setCanvasFullscreen(next);
    if (typeof document === "undefined") return;
    if (next) {
      const stageEl = canvasStageRef.current;
      if (stageEl && typeof stageEl.requestFullscreen === "function") {
        try {
          await stageEl.requestFullscreen();
        } catch {
          // Fallback silently to viewport-fixed fullscreen
        }
      }
    } else if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore if document is no longer fullscreen
      }
    }
  }, [canvasFullscreen]);

  const handleIframeKeydown = useCallback(
    (payload: IframeKeydownPayload) => {
      if (
        !canvasActive ||
        focusedPageKey ||
        setupEditorOpen ||
        styleRefOpen ||
        hasBlockingModal
      ) {
        return;
      }
      if (patternEditorOpen) {
        if (payload.key === "Escape") {
          onClosePatternEditor();
        }
        return;
      }
      if (
        payload.code === "Space" &&
        !payload.ctrlKey &&
        !payload.metaKey &&
        !payload.altKey
      ) {
        setSpacePanning(true);
        return;
      }
      matchCanvasShortcutAction(payload, {
        onSelectTool: handleSelectTool,
        onFitAll: handleFitAll,
        onZoomToSelected: handleZoomToSelected,
        onToggleFullscreen: () => void toggleCanvasFullscreen(),
        onEscape,
      });
    },
    [
      canvasActive,
      focusedPageKey,
      setupEditorOpen,
      styleRefOpen,
      patternEditorOpen,
      hasBlockingModal,
      onClosePatternEditor,
      handleSelectTool,
      handleFitAll,
      handleZoomToSelected,
      toggleCanvasFullscreen,
      onEscape,
    ],
  );

  const handleIframeKeyup = useCallback((payload: IframeKeyupPayload) => {
    if (payload.code === "Space") {
      setSpacePanning(false);
    }
  }, []);

  useCanvasShortcuts({
    enabled:
      canvasActive &&
      !focusedPageKey &&
      !setupEditorOpen &&
      !styleRefOpen &&
      !patternEditorOpen &&
      !hasBlockingModal,
    onSelectTool: handleSelectTool,
    onFitAll: handleFitAll,
    onZoomToSelected: handleZoomToSelected,
    onToggleFullscreen: () => void toggleCanvasFullscreen(),
    onSpacePanChange: setSpacePanning,
    onEscape,
  });

  useEffect(() => {
    if (!canvasFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && !openingFileDialogRef.current) {
        setCanvasFullscreen(false);
      }
    };
    let focusResetTimer: number | null = null;
    const onWindowFocus = () => {
      if (openingFileDialogRef.current) {
        if (focusResetTimer !== null) {
          window.clearTimeout(focusResetTimer);
        }
        focusResetTimer = window.setTimeout(() => {
          focusResetTimer = null;
          openingFileDialogRef.current = false;
        }, 300);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("focus", onWindowFocus);
    return () => {
      if (focusResetTimer !== null) {
        window.clearTimeout(focusResetTimer);
      }
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [canvasFullscreen]);

  return {
    viewport,
    setViewport,
    activeTool,
    setActiveTool,
    spacePanning,
    canvasFullscreen,
    setCanvasFullscreen,
    iframePanning,
    canvasStageRef,
    canvasViewportRef,
    transformRef,
    panStartPosRef,
    justPannedUntilRef,
    cancelSmoothWheel,
    handleIframeWheel,
    handleIframePan,
    handleSelectTool,
    handleFitAll,
    handleZoomToPage,
    revealAndZoomToPage,
    markOpeningFileDialog,
    toggleCanvasFullscreen,
    handleIframeKeydown,
    handleIframeKeyup,
  };
}
