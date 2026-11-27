"use client";

import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Expand,
  ExternalLink,
  FileArchive,
  MessageSquare,
  Moon,
  MousePointerClick,
  Palette,
  RotateCcw,
  Search,
  Shrink,
  Sun,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchContentRef,
} from "react-zoom-pan-pinch";
import { BackgroundPatternPicker } from "@/components/design/BackgroundPatternPicker";
import { CanvasPromptBar } from "@/components/design/CanvasPromptBar";
import { CanvasToolbar } from "@/components/design/CanvasToolbar";
import {
  CommentSidebar,
  type DesignCommentViewItem,
} from "@/components/design/CommentSidebar";
import { DesignMdView } from "@/components/design/DesignMdView";
import {
  DeviceToggle,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import { FoundationCard } from "@/components/design/FoundationCard";
import {
  PageFrame,
  type SelectedElementPayload,
} from "@/components/design/PageFrame";
import { PageFocusModal } from "@/components/design/PageFocusModal";
import {
  PlanEditor,
  type DesignPageViewItem,
} from "@/components/design/PlanEditor";
import { StyleShowcaseStage } from "@/components/design/StyleShowcaseStage";
import { UiStylePicker } from "@/components/design/UiStylePicker";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  canCompleteDesignWorkspace,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import {
  isElementCommentVkId,
} from "@/design/comment-api";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import {
  buildStitchAgentPrompt,
  buildStitchQueuePrompt,
  computeFrameLayout,
  computeRevisionPopoverPosition,
  getDesignWorkspaceTurnState,
  getFrameBoxMetrics,
  resolveFrameViewportForPage,
  REVISION_POPOVER_HEIGHT,
  REVISION_POPOVER_WIDTH,
  type CanvasTool,
  type RevisionPopoverPosition,
} from "@/design/canvas-flow";
import {
  CANVAS_MAX_SCALE,
  CANVAS_MIN_SCALE,
  clampCanvasPanPosition,
} from "@/design/canvas-transform";
import { type DesignFoundationSeed } from "@/design/foundations/catalog";
import {
  applyElementSelection,
  buildDummyActionPreviewEntries,
  describeSemanticAreaLabel,
  removeSelectedAreaByVkId,
  replaceActiveElementScope,
  resolveDummyTargetPage,
  type DummyActionPayload,
  type IframeKeydownPayload,
  type IframeKeyupPayload,
  type IframePanPayload,
  type PendingAreaTargets,
} from "@/design/inspector-helpers";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  DESIGN_UI_STYLES,
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { renderBackgroundPatternCss } from "@/design/styles/pattern-css";
import {
  buildCatalogGoogleFontsHref,
  resolveDesignTokens,
} from "@/design/tokens";
import {
  matchCanvasShortcutAction,
  useCanvasShortcuts,
} from "@/hooks/useCanvasShortcuts";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { useSmoothCanvasWheel } from "@/hooks/useSmoothCanvasWheel";
import { readApiErrorMessage } from "@/lib/http-client";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignProjectStatus,
  DesignTokensOverride,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface IframePanSession {
  mode: "screen" | "client";
  lastX: number;
  lastY: number;
}

interface DesignWorkspaceProps {
  projectId: string;
  platform: DesignPlatform;
  foundationSlug?: string | null;
  foundationName: string;
  tokensOverride?: DesignTokensOverride | null;
  uiStyle?: DesignUiStyleSelection;
  uiStyleName?: string;
  foundations?: DesignFoundationSeed[];
  status: DesignProjectStatus;
  pages: DesignPageViewItem[];
  renderedFrames: Record<string, string>;
  comments: DesignCommentViewItem[];
  designMd: string;
  initialStage?: string;
  initialLatestEventId?: number;
}

export function DesignWorkspace({
  projectId,
  platform,
  foundationSlug = null,
  foundationName,
  tokensOverride = null,
  uiStyle = CUSTOM_DESIGN_UI_STYLE_SLUG,
  uiStyleName,
  foundations = [],
  status,
  pages,
  renderedFrames,
  comments,
  designMd,
  initialStage,
  initialLatestEventId,
}: DesignWorkspaceProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"canvas" | "plan" | "designmd">(
    status === "plan_ready" ? "plan" : "canvas",
  );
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
  const [platformFilter, setPlatformFilter] = useState<"all" | "web" | "mobile">("all");
  const [pageSearchQuery, setPageSearchQuery] = useState("");
  const [selectedPageKey, setSelectedPageKey] = useState<string | null>(null);
  const [pulseTargetKey, setPulseTargetKey] = useState<string | null>(null);
  const [selectionState, setSelectionState] = useState<{
    targets: PendingAreaTargets | null;
    limitReached: boolean;
  }>({ targets: null, limitReached: false });
  const pendingTargets = selectionState.targets;
  const selectionLimitNotice = selectionState.limitReached;
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [focusedPageKey, setFocusedPageKey] = useState<string | null>(null);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [commentFilter, setCommentFilter] = useState<"open" | "resolved">(
    "open",
  );
  const [activeDummyAction, setActiveDummyAction] = useState<{
    pageKey: string;
    action: DummyActionPayload;
  } | null>(null);
  const [copiedMissingPrompt, setCopiedMissingPrompt] = useState(false);
  const [copiedQueuePrompt, setCopiedQueuePrompt] = useState(false);
  const [queueAddedNotice, setQueueAddedNotice] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [spacePanning, setSpacePanning] = useState(false);
  const [commentsMinimized, setCommentsMinimized] = useState(false);
  const [canvasFullscreen, setCanvasFullscreen] = useState(false);
  const [iframePanning, setIframePanning] = useState(false);
  const [setupEditorOpen, setSetupEditorOpen] = useState(false);
  const [patternEditorOpen, setPatternEditorOpen] = useState(false);
  const [styleRefOpen, setStyleRefOpen] = useState(false);
  const [draftFoundationSlug, setDraftFoundationSlug] = useState<string | null>(
    foundationSlug ?? null,
  );
  const [draftUiStyle, setDraftUiStyle] =
    useState<DesignUiStyleSelection>(uiStyle);
  const [draftBackgroundPattern, setDraftBackgroundPattern] = useState<string>(
    tokensOverride?.backgroundPattern ?? "none",
  );
  const [draftBackgroundPatternTone, setDraftBackgroundPatternTone] =
    useState<DesignBackgroundPatternTone>(
      tokensOverride?.backgroundPatternTone ?? "neutral",
    );
  const [draftPatternCombo, setDraftPatternCombo] = useState<
    DesignPagePatternEntry[]
  >(() => [...(tokensOverride?.backgroundPatternCombo ?? [])]);
  const [draftColorMode, setDraftColorMode] = useState<DesignColorMode>(
    () =>
      resolveDesignTokens(
        foundationSlug
          ? (foundations.find((f) => f.slug === foundationSlug) ?? null)
          : null,
        tokensOverride,
        uiStyle,
      ).mode,
  );
  const [promptAnchor, setPromptAnchor] =
    useState<RevisionPopoverPosition | null>(null);
  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const openingFileDialogRef = useRef(false);
  const openingFileDialogTimerRef = useRef<number | null>(null);
  const transformRef = useRef<ReactZoomPanPinchContentRef | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const anchorRafRef = useRef<number | null>(null);
  const scheduleAnchorCallbackRef = useRef<(() => void) | null>(null);
  const iframePanRef = useRef<IframePanSession | null>(null);
  const panStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const justPannedUntilRef = useRef(0);
  const copiedMissingTimerRef = useRef<number | null>(null);
  const copiedQueueTimerRef = useRef<number | null>(null);
  const styleRefDialogRef = useRef<HTMLDivElement | null>(null);
  const styleRefReturnFocusRef = useRef<HTMLElement | null>(null);

  const savedFoundationSlug = foundationSlug ?? null;
  const savedBackgroundPattern = tokensOverride?.backgroundPattern ?? "none";
  const savedBackgroundPatternTone: DesignBackgroundPatternTone =
    tokensOverride?.backgroundPatternTone ?? "neutral";
  const savedPatternCombo = useMemo(
    () => tokensOverride?.backgroundPatternCombo ?? [],
    [tokensOverride?.backgroundPatternCombo],
  );
  const savedColorMode: DesignColorMode = useMemo(
    () =>
      resolveDesignTokens(
        savedFoundationSlug
          ? (foundations.find((f) => f.slug === savedFoundationSlug) ?? null)
          : null,
        tokensOverride,
        uiStyle,
      ).mode,
    [foundations, savedFoundationSlug, tokensOverride, uiStyle],
  );

  const syncSetupDraftToSaved = useCallback(() => {
    setDraftFoundationSlug(savedFoundationSlug);
    setDraftUiStyle(uiStyle);
    setDraftBackgroundPattern(savedBackgroundPattern);
    setDraftBackgroundPatternTone(savedBackgroundPatternTone);
    setDraftPatternCombo([...savedPatternCombo]);
    setDraftColorMode(savedColorMode);
  }, [
    savedBackgroundPattern,
    savedBackgroundPatternTone,
    savedColorMode,
    savedFoundationSlug,
    savedPatternCombo,
    uiStyle,
  ]);

  useEffect(() => {
    return () => {
      if (copiedMissingTimerRef.current !== null) {
        window.clearTimeout(copiedMissingTimerRef.current);
      }
      if (copiedQueueTimerRef.current !== null) {
        window.clearTimeout(copiedQueueTimerRef.current);
      }
      if (openingFileDialogTimerRef.current !== null) {
        window.clearTimeout(openingFileDialogTimerRef.current);
      }
    };
  }, []);

  const isMultiPlatform = platform === "both";
  const effectivePlatformFilter = isMultiPlatform ? platformFilter : "all";
  const trimmedPageSearch = pageSearchQuery.trim().toLowerCase();

  const platformCounts = useMemo(() => {
    let web = 0;
    let mobile = 0;
    for (const p of pages) {
      if (resolveDesignPagePlatform(p.platform, platform) === "mobile") {
        mobile += 1;
      } else {
        web += 1;
      }
    }
    return { all: pages.length, web, mobile };
  }, [pages, platform]);

  const visiblePages = useMemo(() => {
    return pages.filter((p) => {
      const pagePlat = resolveDesignPagePlatform(p.platform, platform);
      if (effectivePlatformFilter !== "all" && pagePlat !== effectivePlatformFilter) {
        return false;
      }
      if (trimmedPageSearch.length > 0) {
        const haystack = `${p.title} ${p.key} ${p.route}`.toLowerCase();
        if (!haystack.includes(trimmedPageSearch)) return false;
      }
      return true;
    });
  }, [pages, platform, effectivePlatformFilter, trimmedPageSearch]);

  const commentMode = activeTool === "comment";
  const canvasActive = tab === "canvas" && visiblePages.length > 0;

  const notifyTransformAnchor = useCallback(() => {
    scheduleAnchorCallbackRef.current?.();
  }, []);

  const { cancelSmoothWheel, handleIframeWheel } = useSmoothCanvasWheel(
    canvasViewportRef,
    transformRef,
    canvasActive,
    notifyTransformAnchor,
  );

  const applyIframePanPoint = useCallback((clientX: number, clientY: number) => {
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
    scheduleAnchorCallbackRef.current?.();
  }, []);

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
    window.addEventListener("blur", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("blur", onUp);
    };
  }, [iframePanning, applyIframePanPoint, endIframePan]);

  useEffect(() => {
    if (!pulseTargetKey) return;
    const timer = setTimeout(() => setPulseTargetKey(null), 1400);
    return () => clearTimeout(timer);
  }, [pulseTargetKey]);

  useEffect(() => {
    if (!queueAddedNotice) return;
    const timer = setTimeout(() => setQueueAddedNotice(false), 5000);
    return () => clearTimeout(timer);
  }, [queueAddedNotice]);

  const handleSelectTool = useCallback((nextTool: CanvasTool) => {
    setActiveTool(nextTool);
    if (nextTool !== "comment") {
      setSelectionState({ targets: null, limitReached: false });
    }
    if (nextTool !== "select" && nextTool !== "prototype") {
      setActiveDummyAction(null);
    }
  }, []);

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
        setPlatformFilter("all");
        setPageSearchQuery("");
        window.requestAnimationFrame(() => handleZoomToPage(pageKey));
        return;
      }
      handleZoomToPage(pageKey);
    },
    [visiblePages, handleZoomToPage],
  );

  const handleZoomToSelected = useCallback(() => {
    if (!selectedPageKey) return;
    handleZoomToPage(selectedPageKey);
  }, [selectedPageKey, handleZoomToPage]);

  const handleEscape = useCallback(() => {
    if (
      pendingTargets ||
      activeDummyAction ||
      selectedPageKey ||
      activeCommentId
    ) {
      setSelectionState({ targets: null, limitReached: false });
      setActiveDummyAction(null);
      setSelectedPageKey(null);
      setCommentDraft("");
      setActiveCommentId(null);
      return;
    }
    if (canvasFullscreen) {
      setCanvasFullscreen(false);
      if (typeof document !== "undefined" && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [
    pendingTargets,
    activeDummyAction,
    selectedPageKey,
    activeCommentId,
    canvasFullscreen,
  ]);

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
      if (!canvasActive || focusedPageKey || setupEditorOpen || styleRefOpen) {
        return;
      }
      if (patternEditorOpen) {
        if (payload.key === "Escape") {
          setPatternEditorOpen(false);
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
        onEscape: handleEscape,
      });
    },
    [
      canvasActive,
      focusedPageKey,
      setupEditorOpen,
      styleRefOpen,
      patternEditorOpen,
      handleSelectTool,
      handleFitAll,
      handleZoomToSelected,
      toggleCanvasFullscreen,
      handleEscape,
    ],
  );

  const handleIframeKeyup = useCallback((payload: IframeKeyupPayload) => {
    if (payload.code === "Space") {
      setSpacePanning(false);
    }
  }, []);

  useEffect(() => {
    if (!patternEditorOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPatternEditorOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [patternEditorOpen]);

  useCanvasShortcuts({
    enabled:
      canvasActive &&
      !focusedPageKey &&
      !setupEditorOpen &&
      !styleRefOpen &&
      !patternEditorOpen,
    onSelectTool: handleSelectTool,
    onFitAll: handleFitAll,
    onZoomToSelected: handleZoomToSelected,
    onToggleFullscreen: () => void toggleCanvasFullscreen(),
    onSpacePanChange: setSpacePanning,
    onEscape: handleEscape,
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

  useEffect(() => {
    if (!styleRefOpen) return;
    window.requestAnimationFrame(() => {
      const dialogEl = styleRefDialogRef.current;
      if (!dialogEl) return;
      const focusables = getDialogFocusableElements(dialogEl);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        dialogEl.focus();
      }
    });
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(styleRefDialogRef.current, e);
        return;
      }
      if (e.key === "Escape") {
        setStyleRefOpen(false);
        const returnTo = styleRefReturnFocusRef.current;
        styleRefReturnFocusRef.current = null;
        window.requestAnimationFrame(() => returnTo?.focus());
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [styleRefOpen]);

  const { isDisconnected } = useProjectEvents(projectId, {
    initialStage,
    initialLatestEventId,
    onNewEvents: (data) => {
      if (
        data.stageChanged ||
        data.events.some((ev) => ev.type.startsWith("design."))
      ) {
        router.refresh();
      }
    },
  });

  const handleSidebarSelectComment = useCallback(
    (commentId: string) => {
      setActiveCommentId(commentId);
      const target = comments.find((c) => c.id === commentId);
      if (target) {
        setSelectedPageKey(target.pageKey);
        setSelectionState({ targets: null, limitReached: false });
        setCommentDraft("");
        setCommentFilter(target.status);
        revealAndZoomToPage(target.pageKey);
      }
    },
    [comments, revealAndZoomToPage],
  );

  const activeComment = useMemo(
    () =>
      activeCommentId
        ? (comments.find((c) => c.id === activeCommentId) ?? null)
        : null,
    [comments, activeCommentId],
  );

  const handleCloseFocus = useCallback(() => {
    setActionError(null);
    setFocusedPageKey(null);
  }, []);

  const handleSelectElement = useCallback(
    (pageKey: string, element: SelectedElementPayload) => {
      setSelectedPageKey(pageKey);
      setSelectionState((prev) => {
        const result = applyElementSelection(prev.targets, pageKey, element);
        return { targets: result.next, limitReached: result.limitReached };
      });
    },
    [],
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

  const handleTriggerAction = useCallback(
    (pageKey: string, action: DummyActionPayload) => {
      setSelectedPageKey(pageKey);
      const resolved = resolveDummyTargetPage(action, pages, pageKey);
      if (activeTool === "prototype" && resolved.targetPage) {
        setActiveDummyAction(null);
        setSelectedPageKey(resolved.targetPage.key);
        setPulseTargetKey(resolved.targetPage.key);
        revealAndZoomToPage(resolved.targetPage.key);
        return;
      }
      setActiveDummyAction({ pageKey, action });
    },
    [activeTool, pages, revealAndZoomToPage],
  );

  async function handlePageAction(
    pageKey: string,
    action: "approve" | "request-revision",
  ): Promise<boolean> {
    setActionError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/pages/${pageKey}/${action}`,
        { method: "POST" },
      );
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(
            res,
            "Gagal memperbarui status halaman desain.",
          ),
        );
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setActionError("Gagal terhubung ke server.");
      return false;
    }
  }

  async function handleDesignStatusAction(action: "complete" | "reopen") {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/${action}`,
        { method: "POST" },
      );
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(res, "Gagal memperbarui status desain."),
        );
        return;
      }
      router.refresh();
    } catch {
      setActionError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDesign() {
    const confirmed = window.confirm(
      "Hapus seluruh rencana, halaman, versi HTML, komentar desain, dan lampiran referensi project ini secara permanen dari database?",
    );
    if (!confirmed) return;

    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/designkit/projects/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(res, "Gagal menghapus desain project."),
        );
        return;
      }
      setFocusedPageKey(null);
      setSelectionState({ targets: null, limitReached: false });
      setSelectedPageKey(null);
      router.refresh();
    } catch {
      setActionError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  const openCommentCount = pages.reduce((sum, p) => sum + p.openComments, 0);
  const focusedPage = focusedPageKey
    ? (pages.find((p) => p.key === focusedPageKey) ?? null)
    : null;
  const selectedPage = selectedPageKey
    ? (pages.find((p) => p.key === selectedPageKey) ?? null)
    : null;

  const frameBoxes = useMemo(
    () => computeFrameLayout(visiblePages, platform, viewport),
    [visiblePages, platform, viewport],
  );

  const lastFrameBox = frameBoxes[frameBoxes.length - 1];
  const maxFrameHeight = frameBoxes.reduce(
    (max, box) => Math.max(max, box.height),
    0,
  );
  const stripWidth = lastFrameBox
    ? lastFrameBox.x + lastFrameBox.width + 80
    : 800;
  const stripHeight = Math.max(540, maxFrameHeight + 130);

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
    !activeDummyAction;
  const activePromptPageKey = pendingTargets?.pageKey ?? selectedPage?.key ?? null;
  const activePromptPage = activePromptPageKey
    ? (pages.find((p) => p.key === activePromptPageKey) ?? null)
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
  const showDummyCard =
    Boolean(activeDummyAction) && activeTool !== "comment";
  const hasBottomOverlay =
    showDummyCard ||
    (showPromptBar && (!promptAnchor || promptAnchor.placement === "bottom"));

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
    pages.length,
    schedulePromptAnchorUpdate,
  ]);

  const canComplete = canCompleteDesignWorkspace({
    status,
    pages,
    openCommentCount,
  });

  const canEditSetup =
    (status === "planning" || status === "plan_ready") &&
    pages.every((p) => p.status === "planned");

  const catalogFontsHref = useMemo(
    () =>
      foundations.length > 0
        ? buildCatalogGoogleFontsHref(foundations)
        : null,
    [foundations],
  );

  const draftFoundation = useMemo(
    () =>
      draftFoundationSlug
        ? (foundations.find((f) => f.slug === draftFoundationSlug) ?? null)
        : null,
    [foundations, draftFoundationSlug],
  );

  const draftPattern = useMemo(
    () => resolveDesignUiStylePattern(draftUiStyle, draftBackgroundPattern),
    [draftUiStyle, draftBackgroundPattern],
  );

  const draftPreviewTokens = useMemo(
    () =>
      resolveDesignTokens(
        draftFoundation,
        { ...(tokensOverride ?? {}), colorMode: draftColorMode },
        draftUiStyle,
      ),
    [draftFoundation, tokensOverride, draftColorMode, draftUiStyle],
  );

  const activeProjectFoundation = useMemo(
    () =>
      foundationSlug
        ? (foundations.find((f) => f.slug === foundationSlug) ?? null)
        : null,
    [foundations, foundationSlug],
  );

  const activeProjectPattern = useMemo(
    () =>
      resolveDesignUiStylePattern(
        uiStyle,
        tokensOverride?.backgroundPattern,
      ),
    [uiStyle, tokensOverride?.backgroundPattern],
  );

  const activeProjectTokens = useMemo(
    () => resolveDesignTokens(activeProjectFoundation, tokensOverride, uiStyle),
    [activeProjectFoundation, tokensOverride, uiStyle],
  );

  const overriddenPageCount = useMemo(
    () =>
      pages.filter((p) =>
        Boolean(tokensOverride?.pageBackgroundPatterns?.[p.key]),
      ).length,
    [pages, tokensOverride?.pageBackgroundPatterns],
  );

  const isCustomStyle = isCustomDesignUiStyle(uiStyle);
  const isDraftCustomStyle = isCustomDesignUiStyle(draftUiStyle);

  const liveProjectPatternPreview = useMemo(() => {
    if (!patternEditorOpen && !setupEditorOpen) return null;
    const targetUiStyle = setupEditorOpen ? draftUiStyle : uiStyle;
    if (targetUiStyle !== uiStyle || isCustomDesignUiStyle(targetUiStyle)) {
      return null;
    }
    const pat = resolveDesignUiStylePattern(targetUiStyle, draftBackgroundPattern);
    return {
      patternId: pat.id,
      tone: draftBackgroundPatternTone,
      css: renderBackgroundPatternCss({
        uiStyle: targetUiStyle,
        patternId: pat.id,
        tone: draftBackgroundPatternTone,
      }),
    };
  }, [
    patternEditorOpen,
    setupEditorOpen,
    draftUiStyle,
    uiStyle,
    draftBackgroundPattern,
    draftBackgroundPatternTone,
  ]);

  function handleSelectDraftStyle(nextStyle: DesignUiStyleSelection) {
    setDraftUiStyle(nextStyle);
    if (isCustomDesignUiStyle(nextStyle)) {
      setDraftBackgroundPattern("none");
      setDraftPatternCombo([]);
      return;
    }
    const compatible = resolveDesignUiStylePattern(
      nextStyle,
      draftBackgroundPattern,
    );
    if (compatible.id !== draftBackgroundPattern) {
      setDraftBackgroundPattern(compatible.id);
    }
  }

  async function patchDesignSetup(
    payload: Record<string, unknown>,
    fallbackError: string,
  ): Promise<boolean> {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/designkit/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setActionError(await readApiErrorMessage(res, fallbackError));
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setActionError("Gagal terhubung ke server.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSetupUpdate() {
    const nextOverride: DesignTokensOverride = {
      ...(tokensOverride ?? {}),
      colorMode: draftColorMode,
      backgroundPattern: draftPattern.id,
      backgroundPatternTone: draftBackgroundPatternTone,
      backgroundPatternCombo: draftPatternCombo,
    };
    const ok = await patchDesignSetup(
      {
        foundation_slug: draftFoundationSlug,
        ui_style: draftUiStyle,
        tokens_override: nextOverride,
      },
      "Gagal memperbarui Palet Warna, Gaya UI/UX, dan Pola Latar.",
    );
    if (ok) {
      setSetupEditorOpen(false);
    }
  }

  async function handleSavePatternOnlyUpdate() {
    const baseOverride: DesignTokensOverride = tokensOverride
      ? { ...tokensOverride }
      : {};
    delete baseOverride.pageBackgroundPatterns;
    const nextOverride: DesignTokensOverride = {
      ...baseOverride,
      backgroundPattern: draftPattern.id,
      backgroundPatternTone: draftBackgroundPatternTone,
      backgroundPatternCombo: draftPatternCombo,
    };
    const ok = await patchDesignSetup(
      { tokens_override: nextOverride },
      "Gagal memperbarui Pola Latar proyek.",
    );
    if (ok) {
      setPatternEditorOpen(false);
    }
  }

  async function handleSavePagePatternOverride(
    pageKey: string,
    nextEntry: DesignPagePatternEntry | null,
  ): Promise<boolean> {
    return patchDesignSetup(
      {
        page_background_pattern_patch: {
          page_key: pageKey,
          entry: nextEntry,
        },
      },
      "Gagal memperbarui Pola Latar halaman.",
    );
  }

  const turnState = getDesignWorkspaceTurnState({
    projectId,
    status,
    pages,
    openCommentCount,
  });

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 sm:gap-5 px-2.5 py-2.5 sm:px-4 sm:py-5">
      <WaitingAgentBanner
        projectId={projectId}
        status={turnState.bannerStatus}
        statusLabel={turnState.statusLabel}
        title={turnState.title}
        description={`Platform: ${platform === "both" ? "WEB + MOBILE" : platform.toUpperCase()} · Palet: ${foundationName}${uiStyleName ? ` · Gaya: ${uiStyleName}` : ""}${isCustomStyle ? "" : ` · Latar: ${activeProjectPattern.label}`}`}
        showPrompt={turnState.showPrompt}
        promptText={turnState.promptText}
        isDisconnected={isDisconnected}
      />

      <div className="flex flex-col gap-2.5 sm:gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                ["canvas", "Canvas"],
                ["plan", `Rencana (${pages.length})`],
                ["designmd", "DESIGN.md"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 h-7 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${tab === id
                  ? "bg-accent/15 text-accent border border-accent/40"
                  : "text-muted hover:text-foreground"
                  }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex w-full sm:w-auto flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 pb-0.5 sm:pb-0">
            {tab === "canvas" && (
              <DeviceToggle
                platform={
                  effectivePlatformFilter === "mobile"
                    ? "mobile"
                    : effectivePlatformFilter === "web"
                      ? "web"
                      : platform
                }
                value={viewport}
                onChange={setViewport}
              />
            )}

            <Button
              variant={styleRefOpen ? "primary" : "secondary"}
              size="compact"
              className="shrink-0"
              onClick={() => {
                styleRefReturnFocusRef.current =
                  document.activeElement as HTMLElement | null;
                setStyleRefOpen(true);
              }}
            >
              <BookOpen className="h-3 w-3" aria-hidden="true" />
              Acuan gaya
            </Button>

            {canEditSetup ? (
              <Button
                variant={setupEditorOpen ? "primary" : "secondary"}
                size="compact"
                className="shrink-0"
                disabled={busy}
                onClick={() => {
                  syncSetupDraftToSaved();
                  setPatternEditorOpen(false);
                  setSetupEditorOpen((prev) => !prev);
                }}
              >
                <Palette className="h-3 w-3" aria-hidden="true" />
                Palet &amp; Gaya
              </Button>
            ) : !isCustomStyle ? (
              <Button
                variant={patternEditorOpen ? "primary" : "secondary"}
                size="compact"
                className="shrink-0"
                disabled={busy}
                onClick={() => {
                  syncSetupDraftToSaved();
                  setSetupEditorOpen(false);
                  setPatternEditorOpen((prev) => !prev);
                }}
              >
                <Palette className="h-3 w-3" aria-hidden="true" />
                Pola Latar
              </Button>
            ) : null}

            <a
              href={`/api/designkit/projects/${projectId}/export.zip`}
              download
              className={buttonVariants({
                variant: "secondary",
                size: "compact",
                className: "shrink-0",
              })}
            >
              <FileArchive className="h-3 w-3" aria-hidden="true" />
              Export ZIP
            </a>

            {status === "done" && (
              <Button
                variant="secondary"
                size="compact"
                className="shrink-0"
                disabled={busy}
                onClick={() => handleDesignStatusAction("reopen")}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Lanjutkan revisi
              </Button>
            )}

            {status === "building" && (
              <Button
                variant="primary"
                size="compact"
                className="shrink-0"
                disabled={!canComplete || busy}
                onClick={() => handleDesignStatusAction("complete")}
                title={
                  canComplete
                    ? "Selesaikan desain"
                    : "Semua halaman harus berstatus drafted/approved (bukan planned atau revising) dan 0 komentar terbuka"
                }
              >
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Selesaikan desain
              </Button>
            )}

            <Button
              variant="danger"
              size="compact"
              className="shrink-0"
              disabled={busy}
              onClick={() => void handleDeleteDesign()}
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Hapus Desain
            </Button>
          </div>
        </div>

        {actionError && (
          <p role="alert" className="text-xs text-danger">
            {actionError}
          </p>
        )}

        {patternEditorOpen && !canEditSetup && (
          <Card className="p-4 space-y-4 border-accent/40 bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Ubah Pola Latar Proyek &amp; Kombinasi
                </h2>
                <p className="text-xs text-muted">
                  Platform, palet warna, gaya, dan mode terang/gelap terkunci setelah halaman pertama dibuat, namun pola latar tetap dapat disesuaikan.
                  {overriddenPageCount > 0
                    ? ` (${overriddenPageCount} halaman memakai pola khusus per-halaman dan tidak ikut pola proyek.)`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    syncSetupDraftToSaved();
                    setPatternEditorOpen(false);
                  }}
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleSavePatternOnlyUpdate()}
                >
                  {busy ? "Menyimpan..." : "Simpan Pola"}
                </Button>
              </div>
            </div>
            {!isCustomDesignUiStyle(uiStyle) && (
              <BackgroundPatternPicker
                uiStyle={uiStyle}
                value={draftPattern.id}
                onChange={setDraftBackgroundPattern}
                tone={draftBackgroundPatternTone}
                onChangeTone={setDraftBackgroundPatternTone}
                combo={draftPatternCombo}
                onChangeCombo={setDraftPatternCombo}
                colorMode={savedColorMode}
              />
            )}
          </Card>
        )}

        {setupEditorOpen && canEditSetup && (
          <Card className="p-4 space-y-4 border-accent/40 bg-surface">
            {catalogFontsHref && (
              <link rel="stylesheet" href={catalogFontsHref} />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Ubah Palet Warna, Gaya UI/UX &amp; Pola Latar (Sebelum Halaman Pertama Dibuat)
                </h2>
                <p className="text-xs text-muted">
                  Perubahan otomatis memperbarui token desain &amp; DESIGN.md sebelum AI agent merancang halaman.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    syncSetupDraftToSaved();
                    setSetupEditorOpen(false);
                  }}
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleSaveSetupUpdate()}
                >
                  {busy ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-foreground">
                  Palet Warna Opsional ({foundations.length} Pilihan)
                </h3>
                <button
                  type="button"
                  aria-pressed={draftFoundationSlug === null}
                  onClick={() => {
                    setDraftFoundationSlug(null);
                    setDraftColorMode(
                      isDraftCustomStyle
                        ? (tokensOverride?.customPalette?.mode ?? "light")
                        : resolveDesignUiStyleBySlug(draftUiStyle).nativeTokens.mode,
                    );
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-left text-xs transition-colors cursor-pointer min-h-[44px] ${
                    draftFoundationSlug === null
                      ? "border-accent bg-accent/15 text-foreground font-semibold"
                      : "border-border bg-background text-muted hover:text-foreground hover:border-accent/40"
                  }`}
                >
                  <span>
                    {isDraftCustomStyle
                      ? "Gunakan Palet Bebas / Referensi (Tanpa Palet Preset)"
                      : "Gunakan Warna Asli Gaya (Tanpa Palet Kustom)"}
                  </span>
                  <span className="text-[11px] opacity-75">Bawaan</span>
                </button>
                <div className="max-h-[280px] overflow-y-auto rounded-[12px] border border-border bg-background p-2 space-y-1">
                  {foundations.map((f) => (
                    <FoundationCard
                      key={f.slug}
                      foundation={f}
                      selected={draftFoundationSlug === f.slug}
                      onSelect={() => {
                        setDraftFoundationSlug(f.slug);
                        setDraftColorMode(f.tokens.mode);
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-foreground">
                    Gaya UI/UX ({DESIGN_UI_STYLES.length} Pilihan)
                  </h3>
                  <div
                    role="group"
                    aria-label="Mode tampilan terang atau gelap"
                    className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-background p-0.5"
                  >
                    {(
                      [
                        { value: "light", label: "Terang", Icon: Sun },
                        { value: "dark", label: "Gelap", Icon: Moon },
                      ] as const
                    ).map(({ value, label, Icon }) => {
                      const active = draftColorMode === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraftColorMode(value)}
                          className={`inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? "bg-accent text-accent-foreground shadow-xs"
                              : "text-muted hover:text-foreground"
                          }`}
                        >
                          <Icon className="h-3 w-3" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <UiStylePicker
                  value={draftUiStyle}
                  onChange={handleSelectDraftStyle}
                  foundation={draftFoundation}
                  tokens={draftPreviewTokens}
                  platform={platform}
                  effectLevel={tokensOverride?.effectLevel}
                  radiusPreset={tokensOverride?.radiusPreset}
                  backgroundPattern={draftPattern.id}
                  onChangeBackgroundPattern={setDraftBackgroundPattern}
                  backgroundPatternTone={draftBackgroundPatternTone}
                  onChangeBackgroundPatternTone={setDraftBackgroundPatternTone}
                  hasPrimaryOverride={Boolean(tokensOverride?.primary)}
                />
                {!isCustomDesignUiStyle(draftUiStyle) && (
                  <BackgroundPatternPicker
                    uiStyle={draftUiStyle}
                    value={draftPattern.id}
                    onChange={setDraftBackgroundPattern}
                    tone={draftBackgroundPatternTone}
                    onChangeTone={setDraftBackgroundPatternTone}
                    combo={draftPatternCombo}
                    onChangeCombo={setDraftPatternCombo}
                    colorMode={draftColorMode}
                  />
                )}
              </div>
            </div>
          </Card>
        )}

        {tab === "plan" && (
          <div className="pt-1">
            <PlanEditor
              projectId={projectId}
              projectPlatform={platform}
              pages={pages}
              canApprove={status === "plan_ready"}
              canEdit={
                (status === "planning" || status === "plan_ready") &&
                pages.every((p) => p.status === "planned")
              }
              onApproved={() => setTab("canvas")}
            />
          </div>
        )}

        {tab === "designmd" && (
          <div className="pt-1">
            <DesignMdView projectId={projectId} markdown={designMd} />
          </div>
        )}

        {tab === "canvas" && (isMultiPlatform || pages.length > 6) && (
          <div className="flex flex-col gap-2 rounded-[10px] border border-border bg-surface px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isMultiPlatform && (
                <div
                  role="group"
                  aria-label="Filter platform kanvas"
                  className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-background p-0.5"
                >
                  {(
                    [
                      ["all", `Semua (${platformCounts.all})`],
                      ["web", `Web (${platformCounts.web})`],
                      ["mobile", `Mobile (${platformCounts.mobile})`],
                    ] as const
                  ).map(([filterKey, label]) => {
                    const active = effectivePlatformFilter === filterKey;
                    return (
                      <button
                        key={filterKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPlatformFilter(filterKey)}
                        className={cn(
                          "min-h-[44px] sm:min-h-[28px] rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                          active
                            ? "bg-accent/15 text-foreground font-semibold border border-accent/40"
                            : "text-muted hover:text-foreground border border-transparent",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="relative flex-1 min-w-[200px] sm:max-w-xs ml-auto">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  value={pageSearchQuery}
                  onChange={(e) => setPageSearchQuery(e.target.value)}
                  placeholder="Cari atau lompat ke halaman..."
                  aria-label="Cari halaman di kanvas"
                  className="h-9 sm:h-8 pl-8 pr-8 text-xs"
                />
                {pageSearchQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPageSearchQuery("")}
                    aria-label="Bersihkan pencarian halaman"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {visiblePages.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {visiblePages.map((p) => {
                  const isSel = selectedPageKey === p.key;
                  const pPlat = resolveDesignPagePlatform(p.platform, platform);
                  return (
                    <button
                      key={`jump-${p.key}`}
                      type="button"
                      onClick={() => {
                        setSelectedPageKey(p.key);
                        setPulseTargetKey(p.key);
                        handleZoomToPage(p.key);
                      }}
                      className={cn(
                        "inline-flex shrink-0 min-h-[36px] sm:min-h-[26px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                        isSel
                          ? "border-accent bg-accent/15 text-foreground font-semibold"
                          : "border-border bg-background text-muted hover:text-foreground hover:border-accent/40",
                      )}
                    >
                      {isMultiPlatform && (
                        <span className="font-mono text-[10px] uppercase text-accent">
                          {pPlat === "mobile" ? "M" : "W"}
                        </span>
                      )}
                      <span className="truncate max-w-[150px]">{p.title}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === "canvas" && (
          <div
            ref={canvasStageRef}
            className={cn(
              canvasFullscreen
                ? "fixed inset-0 z-50 flex h-dvh w-dvw flex-col gap-3 bg-background p-2 sm:p-3 lg:flex-row"
                : "flex flex-col gap-3 sm:gap-4 lg:flex-row",
            )}
          >
            <div
              ref={canvasViewportRef}
              className={cn(
                "vk-canvas-dot-grid relative flex-1 overflow-hidden rounded-[10px] sm:rounded-[12px] border border-border",
                canvasFullscreen
                  ? "min-h-0 h-full"
                  : "min-h-[460px] h-[66dvh] sm:h-auto sm:min-h-[600px]",
              )}
            >
              {pages.length === 0 ? (
                <div className="flex h-[600px] items-center justify-center p-6 text-center text-sm text-muted">
                  Belum ada halaman. Menunggu agent menyusun rencana desain.
                </div>
              ) : visiblePages.length === 0 ? (
                <div className="flex h-[460px] sm:h-[600px] flex-col items-center justify-center gap-2.5 p-6 text-center">
                  <p className="text-sm text-muted">
                    Tidak ada halaman yang cocok dengan filter atau pencarian saat ini.
                  </p>
                  <Button
                    variant="secondary"
                    size="compact"
                    onClick={() => {
                      setPlatformFilter("all");
                      setPageSearchQuery("");
                    }}
                  >
                    Reset filter
                  </Button>
                </div>
              ) : (
                <TransformWrapper
                  ref={transformRef}
                  initialScale={1}
                  minScale={CANVAS_MIN_SCALE}
                  maxScale={CANVAS_MAX_SCALE}
                  limitToBounds={false}
                  wheel={{ disabled: true }}
                  trackPadPanning={{ disabled: true }}
                  doubleClick={{ disabled: true }}
                  panning={{
                    disabled: false,
                    velocityDisabled: false,
                    excluded: ["button", "a", "textarea", "input"],
                  }}
                  onPanningStart={(ref) => {
                    cancelSmoothWheel();
                    panStartPosRef.current = {
                      x: ref.state.positionX,
                      y: ref.state.positionY,
                    };
                  }}
                  onPanning={() => schedulePromptAnchorUpdate()}
                  onZoom={() => schedulePromptAnchorUpdate()}
                  onTransform={() => schedulePromptAnchorUpdate()}
                  onPanningStop={(ref) => {
                    const start = panStartPosRef.current;
                    panStartPosRef.current = null;
                    const dist = start
                      ? Math.hypot(
                        ref.state.positionX - start.x,
                        ref.state.positionY - start.y,
                      )
                      : 0;
                    if (dist > 3) {
                      justPannedUntilRef.current = performance.now() + 120;
                    }
                    schedulePromptAnchorUpdate();
                  }}
                >
                  {({ zoomIn, zoomOut, resetTransform }) => (
                    <>
                      <CanvasToolbar
                        activeTool={activeTool}
                        onSelectTool={handleSelectTool}
                        onFitAll={handleFitAll}
                      />

                      <div
                        data-canvas-overlay="true"
                        className="absolute right-2 top-11 sm:right-3 sm:top-3 z-20 flex items-center gap-1.5"
                      >
                        {commentsMinimized && (
                          <button
                            type="button"
                            onClick={() => setCommentsMinimized(false)}
                            aria-label={`Tampilkan panel komentar (${openCommentCount} terbuka)`}
                            title="Tampilkan panel komentar"
                            className="inline-flex min-h-[44px] sm:min-h-7 items-center gap-1 rounded-[7px] border border-border bg-surface/95 px-2.5 sm:px-2 py-0.5 text-[11px] font-medium leading-none text-foreground shadow-md hover:bg-surface-elevated transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                          >
                            <MessageSquare
                              className="h-3 w-3 text-accent"
                              aria-hidden="true"
                            />
                            <span>Komentar ({openCommentCount})</span>
                          </button>
                        )}

                        <div className="flex items-center gap-0.5 rounded-[8px] border border-border bg-surface/95 p-0.5 shadow-md">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-[26px] sm:w-[26px] rounded-[6px]"
                            onClick={() => {
                              cancelSmoothWheel();
                              zoomOut(0.25, 200, "easeOut");
                            }}
                            aria-label="Perkecil canvas"
                            title="Perkecil canvas (Shift + Scroll bawah)"
                          >
                            <ZoomOut className="h-3 w-3" aria-hidden="true" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-[26px] sm:w-[26px] rounded-[6px]"
                            onClick={() => {
                              cancelSmoothWheel();
                              zoomIn(0.25, 200, "easeOut");
                            }}
                            aria-label="Perbesar canvas"
                            title="Perbesar canvas (Shift + Scroll atas)"
                          >
                            <ZoomIn className="h-3 w-3" aria-hidden="true" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-[26px] sm:w-[26px] rounded-[6px]"
                            onClick={() => {
                              cancelSmoothWheel();
                              resetTransform(220, "easeOut");
                            }}
                            aria-label="Reset zoom"
                            title="Reset zoom ke 100%"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          </Button>
                          <span
                            aria-hidden="true"
                            className="mx-0.5 inline-block h-3.5 w-px bg-border"
                          />
                          <Button
                            size="icon-xs"
                            variant={canvasFullscreen ? "primary" : "ghost"}
                            aria-pressed={canvasFullscreen}
                            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-[26px] sm:w-[26px] rounded-[6px]"
                            onClick={() => void toggleCanvasFullscreen()}
                            aria-label={
                              canvasFullscreen
                                ? "Keluar layar penuh kanvas"
                                : "Layar penuh kanvas"
                            }
                            title={
                              canvasFullscreen
                                ? "Keluar layar penuh kanvas (F / Esc)"
                                : "Layar penuh kanvas (F)"
                            }
                          >
                            {canvasFullscreen ? (
                              <Shrink className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Expand className="h-3 w-3" aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </div>

                      {!hasBottomOverlay && openCommentCount > 0 && (
                        <div
                          role="status"
                          data-canvas-overlay="true"
                          className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex w-[min(38rem,calc(100%-1.5rem))] -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-[12px] border border-accent/45 bg-surface/95 px-3 py-2 text-xs shadow-lg"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-foreground">
                              {queueAddedNotice
                                ? `Tersimpan ke antrean revisi (${openCommentCount} komentar terbuka)`
                                : `Antrean revisi aktif: ${openCommentCount} komentar terbuka`}
                            </p>
                            <p className="text-[11px] text-muted">
                              Salin prompt lalu tempel ke chat AI agent Anda agar antrean dikerjakan via MCP.
                            </p>
                          </div>
                          <Button
                            size="xs"
                            variant="primary"
                            className="min-h-[44px] sm:min-h-8 shrink-0"
                            onClick={() => {
                              const plannedCount = pages.filter(
                                (p) => p.status === "planned",
                              ).length;
                              const queuePrompt = buildStitchQueuePrompt({
                                projectId,
                                openCommentCount,
                                plannedCount,
                              });
                                void navigator.clipboard
                                  ?.writeText(queuePrompt)
                                  .then(() => {
                                    setCopiedQueuePrompt(true);
                                    if (copiedQueueTimerRef.current !== null) {
                                      window.clearTimeout(copiedQueueTimerRef.current);
                                    }
                                    copiedQueueTimerRef.current = window.setTimeout(
                                      () => setCopiedQueuePrompt(false),
                                      1800,
                                    );
                                  })
                                  .catch(() => { });
                            }}
                          >
                            {copiedQueuePrompt ? (
                              <>
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Prompt tersalin
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Salin prompt antrean
                              </>
                            )}
                          </Button>
                        </div>
                      )}

                      {!hasBottomOverlay && openCommentCount === 0 && (
                        <p className="pointer-events-none absolute bottom-3 left-3 z-20 hidden rounded-[8px] border border-border bg-surface/95 px-2.5 py-1 text-[11px] text-muted shadow-sm sm:block">
                          {spacePanning
                            ? "Tarik kanvas bebas · Scroll: geser atas/bawah · Shift+Scroll: zoom"
                            : activeTool === "prototype"
                              ? "Mode Prototipe: klik tombol UI untuk melompat atau seret untuk geser kanvas · Shift+Scroll: zoom"
                              : activeTool === "comment"
                                ? "Mode Area & Komen: klik pilih area · Ctrl/⌘+Klik (desktop) atau tekan lama (mobile) untuk pilih banyak area"
                                : "Klik layar untuk memilih atau seret untuk geser kanvas · V/C/P: ganti alat · Shift+1: Fit · Shift+Scroll: zoom"}
                        </p>
                      )}

                      {showPromptBar && (
                        <CanvasPromptBar
                          projectId={projectId}
                          projectStatus={status}
                          selectedPage={selectedPage}
                          pendingTargets={pendingTargets}
                          selectionLimitNotice={selectionLimitNotice}
                          draft={commentDraft}
                          anchorPosition={promptAnchor}
                          popoverRef={popoverRef}
                          onDraftChange={setCommentDraft}
                          onSelectActiveTargetIndex={handleSelectActiveTargetIndex}
                          onRemoveTargetVkId={handleRemoveTargetVkId}
                          onUpdateTargetElement={handleUpdateTargetElement}
                          onClearSelection={handleEscape}
                          onOpeningFileDialog={markOpeningFileDialog}
                          onSubmitted={() => {
                            setQueueAddedNotice(true);
                            router.refresh();
                          }}
                        />
                      )}

                      {showDummyCard &&
                        activeDummyAction &&
                        (() => {
                          const resolved = resolveDummyTargetPage(
                            activeDummyAction.action,
                            pages,
                            activeDummyAction.pageKey,
                          );
                          const dummyEntries = buildDummyActionPreviewEntries(
                            activeDummyAction.action,
                          );
                          const sourcePage = pages.find(
                            (p) => p.key === activeDummyAction.pageKey,
                          );
                          return (
                            <div
                              role="region"
                              data-canvas-overlay="true"
                              aria-label="Simulasi interaksi tombol UI"
                              className="absolute bottom-3 left-1/2 z-20 w-[min(34rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-[14px] border border-accent/50 bg-surface/95 p-3.5 text-xs shadow-xl space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 space-y-0.5">
                                  <p className="flex items-center gap-1.5 font-semibold text-foreground">
                                    <MousePointerClick
                                      className="h-3.5 w-3.5 text-accent shrink-0"
                                      aria-hidden="true"
                                    />
                                    Simulasi Tombol UI (Data Dummy)
                                  </p>
                                  <p className="text-[11px] text-muted truncate">
                                    Dari halaman:{" "}
                                    {sourcePage?.title ?? activeDummyAction.pageKey}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveDummyAction(null)}
                                  aria-label="Tutup simulasi aksi"
                                  className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-7 sm:min-w-7 shrink-0 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>

                              <div className="rounded-[8px] border border-border bg-background p-2.5 space-y-1">
                                <p className="font-medium text-foreground">
                                  Tombol: &ldquo;{activeDummyAction.action.label}
                                  &rdquo;
                                </p>
                                <p className="text-[11px] text-accent">
                                  {resolved.routeSummary}
                                </p>
                                {!resolved.targetPage &&
                                  !activeDummyAction.action.target?.startsWith("#") &&
                                  activeTool === "prototype" && (
                                    <p className="text-[11px] text-warning">
                                      Tombol ini belum mengarah ke layar atau modal tujuan yang terdaftar.
                                    </p>
                                  )}
                              </div>

                              <div className="rounded-[8px] border border-border bg-background p-2.5 space-y-1">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                                  Data Dummy yang Disimulasikan
                                </p>
                                <dl className="space-y-0.5 text-[11px]">
                                  {dummyEntries.map((entry, idx) => (
                                    <div
                                      key={`${entry.label}-${idx}`}
                                      className="flex items-center justify-between gap-2"
                                    >
                                      <dt className="text-muted truncate">
                                        {entry.label}:
                                      </dt>
                                      <dd className="font-mono text-foreground truncate">
                                        {entry.value}
                                      </dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>

                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <Button
                                  size="xs"
                                  variant="secondary"
                                  className="min-h-[44px] sm:min-h-7"
                                  onClick={() => {
                                    const act = activeDummyAction.action;
                                    const pKey = activeDummyAction.pageKey;
                                    setActiveTool("comment");
                                    setSelectedPageKey(pKey);
                                    setSelectionState({
                                      targets: {
                                        pageKey: pKey,
                                        elements: [
                                          {
                                            type: "vk-select",
                                            vk_id: act.vk_id,
                                            tag: act.tag,
                                            area_label: describeSemanticAreaLabel(
                                              act.tag,
                                            ),
                                            text: act.label,
                                            rect: act.rect,
                                          },
                                        ],
                                        activeIndex: 0,
                                      },
                                      limitReached: false,
                                    });
                                    setActiveDummyAction(null);
                                  }}
                                >
                                  <MessageSquare
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Komentari Tombol Ini
                                </Button>

                                {!resolved.targetPage && (
                                  <Button
                                    size="xs"
                                    variant="secondary"
                                    className="min-h-[44px] sm:min-h-7"
                                    onClick={() => {
                                      const promptText = buildStitchAgentPrompt({
                                        projectId,
                                        pageKey: activeDummyAction.pageKey,
                                        pageTitle:
                                          sourcePage?.title ??
                                          activeDummyAction.pageKey,
                                        instruction: `Buat halaman tujuan untuk tombol "${activeDummyAction.action.label}"`,
                                        targetRouteToCreate:
                                          activeDummyAction.action.target ??
                                          `tujuan dari "${activeDummyAction.action.label}"`,
                                      });
                                      void navigator.clipboard
                                        ?.writeText(promptText)
                                        .then(() => {
                                          setCopiedMissingPrompt(true);
                                          if (copiedMissingTimerRef.current !== null) {
                                            window.clearTimeout(copiedMissingTimerRef.current);
                                          }
                                          copiedMissingTimerRef.current = window.setTimeout(
                                            () => setCopiedMissingPrompt(false),
                                            1800,
                                          );
                                        })
                                        .catch(() => { });
                                    }}
                                  >
                                    {copiedMissingPrompt ? (
                                      <>
                                        <Check
                                          className="h-3 w-3 text-success"
                                          aria-hidden="true"
                                        />
                                        Prompt disalin
                                      </>
                                    ) : (
                                      <>
                                        <Copy
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Salin prompt buat halaman ini
                                      </>
                                    )}
                                  </Button>
                                )}

                                {resolved.targetPage && (
                                  <Button
                                    size="xs"
                                    variant="primary"
                                    className="min-h-[44px] sm:min-h-7"
                                    onClick={() => {
                                      const targetKey = resolved.targetPage!.key;
                                      setSelectedPageKey(targetKey);
                                      setPulseTargetKey(targetKey);
                                      revealAndZoomToPage(targetKey);
                                      setActiveDummyAction(null);
                                    }}
                                  >
                                    <ExternalLink
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Lompat ke Layar Tujuan
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                      <TransformComponent
                        wrapperClass={
                          spacePanning || iframePanning
                            ? "cursor-grabbing"
                            : activeTool === "comment"
                              ? "cursor-crosshair"
                              : "cursor-grab active:cursor-grabbing"
                        }
                        wrapperStyle={{
                          width: "100%",
                          height: "100%",
                        }}
                      >
                        <div
                          className="relative flex flex-nowrap items-start"
                          style={{
                            minWidth: `${stripWidth}px`,
                            minHeight: `${stripHeight}px`,
                            padding: "64px 40px 80px 40px",
                            gap: "56px",
                          }}
                          onClick={() => {
                            if (performance.now() < justPannedUntilRef.current) {
                              return;
                            }
                            handleEscape();
                          }}
                        >
                          {visiblePages.map((page) => {
                            const pagePlatform = resolveDesignPagePlatform(
                              page.platform,
                              platform,
                            );
                            const pageViewport = resolveFrameViewportForPage(
                              pagePlatform,
                              viewport,
                            );
                            return (
                            <PageFrame
                              key={page.key}
                              projectId={projectId}
                              page={page}
                              renderedSrcDoc={renderedFrames[page.key] ?? null}
                              platform={pagePlatform}
                              viewport={pageViewport}
                              commentMode={commentMode}
                              prototypeMode={activeTool === "prototype"}
                              spacePanning={spacePanning}
                              iframePanning={iframePanning}
                              isSelected={selectedPageKey === page.key}
                              isPulseTarget={pulseTargetKey === page.key}
                              selectedVkIds={
                                pendingTargets?.pageKey === page.key
                                  ? pendingTargets.elements.map((el) => el.vk_id)
                                  : activeComment?.pageKey === page.key &&
                                      isElementCommentVkId(activeComment.vkId)
                                    ? [activeComment.vkId]
                                    : []
                              }
                              previewPattern={
                                liveProjectPatternPreview &&
                                !tokensOverride?.pageBackgroundPatterns?.[page.key]
                                  ? liveProjectPatternPreview
                                  : null
                              }
                              comments={comments.filter(
                                (c) => c.pageKey === page.key,
                              )}
                              onSelectPage={(k) => {
                                if (selectedPageKey && selectedPageKey !== k) {
                                  setCommentDraft("");
                                  setActiveCommentId(null);
                                }
                                setSelectedPageKey(k);
                                if (pendingTargets && pendingTargets.pageKey !== k) {
                                  setSelectionState({
                                    targets: null,
                                    limitReached: false,
                                  });
                                }
                              }}
                              onZoomToPage={handleZoomToPage}
                              onSelectComment={(cid) => {
                                setCommentsMinimized(false);
                                setCommentFilter("open");
                                setActiveCommentId(cid);
                              }}
                              onSelectElement={handleSelectElement}
                              onTriggerAction={handleTriggerAction}
                              onIframeWheel={handleIframeWheel}
                              onIframePan={handleIframePan}
                              onIframeKeydown={handleIframeKeydown}
                              onIframeKeyup={handleIframeKeyup}
                              onApprove={(k) => handlePageAction(k, "approve")}
                              onRequestRevision={(k) =>
                                handlePageAction(k, "request-revision")
                              }
                              onFocus={(k) => {
                                setActionError(null);
                                setFocusedPageKey(k);
                              }}
                            />
                            );
                          })}
                        </div>
                      </TransformComponent>
                    </>
                  )}
                </TransformWrapper>
              )}
            </div>

            {!commentsMinimized && (
              <CommentSidebar
                projectId={projectId}
                comments={comments}
                pendingTargets={pendingTargets}
                selectionLimitNotice={selectionLimitNotice}
                hideComposer={showPromptBar}
                draft={commentDraft}
                onDraftChange={setCommentDraft}
                activeCommentId={activeCommentId}
                filter={commentFilter}
                onFilterChange={setCommentFilter}
                onSelectComment={handleSidebarSelectComment}
                onSelectActiveTargetIndex={handleSelectActiveTargetIndex}
                onRemoveTargetVkId={handleRemoveTargetVkId}
                onUpdateTargetElement={handleUpdateTargetElement}
                onClearTarget={() =>
                  setSelectionState({ targets: null, limitReached: false })
                }
                onMinimize={() => setCommentsMinimized(true)}
                onOpeningFileDialog={markOpeningFileDialog}
                isFullscreen={canvasFullscreen}
                onChanged={() => router.refresh()}
              />
            )}
          </div>
        )}
      </div>

      {styleRefOpen && (
        <div
          ref={styleRefDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="style-ref-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setStyleRefOpen(false);
              const returnTo = styleRefReturnFocusRef.current;
              styleRefReturnFocusRef.current = null;
              window.requestAnimationFrame(() => returnTo?.focus());
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 focus:outline-none"
        >
          <Card className="flex w-full max-w-5xl max-h-[90vh] flex-col overflow-hidden p-3.5 sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0">
                <h2
                  id="style-ref-modal-title"
                  className="text-sm sm:text-base font-bold text-foreground truncate"
                >
                  Acuan Gaya Desain: {uiStyleName ?? uiStyle} ·{" "}
                  {foundationName}
                </h2>
                <p className="text-[11px] text-muted">
                  Lembar spesimen acuan komponen, ikon, grafik, dan gerak untuk proyek ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStyleRefOpen(false);
                  const returnTo = styleRefReturnFocusRef.current;
                  styleRefReturnFocusRef.current = null;
                  window.requestAnimationFrame(() => returnTo?.focus());
                }}
                aria-label="Tutup modal acuan gaya"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 flex-1 overflow-y-auto">
              {isCustomStyle ? (
                <div className="space-y-4 rounded-[12px] border border-border bg-background p-4 sm:p-5">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">
                      Mode Bebas (Sesuai Arahan &amp; Referensi)
                    </h3>
                    <p className="text-xs leading-relaxed text-muted">
                      Proyek ini tidak terkunci pada Style Kit bawaan. Agent menggunakan arahan teks, contoh template, dan gambar palet yang Anda lampirkan serta variabel token berikut:
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {(
                      [
                        ["Background", activeProjectTokens.color.bg],
                        ["Surface", activeProjectTokens.color.surface],
                        ["Text", activeProjectTokens.color.text],
                        ["Primary", activeProjectTokens.color.primary],
                        ["Accent", activeProjectTokens.color.accent],
                      ] as const
                    ).map(([label, hex]) => (
                      <div
                        key={label}
                        className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-2"
                      >
                        <span
                          className="h-6 w-6 shrink-0 rounded-md border border-black/15"
                          style={{ backgroundColor: hex }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-foreground">
                            {label}
                          </p>
                          <p className="truncate font-mono text-[10px] text-muted">
                            {hex}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <StyleShowcaseStage
                  slug={uiStyle}
                  foundation={activeProjectFoundation}
                  tokens={activeProjectTokens}
                  platform={platform}
                  effectLevel={tokensOverride?.effectLevel}
                  radiusPreset={tokensOverride?.radiusPreset}
                  backgroundPattern={activeProjectPattern.id}
                  backgroundPatternTone={
                    tokensOverride?.backgroundPatternTone ?? "neutral"
                  }
                  hasPrimaryOverride={Boolean(tokensOverride?.primary)}
                />
              )}
            </div>
          </Card>
        </div>
      )}

      {focusedPage && (() => {
        const focusedPlatform = resolveDesignPagePlatform(
          focusedPage.platform,
          platform,
        );
        const focusedViewport = resolveFrameViewportForPage(
          focusedPlatform,
          viewport,
        );
        return (
        <PageFocusModal
          key={focusedPage.key}
          projectId={projectId}
          page={focusedPage}
          pages={pages}
          initialRenderedHtml={renderedFrames[focusedPage.key] ?? null}
          platform={focusedPlatform}
          viewport={focusedViewport}
          actionError={actionError}
          uiStyle={uiStyle}
          defaultBackgroundPattern={activeProjectPattern.id}
          defaultBackgroundPatternTone={
            tokensOverride?.backgroundPatternTone ?? "neutral"
          }
          colorMode={activeProjectTokens.mode}
          patternCombo={tokensOverride?.backgroundPatternCombo ?? []}
          pagePatternOverride={
            tokensOverride?.pageBackgroundPatterns?.[focusedPage.key] ?? null
          }
          onChangePagePatternOverride={(next) =>
            handleSavePagePatternOverride(focusedPage.key, next)
          }
          onSwitchPage={(k) => {
            setFocusedPageKey(k);
            setSelectedPageKey(k);
          }}
          onApprove={(k) => handlePageAction(k, "approve")}
          onRequestRevision={(k) => handlePageAction(k, "request-revision")}
          onClose={handleCloseFocus}
        />
        );
      })()}

      <p className="text-[11px] text-muted">
        Catatan sinkronisasi: Pratinjau DesignKit berupa HTML statis sebagai
        acuan struktur, teks, urutan bagian, warna, font, dan jarak (token{" "}
        <code className="font-mono">DESIGN.md</code>). Implementasi nyata di
        framework proyek{platform === "mobile" || platform === "both" ? " (terutama Mobile native)" : ""}{" "}
        dapat memiliki penyesuaian perilaku kecil. Periksa hasil tiap halaman.
      </p>
    </main>
  );
}
