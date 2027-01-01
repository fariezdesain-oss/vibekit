"use client";

import {
  AlertTriangle,
  Check,
  Copy,
  Expand,
  LogIn,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Shrink,
  Unlock,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchContentRef,
} from "react-zoom-pan-pinch";
import { CanvasPromptBar } from "@/components/design/CanvasPromptBar";
import { CanvasToolbar } from "@/components/design/CanvasToolbar";
import {
  CommentSidebar,
  type DesignCommentViewItem,
} from "@/components/design/CommentSidebar";
import {
  PageFrame,
  type FramePatternPreviewPayload,
  type SelectedElementPayload,
} from "@/components/design/PageFrame";
import { DesignDummyActionCard } from "@/components/design/workspace/DesignDummyActionCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { resolveDesignPagePlatform } from "@/core/design-state";
import {
  buildStitchQueuePrompt,
  computeFrameLayout,
  resolveFrameViewportForPage,
  type CanvasTool,
  type DesignProgressHealth,
  type RevisionPopoverPosition,
} from "@/design/canvas-flow";
import {
  MAX_ACTIVE_CANVAS_IFRAMES,
  selectActiveIframeKeys,
  shouldUseCanvasLod,
} from "@/design/canvas-scale";
import { CANVAS_MAX_SCALE, CANVAS_MIN_SCALE } from "@/design/canvas-transform";
import { isElementCommentVkId } from "@/design/comment-api";
import {
  describeSemanticAreaLabel,
  resolveDummyTargetPage,
  type DummyActionPayload,
  type IframeKeydownPayload,
  type IframeKeyupPayload,
  type IframePanPayload,
  type PendingAreaTargets,
} from "@/design/inspector-helpers";
import type { DesignPageViewItem, DeviceViewportKey } from "@/design/types";
import type { PollingConnectionState } from "@/hooks/useProjectEvents";
import type { SmoothWheelInput } from "@/hooks/useSmoothCanvasWheel";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";
import type {
  DesignPlatform,
  DesignProjectStatus,
  DesignTokensOverride,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface DesignCanvasStageProps {
  projectId: string;
  platform: DesignPlatform;
  status: DesignProjectStatus;
  tokensOverride: DesignTokensOverride | null;
  localPages: DesignPageViewItem[];
  visiblePages: DesignPageViewItem[];
  localRenderedFrames: Record<string, string>;
  loadingFrameKeys: ReadonlySet<string>;
  failedFrameKeys: ReadonlySet<string>;
  onRequestFrameHtml: (pageKey: string) => void;
  statusFilter: "all" | "approved" | "drafted" | "revising" | "planned";
  onStatusFilterChange: (
    next: "all" | "approved" | "drafted" | "revising" | "planned",
  ) => void;
  comments: DesignCommentViewItem[];
  openCommentCount: number;
  connectionState: PollingConnectionState;
  progressHealth: DesignProgressHealth;
  activeClaimElapsedLabel: string | null;
  releasingClaim: boolean;
  effectivePlatformFilter: "all" | "web" | "mobile";
  viewport: DeviceViewportKey;
  activeTool: CanvasTool;
  spacePanning: boolean;
  iframePanning: boolean;
  canvasFullscreen: boolean;
  selectedPageKey: string | null;
  activeDummyAction: {
    pageKey: string;
    action: DummyActionPayload;
  } | null;
  pendingTargets: PendingAreaTargets | null;
  selectionLimitNotice: boolean;
  activeCommentId: string | null;
  activeComment: DesignCommentViewItem | null;
  selectedPage: DesignPageViewItem | null;
  showPromptBar: boolean;
  commentFilter: "open" | "resolved";
  commentDraft: string;
  commentsMinimized: boolean;
  promptAnchor: RevisionPopoverPosition | null;
  liveProjectPatternPreview: FramePatternPreviewPayload | null;
  canvasStageRef: RefObject<HTMLDivElement | null>;
  canvasViewportRef: RefObject<HTMLDivElement | null>;
  transformRef: RefObject<ReactZoomPanPinchContentRef | null>;
  panStartPosRef: RefObject<{ x: number; y: number } | null>;
  justPannedUntilRef: RefObject<number>;
  popoverRef: RefObject<HTMLDivElement | null>;
  onPlatformFilterChange: (filter: "all" | "web" | "mobile") => void;
  onSelectedPageKeyChange: (key: string | null) => void;
  onActiveToolChange: (tool: CanvasTool) => void;
  onActiveDummyActionChange: (
    next: { pageKey: string; action: DummyActionPayload } | null,
  ) => void;
  onRetryNow: () => void;
  onRouterRefresh: () => void;
  onReleaseClaim: (pageKey: string) => Promise<void> | void;
  onSelectTool: (tool: CanvasTool) => void;
  onFitAll: () => void;
  onZoomToPage: (pageKey: string) => void;
  onRevealAndZoomToPage: (pageKey: string) => void;
  onToggleFullscreen: () => Promise<void> | void;
  onCancelSmoothWheel: () => void;
  onSchedulePromptAnchorUpdate: () => void;
  onEscape: () => void;
  onSetSelectionState: (next: {
    targets: PendingAreaTargets | null;
    limitReached: boolean;
  }) => void;
  onClearPendingTargets: () => void;
  onCommentDraftChange: (draft: string) => void;
  onActiveCommentIdChange: (id: string | null) => void;
  onCommentFilterChange: (filter: "open" | "resolved") => void;
  onCommentsMinimizedChange: (minimized: boolean) => void;
  onSidebarSelectComment: (commentId: string) => void;
  onSelectElement: (pageKey: string, payload: SelectedElementPayload) => void;
  onSelectActiveTargetIndex: (index: number) => void;
  onRemoveTargetVkId: (vkId: string) => void;
  onUpdateTargetElement: (element: SelectedElementPayload) => void;
  onMarkOpeningFileDialog: () => void;
  onIframeWheel: (payload: SmoothWheelInput) => void;
  onIframePan: (payload: IframePanPayload) => void;
  onIframeKeydown: (payload: IframeKeydownPayload) => void;
  onIframeKeyup: (payload: IframeKeyupPayload) => void;
  onApprovePage: (pageKey: string) => Promise<boolean>;
  onRequestRevisionPage: (pageKey: string) => Promise<boolean>;
  onFocusPage: (pageKey: string) => void;
}

export function DesignCanvasStage({
  projectId,
  platform,
  status,
  tokensOverride,
  localPages,
  visiblePages,
  localRenderedFrames,
  loadingFrameKeys,
  failedFrameKeys,
  onRequestFrameHtml,
  statusFilter,
  onStatusFilterChange,
  comments,
  openCommentCount,
  connectionState,
  progressHealth,
  activeClaimElapsedLabel,
  releasingClaim,
  effectivePlatformFilter,
  viewport,
  activeTool,
  spacePanning,
  iframePanning,
  canvasFullscreen,
  selectedPageKey,
  activeDummyAction,
  pendingTargets,
  selectionLimitNotice,
  activeCommentId,
  activeComment,
  selectedPage,
  showPromptBar,
  commentFilter,
  commentDraft,
  commentsMinimized,
  promptAnchor,
  liveProjectPatternPreview,
  canvasStageRef,
  canvasViewportRef,
  transformRef,
  panStartPosRef,
  justPannedUntilRef,
  popoverRef,
  onPlatformFilterChange,
  onSelectedPageKeyChange,
  onActiveToolChange,
  onActiveDummyActionChange,
  onRetryNow,
  onRouterRefresh,
  onReleaseClaim,
  onSelectTool,
  onFitAll,
  onZoomToPage,
  onRevealAndZoomToPage,
  onToggleFullscreen,
  onCancelSmoothWheel,
  onSchedulePromptAnchorUpdate,
  onEscape,
  onSetSelectionState,
  onClearPendingTargets,
  onCommentDraftChange,
  onActiveCommentIdChange,
  onCommentFilterChange,
  onCommentsMinimizedChange,
  onSidebarSelectComment,
  onSelectElement,
  onSelectActiveTargetIndex,
  onRemoveTargetVkId,
  onUpdateTargetElement,
  onMarkOpeningFileDialog,
  onIframeWheel,
  onIframePan,
  onIframeKeydown,
  onIframeKeyup,
  onApprovePage,
  onRequestRevisionPage,
  onFocusPage,
}: DesignCanvasStageProps) {
  const [pulseTargetKey, setPulseTargetKey] = useState<string | null>(null);
  const [copiedQueuePrompt, setCopiedQueuePrompt] = useState(false);
  const [queueAddedNotice, setQueueAddedNotice] = useState(false);
  const [isLodOverview, setIsLodOverview] = useState(false);
  const [inViewKeys, setInViewKeys] = useState<Set<string>>(() => new Set());
  const [recentInViewOrder, setRecentInViewOrder] = useState<string[]>([]);
  const localRenderedFramesRef = useRef(localRenderedFrames);
  const onRequestFrameHtmlRef = useRef(onRequestFrameHtml);
  const copiedQueueTimerRef = useRef<number | null>(null);

  useEffect(() => {
    localRenderedFramesRef.current = localRenderedFrames;
  }, [localRenderedFrames]);

  useEffect(() => {
    onRequestFrameHtmlRef.current = onRequestFrameHtml;
  }, [onRequestFrameHtml]);

  const activeIframeKeys = useMemo(
    () =>
      selectActiveIframeKeys({
        visibleKeys: visiblePages.map((p) => p.key),
        inViewKeys,
        selectedPageKey,
        recentOrder: recentInViewOrder,
        maxActive: MAX_ACTIVE_CANVAS_IFRAMES,
      }),
    [visiblePages, inViewKeys, selectedPageKey, recentInViewOrder],
  );

  useEffect(() => {
    if (isLodOverview) return;
    for (const page of visiblePages) {
      if (
        inViewKeys.has(page.key) &&
        activeIframeKeys.has(page.key) &&
        page.status !== "planned" &&
        !localRenderedFrames[page.key] &&
        !failedFrameKeys.has(page.key)
      ) {
        onRequestFrameHtmlRef.current(page.key);
      }
    }
  }, [
    activeIframeKeys,
    failedFrameKeys,
    inViewKeys,
    isLodOverview,
    localRenderedFrames,
    visiblePages,
  ]);

  const handleFrameInViewChange = useCallback(
    (pageKey: string, inView: boolean) => {
      setInViewKeys((prev) => {
        if (inView && prev.has(pageKey)) return prev;
        if (!inView && !prev.has(pageKey)) return prev;
        const next = new Set(prev);
        if (inView) next.add(pageKey);
        else next.delete(pageKey);
        return next;
      });
      if (inView) {
        setRecentInViewOrder((prev) => {
          const without = prev.filter((k) => k !== pageKey);
          without.push(pageKey);
          return without.slice(-MAX_ACTIVE_CANVAS_IFRAMES * 4);
        });
      }
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (copiedQueueTimerRef.current !== null) {
        window.clearTimeout(copiedQueueTimerRef.current);
      }
    };
  }, []);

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

  const isMultiPlatform = platform === "both";

  const platformCounts = useMemo(() => {
    let web = 0;
    let mobile = 0;
    for (const p of localPages) {
      if (resolveDesignPagePlatform(p.platform, platform) === "mobile") {
        mobile += 1;
      } else {
        web += 1;
      }
    }
    return { all: localPages.length, web, mobile };
  }, [localPages, platform]);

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

  const showDummyCard =
    Boolean(activeDummyAction) && activeTool !== "comment";
  const hasBottomOverlay =
    showDummyCard ||
    (showPromptBar && (!promptAnchor || promptAnchor.placement === "bottom"));

  const handleTriggerAction = useCallback(
    (pageKey: string, action: DummyActionPayload) => {
      onSelectedPageKeyChange(pageKey);
      const resolved = resolveDummyTargetPage(action, localPages, pageKey);
      if (activeTool === "prototype" && resolved.targetPage) {
        onActiveDummyActionChange(null);
        onSelectedPageKeyChange(resolved.targetPage.key);
        setPulseTargetKey(resolved.targetPage.key);
        onRevealAndZoomToPage(resolved.targetPage.key);
        return;
      }
      onActiveDummyActionChange({ pageKey, action });
    },
    [
      activeTool,
      localPages,
      onActiveDummyActionChange,
      onRevealAndZoomToPage,
      onSelectedPageKeyChange,
    ],
  );

  return (
    <>
      {(isMultiPlatform || localPages.length > 6) && (
        <div className="flex flex-col gap-2 rounded-[10px] border border-border bg-surface px-3 py-2">
          {isMultiPlatform && (
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                      onClick={() => onPlatformFilterChange(filterKey)}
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
            </div>
          )}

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
                      onSelectedPageKeyChange(p.key);
                      setPulseTargetKey(p.key);
                      onZoomToPage(p.key);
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

      <div
        ref={canvasStageRef}
        className={cn(
          canvasFullscreen
            ? "fixed inset-0 z-50 flex h-dvh w-dvw flex-col gap-3 bg-background px-2 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:p-3 lg:flex-row"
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
          {(connectionState !== "connected" ||
            progressHealth.level === "stalled" ||
            (canvasFullscreen && progressHealth.level !== "idle")) && (
            <div
              role="status"
              data-canvas-overlay="true"
              className={cn(
                "pointer-events-auto absolute left-1/2 top-[116px] sm:top-3 z-30 flex w-[min(36rem,calc(100%-1.5rem))] -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-[10px] border px-3 py-1.5 text-[11px] shadow-lg",
                connectionState !== "connected" ||
                  progressHealth.level === "stalled"
                  ? "border-warning/50 bg-surface/95 text-warning"
                  : "border-accent/40 bg-surface/95 text-foreground",
              )}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {connectionState === "session_expired" ? (
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                ) : connectionState !== "connected" ? (
                  <WifiOff
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate font-medium">
                  {connectionState === "session_expired"
                    ? "Sesi login berakhir. Pembaruan kanvas dihentikan."
                    : connectionState === "timeout"
                      ? "Server lambat / timeout (504). Mencoba ulang otomatis..."
                      : connectionState === "rate_limited"
                        ? "Batas permintaan sementara tercapai (429)."
                        : connectionState === "offline"
                          ? "Koneksi ke server terputus."
                          : (progressHealth.message ??
                            "Menunggu progres desain dari agent.")}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {connectionState === "session_expired" ? (
                  <a
                    href={buildSessionExpiredLoginPath(
                      `/designkit/p/${projectId}`,
                    )}
                    className={buttonVariants({
                      variant: "primary",
                      size: "compact",
                      className:
                        "min-h-[36px] sm:min-h-6 px-2 text-[10.5px]",
                    })}
                  >
                    <LogIn className="h-3 w-3" aria-hidden="true" />
                    Masuk Kembali
                  </a>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="compact"
                      onClick={onRetryNow}
                      className="min-h-[36px] sm:min-h-6 px-2 text-[10.5px]"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Cek Ulang
                    </Button>
                    {progressHealth.canReleaseClaim &&
                      progressHealth.activePageKey && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="compact"
                          disabled={releasingClaim}
                          onClick={() =>
                            void onReleaseClaim(progressHealth.activePageKey!)
                          }
                          className="min-h-[36px] sm:min-h-6 px-2 text-[10.5px]"
                        >
                          <Unlock className="h-3 w-3" aria-hidden="true" />
                          Lepas Kunci
                        </Button>
                      )}
                  </>
                )}
              </div>
            </div>
          )}

          {localPages.length === 0 ? (
            <div className="flex h-[600px] items-center justify-center p-6 text-center text-sm text-muted">
              Belum ada halaman. Menunggu agent menyusun rencana desain.
            </div>
          ) : visiblePages.length === 0 ? (
            <div className="flex h-[460px] sm:h-[600px] flex-col items-center justify-center gap-2.5 p-6 text-center">
              <p className="text-sm text-muted">
                Tidak ada halaman yang cocok dengan filter saat ini.
              </p>
              <Button
                variant="secondary"
                size="compact"
                onClick={() => {
                  onPlatformFilterChange("all");
                  onStatusFilterChange("all");
                  setIsLodOverview(false);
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
              onInit={(ref) => {
                const nextLod = shouldUseCanvasLod(ref.state.scale);
                setIsLodOverview((prev) => (prev === nextLod ? prev : nextLod));
              }}
              wheel={{ disabled: true }}
              trackPadPanning={{ disabled: true }}
              doubleClick={{ disabled: true }}
              panning={{
                disabled: false,
                velocityDisabled: false,
                excluded: ["button", "a", "textarea", "input"],
              }}
              onPanningStart={(ref) => {
                onCancelSmoothWheel();
                panStartPosRef.current = {
                  x: ref.state.positionX,
                  y: ref.state.positionY,
                };
              }}
              onPanning={() => onSchedulePromptAnchorUpdate()}
              onZoom={(ref) => {
                const nextLod = shouldUseCanvasLod(ref.state.scale);
                setIsLodOverview((prev) => (prev === nextLod ? prev : nextLod));
                onSchedulePromptAnchorUpdate();
              }}
              onTransform={(ref) => {
                const nextLod = shouldUseCanvasLod(ref.state.scale);
                setIsLodOverview((prev) => (prev === nextLod ? prev : nextLod));
                onSchedulePromptAnchorUpdate();
              }}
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
                onSchedulePromptAnchorUpdate();
              }}
            >
              {({ zoomIn, zoomOut, resetTransform }) => (
                <>
                  <CanvasToolbar
                    activeTool={activeTool}
                    onSelectTool={onSelectTool}
                    onFitAll={onFitAll}
                  />

                  <div
                    data-canvas-overlay="true"
                    className="absolute right-2 top-[62px] sm:right-3 sm:top-3 z-20 flex max-w-[calc(100%-1rem)] flex-wrap items-center justify-end gap-1.5"
                  >
                    {commentsMinimized && (
                      <button
                        type="button"
                        onClick={() => onCommentsMinimizedChange(false)}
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

                    <select
                      aria-label="Filter status halaman"
                      value={statusFilter}
                      onChange={(e) =>
                        onStatusFilterChange(
                          e.target.value as
                            | "all"
                            | "approved"
                            | "drafted"
                            | "revising"
                            | "planned",
                        )
                      }
                      className="min-h-[44px] sm:min-h-0 sm:h-7 rounded-[7px] border border-border bg-surface/95 px-2 text-[11px] font-medium text-foreground shadow-md focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <option value="all">Semua status</option>
                      <option value="approved">Disetujui</option>
                      <option value="drafted">Draft</option>
                      <option value="revising">Revisi</option>
                      <option value="planned">Direncanakan</option>
                    </select>

                    <div className="flex items-center gap-0.5 rounded-[8px] border border-border bg-surface/95 p-0.5 shadow-md">
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-[26px] sm:w-[26px] rounded-[6px]"
                        onClick={() => {
                          onCancelSmoothWheel();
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
                          onCancelSmoothWheel();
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
                          onCancelSmoothWheel();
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
                        onClick={() => void onToggleFullscreen()}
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
                          const plannedCount = localPages.filter(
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
                                window.clearTimeout(
                                  copiedQueueTimerRef.current,
                                );
                              }
                              copiedQueueTimerRef.current =
                                window.setTimeout(
                                  () => setCopiedQueuePrompt(false),
                                  1800,
                                );
                            })
                            .catch(() => {});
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
                    <>
                      <p className="pointer-events-none absolute bottom-3 left-3 z-20 hidden rounded-[8px] border border-border bg-surface/95 px-2.5 py-1 text-[11px] text-muted shadow-sm sm:block">
                        {spacePanning
                          ? "Tarik kanvas bebas · Scroll: geser atas/bawah · Shift+Scroll: zoom"
                          : activeTool === "prototype"
                            ? "Mode Prototipe: klik tombol UI untuk melompat atau seret untuk geser kanvas · Shift+Scroll: zoom"
                            : activeTool === "comment"
                              ? "Mode Area & Komen: klik pilih area · Ctrl/⌘+Klik (desktop) atau tekan lama (mobile) untuk pilih banyak area"
                              : "Klik layar untuk memilih atau seret untuk geser kanvas · V/C/P: ganti alat · Shift+1: Fit · Shift+Scroll: zoom"}
                      </p>
                      {activeTool === "prototype" && (
                        <p
                          role="status"
                          className="pointer-events-none absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-1.5rem)] -translate-x-1/2 truncate rounded-full border border-accent/40 bg-surface/95 px-3 py-1 text-center text-[11px] font-medium text-foreground shadow-sm sm:hidden"
                        >
                          Mode Prototipe: ketuk tombol UI untuk pindah layar
                        </p>
                      )}
                    </>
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
                      onDraftChange={onCommentDraftChange}
                      onSelectActiveTargetIndex={onSelectActiveTargetIndex}
                      onRemoveTargetVkId={onRemoveTargetVkId}
                      onUpdateTargetElement={onUpdateTargetElement}
                      onClearSelection={onEscape}
                      onOpeningFileDialog={onMarkOpeningFileDialog}
                      onSubmitted={() => {
                        setQueueAddedNotice(true);
                        onRouterRefresh();
                      }}
                    />
                  )}

                  {showDummyCard && activeDummyAction && (
                    <DesignDummyActionCard
                      projectId={projectId}
                      activeTool={activeTool}
                      localPages={localPages}
                      activeDummyAction={activeDummyAction}
                      onClose={() => onActiveDummyActionChange(null)}
                      onCommentAction={(pKey, act) => {
                        onActiveToolChange("comment");
                        onSelectedPageKeyChange(pKey);
                        onSetSelectionState({
                          targets: {
                            pageKey: pKey,
                            elements: [
                              {
                                type: "vk-select",
                                vk_id: act.vk_id,
                                tag: act.tag,
                                area_label: describeSemanticAreaLabel(act.tag),
                                text: act.label,
                                rect: act.rect,
                              },
                            ],
                            activeIndex: 0,
                          },
                          limitReached: false,
                        });
                        onActiveDummyActionChange(null);
                      }}
                      onJumpToPage={(targetKey) => {
                        onSelectedPageKeyChange(targetKey);
                        setPulseTargetKey(targetKey);
                        onRevealAndZoomToPage(targetKey);
                        onActiveDummyActionChange(null);
                      }}
                    />
                  )}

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
                        onEscape();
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
                            renderedSrcDoc={
                              localRenderedFrames[page.key] ?? null
                            }
                            allowIframeMount={activeIframeKeys.has(page.key)}
                            lodOverview={isLodOverview}
                            isLoadingFrame={loadingFrameKeys.has(page.key)}
                            hasFrameLoadError={failedFrameKeys.has(page.key)}
                            onRetryFrameLoad={onRequestFrameHtml}
                            onInViewChange={handleFrameInViewChange}
                            platform={pagePlatform}
                            viewport={pageViewport}
                            connectionState={connectionState}
                            isActivelyClaimed={
                              progressHealth.activePageKey === page.key &&
                              progressHealth.level !== "idle"
                            }
                            hasOtherActiveClaim={
                              Boolean(progressHealth.activePageKey) &&
                              progressHealth.activePageKey !== page.key &&
                              progressHealth.level !== "idle"
                            }
                            claimElapsedLabel={
                              progressHealth.activePageKey === page.key
                                ? activeClaimElapsedLabel
                                : null
                            }
                            isStalled={progressHealth.level === "stalled"}
                            enabledPlugins={tokensOverride?.enabledPlugins ?? []}
                            commentMode={activeTool === "comment"}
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
                              !tokensOverride?.pageBackgroundPatterns?.[
                                page.key
                              ]
                                ? liveProjectPatternPreview
                                : null
                            }
                            comments={comments.filter(
                              (c) => c.pageKey === page.key,
                            )}
                            onSelectPage={(k) => {
                              if (selectedPageKey && selectedPageKey !== k) {
                                onCommentDraftChange("");
                                onActiveCommentIdChange(null);
                              }
                              onSelectedPageKeyChange(k);
                              if (
                                pendingTargets &&
                                pendingTargets.pageKey !== k
                              ) {
                                onClearPendingTargets();
                              }
                            }}
                            onZoomToPage={onZoomToPage}
                            onSelectComment={(cid) => {
                              onCommentsMinimizedChange(false);
                              onCommentFilterChange("open");
                              onActiveCommentIdChange(cid);
                            }}
                            onSelectElement={onSelectElement}
                            onTriggerAction={handleTriggerAction}
                            onIframeWheel={onIframeWheel}
                            onIframePan={onIframePan}
                            onIframeKeydown={onIframeKeydown}
                            onIframeKeyup={onIframeKeyup}
                            onApprove={(k) => onApprovePage(k)}
                            onRequestRevision={(k) => onRequestRevisionPage(k)}
                            onFocus={(k) => onFocusPage(k)}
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
            onDraftChange={onCommentDraftChange}
            activeCommentId={activeCommentId}
            filter={commentFilter}
            onFilterChange={onCommentFilterChange}
            onSelectComment={onSidebarSelectComment}
            onSelectActiveTargetIndex={onSelectActiveTargetIndex}
            onRemoveTargetVkId={onRemoveTargetVkId}
            onUpdateTargetElement={onUpdateTargetElement}
            onClearTarget={onClearPendingTargets}
            onMinimize={() => onCommentsMinimizedChange(true)}
            onOpeningFileDialog={onMarkOpeningFileDialog}
            isFullscreen={canvasFullscreen}
            onChanged={onRouterRefresh}
          />
        )}
      </div>
    </>
  );
}
