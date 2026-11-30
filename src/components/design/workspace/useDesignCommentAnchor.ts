"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { DesignCommentViewItem } from "@/components/design/CommentSidebar";
import type { SelectedElementPayload } from "@/components/design/PageFrame";
import { resolveDesignPagePlatform } from "@/core/design-state";
import {
  computeRevisionPopoverPosition,
  getFrameBoxMetrics,
  resolveFrameViewportForPage,
  REVISION_POPOVER_HEIGHT,
  REVISION_POPOVER_WIDTH,
  type CanvasTool,
  type RevisionPopoverPosition,
} from "@/design/canvas-flow";
import {
  applyElementSelection,
  removeSelectedAreaByVkId,
  replaceActiveElementScope,
  type PendingAreaTargets,
} from "@/design/inspector-helpers";
import type { DesignPageViewItem, DeviceViewportKey } from "@/design/types";
import type { DesignPlatform } from "@/lib/schemas/design";

export function useDesignCommentAnchor(params: {
  platform: DesignPlatform;
  viewport: DeviceViewportKey;
  activeTool: CanvasTool;
  localPages: readonly DesignPageViewItem[];
  comments: readonly DesignCommentViewItem[];
  selectedPageKey: string | null;
  hasActiveDummyAction: boolean;
  canvasFullscreen: boolean;
  canvasViewportRef: RefObject<HTMLDivElement | null>;
  onSelectPageKey: (key: string | null) => void;
  onRevealAndZoomToPage: (pageKey: string) => void;
}) {
  const {
    platform,
    viewport,
    activeTool,
    localPages,
    comments,
    selectedPageKey,
    hasActiveDummyAction,
    canvasFullscreen,
    canvasViewportRef,
    onSelectPageKey,
    onRevealAndZoomToPage,
  } = params;

  const [selectionState, setSelectionState] = useState<{
    targets: PendingAreaTargets | null;
    limitReached: boolean;
  }>({ targets: null, limitReached: false });
  const pendingTargets = selectionState.targets;
  const selectionLimitNotice = selectionState.limitReached;

  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [commentFilter, setCommentFilter] = useState<"open" | "resolved">(
    "open",
  );
  const [commentDraft, setCommentDraft] = useState("");
  const [commentsMinimized, setCommentsMinimized] = useState(false);
  const [promptAnchor, setPromptAnchor] =
    useState<RevisionPopoverPosition | null>(null);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const anchorRafRef = useRef<number | null>(null);
  const scheduleAnchorCallbackRef = useRef<(() => void) | null>(null);

  const notifyTransformAnchor = useCallback(() => {
    scheduleAnchorCallbackRef.current?.();
  }, []);

  const clearPendingTargets = useCallback(() => {
    setSelectionState({ targets: null, limitReached: false });
  }, []);

  const handleSidebarSelectComment = useCallback(
    (commentId: string) => {
      setActiveCommentId(commentId);
      const target = comments.find((c) => c.id === commentId);
      if (target) {
        onSelectPageKey(target.pageKey);
        setSelectionState({ targets: null, limitReached: false });
        setCommentDraft("");
        setCommentFilter(target.status);
        onRevealAndZoomToPage(target.pageKey);
      }
    },
    [comments, onRevealAndZoomToPage, onSelectPageKey],
  );

  const activeComment = useMemo(
    () =>
      activeCommentId
        ? (comments.find((c) => c.id === activeCommentId) ?? null)
        : null,
    [comments, activeCommentId],
  );

  const handleSelectElement = useCallback(
    (pageKey: string, element: SelectedElementPayload) => {
      onSelectPageKey(pageKey);
      setSelectionState((prev) => {
        const result = applyElementSelection(prev.targets, pageKey, element);
        return { targets: result.next, limitReached: result.limitReached };
      });
    },
    [onSelectPageKey],
  );

  const handleSelectActiveTargetIndex = useCallback((index: number) => {
    setSelectionState((prev) => {
      if (!prev.targets || prev.targets.elements.length === 0) return prev;
      const safeIdx = Math.max(
        0,
        Math.min(index, prev.targets.elements.length - 1),
      );
      return {
        targets: { ...prev.targets, activeIndex: safeIdx },
        limitReached: false,
      };
    });
  }, []);

  const handleRemoveTargetVkId = useCallback((vkId: string) => {
    setSelectionState((prev) => ({
      targets: removeSelectedAreaByVkId(prev.targets, vkId),
      limitReached: false,
    }));
  }, []);

  const handleUpdateTargetElement = useCallback(
    (el: SelectedElementPayload) => {
      setSelectionState((prev) => ({
        targets: replaceActiveElementScope(prev.targets, el),
        limitReached: false,
      }));
    },
    [],
  );

  const selectedPage = selectedPageKey
    ? (localPages.find((p) => p.key === selectedPageKey) ?? null)
    : null;

  const activeTargetElement = pendingTargets
    ? (pendingTargets.elements[
        Math.max(
          0,
          Math.min(
            pendingTargets.activeIndex,
            Math.max(0, pendingTargets.elements.length - 1),
          ),
        )
      ] ?? null)
    : null;

  const showPromptBar =
    (activeTool === "select" || activeTool === "comment") &&
    Boolean(pendingTargets || selectedPage) &&
    !hasActiveDummyAction;
  const activePromptPageKey = pendingTargets?.pageKey ?? selectedPage?.key ?? null;
  const activePromptPage = activePromptPageKey
    ? (localPages.find((p) => p.key === activePromptPageKey) ?? null)
    : null;

  const activePromptFrameMetrics = useMemo(() => {
    const pPlat = resolveDesignPagePlatform(activePromptPage?.platform, platform);
    const pViewport = resolveFrameViewportForPage(pPlat, viewport);
    return getFrameBoxMetrics(pPlat, pViewport);
  }, [activePromptPage?.platform, platform, viewport]);

  const anchorScopeKey = showPromptBar ? (activePromptPageKey ?? "") : null;
  const [prevAnchorScopeKey, setPrevAnchorScopeKey] = useState(anchorScopeKey);
  if (anchorScopeKey !== prevAnchorScopeKey) {
    setPrevAnchorScopeKey(anchorScopeKey);
    setPromptAnchor(null);
  }

  const schedulePromptAnchorUpdate = useCallback(() => {
    if (anchorRafRef.current !== null) {
      cancelAnimationFrame(anchorRafRef.current);
    }
    anchorRafRef.current = requestAnimationFrame(() => {
      anchorRafRef.current = null;
      const vpEl = canvasViewportRef.current;
      if (!vpEl || !activePromptPageKey || !showPromptBar) return;

      const frameEl = document.getElementById(
        `canvas-frame-${activePromptPageKey}`,
      );
      if (!frameEl) return;

      const vpRect = vpEl.getBoundingClientRect();
      const frameDomRect = frameEl.getBoundingClientRect();
      const previewEl = vpEl.querySelector<HTMLElement>(
        `[data-vk-preview-box="${activePromptPageKey}"]`,
      );

      let targetBand: { top: number; height: number } | null = null;
      if (
        activeTargetElement &&
        previewEl &&
        activePromptFrameMetrics.dims.height > 0
      ) {
        const previewRect = previewEl.getBoundingClientRect();
        const rawTop =
          previewRect.top -
          vpRect.top +
          (activeTargetElement.rect.y / activePromptFrameMetrics.dims.height) *
            previewRect.height;
        const rawHeight =
          (activeTargetElement.rect.height / activePromptFrameMetrics.dims.height) *
          previewRect.height;
        const clampedTop = Math.max(
          previewRect.top - vpRect.top,
          Math.min(previewRect.bottom - vpRect.top - 40, rawTop),
        );
        targetBand = {
          top: clampedTop,
          height: Math.max(24, rawHeight),
        };
      }

      const popEl = popoverRef.current;
      const nextPos = computeRevisionPopoverPosition({
        viewportWidth: vpRect.width,
        viewportHeight: vpRect.height,
        frameRect: {
          left: frameDomRect.left - vpRect.left,
          top: frameDomRect.top - vpRect.top,
          width: frameDomRect.width,
          height: frameDomRect.height,
        },
        targetBand,
        popoverWidth: popEl?.offsetWidth || REVISION_POPOVER_WIDTH,
        popoverHeight: popEl?.offsetHeight || REVISION_POPOVER_HEIGHT,
      });

      setPromptAnchor((prev) =>
        prev &&
        prev.left === nextPos.left &&
        prev.top === nextPos.top &&
        prev.placement === nextPos.placement
          ? prev
          : nextPos,
      );
    });
  }, [
    activePromptPageKey,
    activeTargetElement,
    activePromptFrameMetrics.dims.height,
    canvasViewportRef,
    showPromptBar,
  ]);

  useEffect(() => {
    scheduleAnchorCallbackRef.current = schedulePromptAnchorUpdate;
  }, [schedulePromptAnchorUpdate]);

  useEffect(() => {
    if (!canvasFullscreen && !commentsMinimized) return;
    const id = window.requestAnimationFrame(() => schedulePromptAnchorUpdate());
    return () => window.cancelAnimationFrame(id);
  }, [canvasFullscreen, commentsMinimized, schedulePromptAnchorUpdate]);

  useEffect(() => {
    if (!showPromptBar) return;
    schedulePromptAnchorUpdate();
    const vpEl = canvasViewportRef.current;
    if (!vpEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => schedulePromptAnchorUpdate());
    ro.observe(vpEl);
    return () => {
      ro.disconnect();
      if (anchorRafRef.current !== null) {
        cancelAnimationFrame(anchorRafRef.current);
        anchorRafRef.current = null;
      }
    };
  }, [
    showPromptBar,
    activePromptPageKey,
    pendingTargets,
    viewport,
    commentsMinimized,
    localPages.length,
    canvasViewportRef,
    schedulePromptAnchorUpdate,
  ]);

  return {
    selectionState,
    setSelectionState,
    pendingTargets,
    selectionLimitNotice,
    clearPendingTargets,
    activeCommentId,
    setActiveCommentId,
    commentFilter,
    setCommentFilter,
    commentDraft,
    setCommentDraft,
    commentsMinimized,
    setCommentsMinimized,
    promptAnchor,
    popoverRef,
    activeComment,
    selectedPage,
    showPromptBar,
    notifyTransformAnchor,
    schedulePromptAnchorUpdate,
    handleSidebarSelectComment,
    handleSelectElement,
    handleSelectActiveTargetIndex,
    handleRemoveTargetVkId,
    handleUpdateTargetElement,
  };
}
