"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Maximize2,
  MessageSquare,
  RotateCcw,
  ZoomIn,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { DesignCommentViewItem } from "@/components/design/CommentSidebar";
import type { DeviceViewportKey } from "@/components/design/DeviceToggle";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import { useDesignPluginsState } from "@/components/design/use-design-plugins";
import { useMotionRuntimeState } from "@/components/design/use-motion-runtime-url";
import { injectMotionRuntimeIntoSrcDoc } from "@/design/motion-inject";
import { injectPluginRuntimesIntoSrcDoc } from "@/design/plugin-inject";
import type { DesignPluginId } from "@/design/plugins/registry";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getFrameBoxMetrics } from "@/design/canvas-flow";
import { shouldDisableCanvasIframePointer } from "@/design/canvas-scale";
import {
  computeScaledPinPosition,
  getDesignPageStatusLabel,
} from "@/design/focus-helpers";
import {
  vkActionMessageSchema,
  vkFrameClickMessageSchema,
  vkKeydownMessageSchema,
  vkKeyupMessageSchema,
  vkPanMessageSchema,
  vkSelectMessageSchema,
  vkWheelMessageSchema,
  type DummyActionPayload,
  type IframeKeydownPayload,
  type IframeKeyupPayload,
  type IframePanPayload,
  type SelectedElementPayload,
} from "@/design/inspector-helpers";
import type { SmoothWheelInput } from "@/hooks/useSmoothCanvasWheel";
import type { PollingConnectionState } from "@/hooks/useProjectEvents";
import type {
  DesignBackgroundPatternTone,
  DesignPlatform,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

export type { SelectedElementPayload };

function subscribeCoarsePointer(callback: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia("(pointer: coarse)");
  mq.addEventListener?.("change", callback);
  return () => mq.removeEventListener?.("change", callback);
}

function getCoarsePointerSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(pointer: coarse)").matches;
}

function getCoarsePointerServerSnapshot(): boolean {
  return false;
}

export interface FramePatternPreviewPayload {
  patternId: string;
  tone: DesignBackgroundPatternTone;
  css: string;
}

interface PageFrameProps {
  projectId: string;
  page: DesignPageViewItem;
  renderedSrcDoc: string | null;
  platform: DesignPlatform;
  viewport: DeviceViewportKey;
  commentMode: boolean;
  prototypeMode?: boolean;
  spacePanning?: boolean;
  iframePanning?: boolean;
  isSelected?: boolean;
  isPulseTarget?: boolean;
  selectedVkId?: string | null;
  selectedVkIds?: readonly string[];
  previewPattern?: FramePatternPreviewPayload | null;
  comments?: DesignCommentViewItem[];
  onSelectPage?: (pageKey: string) => void;
  onZoomToPage?: (pageKey: string) => void;
  onSelectComment?: (commentId: string) => void;
  onSelectElement: (pageKey: string, payload: SelectedElementPayload) => void;
  onTriggerAction?: (pageKey: string, payload: DummyActionPayload) => void;
  onIframeWheel?: (input: SmoothWheelInput) => void;
  onIframePan?: (payload: IframePanPayload) => void;
  onIframeKeydown?: (payload: IframeKeydownPayload) => void;
  onIframeKeyup?: (payload: IframeKeyupPayload) => void;
  onApprove: (pageKey: string) => Promise<boolean> | void;
  onRequestRevision: (pageKey: string) => Promise<boolean> | void;
  onFocus: (pageKey: string) => void;
  connectionState?: PollingConnectionState;
  isActivelyClaimed?: boolean;
  hasOtherActiveClaim?: boolean;
  claimElapsedLabel?: string | null;
  isStalled?: boolean;
  enabledPlugins?: readonly DesignPluginId[];
  allowIframeMount?: boolean;
  lodOverview?: boolean;
  isLoadingFrame?: boolean;
  hasFrameLoadError?: boolean;
  onRetryFrameLoad?: (pageKey: string) => void;
  onInViewChange?: (pageKey: string, inView: boolean) => void;
}

export function PageFrame({
  projectId,
  page,
  renderedSrcDoc,
  platform,
  viewport,
  commentMode,
  prototypeMode = false,
  spacePanning = false,
  iframePanning = false,
  isSelected = false,
  isPulseTarget = false,
  selectedVkId = null,
  selectedVkIds,
  previewPattern = null,
  comments = [],
  onSelectPage,
  onZoomToPage,
  onSelectComment,
  onSelectElement,
  onTriggerAction,
  onIframeWheel,
  onIframePan,
  onIframeKeydown,
  onIframeKeyup,
  onApprove,
  onRequestRevision,
  onFocus,
  connectionState = "connected",
  isActivelyClaimed = false,
  hasOtherActiveClaim = false,
  claimElapsedLabel = null,
  isStalled = false,
  enabledPlugins = [],
  allowIframeMount = true,
  lodOverview = false,
  isLoadingFrame = false,
  hasFrameLoadError = false,
  onRetryFrameLoad,
  onInViewChange,
}: PageFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onInViewChangeRef = useRef(onInViewChange);
  const [inView, setInView] = useState(true);
  const [pageActionBusy, setPageActionBusy] = useState(false);
  const prevIframePanningRef = useRef(false);
  const iframePanningRef = useRef(iframePanning);

  useEffect(() => {
    onInViewChangeRef.current = onInViewChange;
  }, [onInViewChange]);
  const isCoarsePointer = useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    getCoarsePointerServerSnapshot,
  );
  const { code: motionRuntimeCode, ready: motionRuntimeReady } =
    useMotionRuntimeState();
  const { codeMap: pluginCodeMap, ready: pluginsReady } =
    useDesignPluginsState(enabledPlugins);

  const enhancedSrcDoc = useMemo(() => {
    if (!renderedSrcDoc) return null;
    const withMotion = injectMotionRuntimeIntoSrcDoc(
      renderedSrcDoc,
      motionRuntimeCode,
    );
    return injectPluginRuntimesIntoSrcDoc(withMotion, pluginCodeMap);
  }, [motionRuntimeCode, pluginCodeMap, renderedSrcDoc]);

  const { dims, scale, scaledWidth, scaledHeight, outerWidth } =
    getFrameBoxMetrics(platform, viewport);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      onInViewChangeRef.current?.(page.key, true);
      return () => onInViewChangeRef.current?.(page.key, false);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          const nextInView = entries[0].isIntersecting;
          if (!nextInView && iframePanningRef.current) return;
          setInView(nextInView);
          onInViewChangeRef.current?.(page.key, nextInView);
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      onInViewChangeRef.current?.(page.key, false);
    };
  }, [page.key]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: "vk-set-mode",
        enabled: commentMode,
        prototypeMode,
        forwardWheel: true,
      },
      "*",
    );
  }, [commentMode, prototypeMode, inView, renderedSrcDoc]);

  const selectedVkIdsKey =
    selectedVkIds && selectedVkIds.length > 0
      ? selectedVkIds.join(",")
      : (selectedVkId ?? "");
  const effectiveSelectedVkIds = useMemo(
    () => (selectedVkIdsKey ? selectedVkIdsKey.split(",").filter(Boolean) : []),
    [selectedVkIdsKey],
  );

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    if (effectiveSelectedVkIds.length > 0) {
      win.postMessage(
        { type: "vk-highlight-targets", vk_ids: effectiveSelectedVkIds },
        "*",
      );
    } else {
      win.postMessage({ type: "vk-clear-selection" }, "*");
    }
  }, [effectiveSelectedVkIds]);

  useEffect(() => {
    iframePanningRef.current = iframePanning;
    const wasPanning = prevIframePanningRef.current;
    prevIframePanningRef.current = iframePanning;
    if (wasPanning && !iframePanning) {
      iframeRef.current?.contentWindow?.postMessage(
        { type: "vk-pan-reset" },
        "*",
      );
      const el = containerRef.current;
      if (el && typeof window !== "undefined") {
        const rect = el.getBoundingClientRect();
        const margin = 400;
        const stillInView =
          rect.bottom >= -margin &&
          rect.top <= window.innerHeight + margin &&
          rect.right >= -margin &&
          rect.left <= window.innerWidth + margin;
        if (!stillInView) {
          setInView(false);
          onInViewChangeRef.current?.(page.key, false);
        }
      }
    }
  }, [iframePanning, page.key]);

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    if (previewPattern) {
      win.postMessage(
        {
          type: "vk-preview-pattern",
          patternId: previewPattern.patternId,
          tone: previewPattern.tone,
          css: previewPattern.css,
        },
        "*",
      );
    } else {
      win.postMessage({ type: "vk-preview-pattern", reset: true }, "*");
    }
  }, [previewPattern, inView, enhancedSrcDoc, renderedSrcDoc]);

  useEffect(() => {
    const toParentClientPoint = (clientX: number, clientY: number) => {
      const iframeEl = iframeRef.current;
      if (!iframeEl) return null;
      const rect = iframeEl.getBoundingClientRect();
      const ratioX = dims.width > 0 ? rect.width / dims.width : scale;
      const ratioY = dims.height > 0 ? rect.height / dims.height : scale;
      return {
        clientX: rect.left + clientX * ratioX,
        clientY: rect.top + clientY * ratioY,
      };
    };

    function handleMessage(event: MessageEvent) {
      const win = iframeRef.current?.contentWindow;
      if (!win || event.source !== win) return;

      const selectParsed = vkSelectMessageSchema.safeParse(event.data);
      if (selectParsed.success) {
        onSelectPage?.(page.key);
        onSelectElement(page.key, selectParsed.data);
        return;
      }

      const actionParsed = vkActionMessageSchema.safeParse(event.data);
      if (actionParsed.success) {
        onSelectPage?.(page.key);
        onTriggerAction?.(page.key, actionParsed.data);
        return;
      }

      const frameClickParsed = vkFrameClickMessageSchema.safeParse(event.data);
      if (frameClickParsed.success) {
        onSelectPage?.(page.key);
        return;
      }

      const panParsed = vkPanMessageSchema.safeParse(event.data);
      if (panParsed.success && onIframePan) {
        if (panParsed.data.type === "vk-pan-end") {
          onIframePan({ type: "vk-pan-end" });
          return;
        }
        if (
          typeof panParsed.data.screenX === "number" &&
          typeof panParsed.data.screenY === "number"
        ) {
          onIframePan({
            type: panParsed.data.type,
            screenX: panParsed.data.screenX,
            screenY: panParsed.data.screenY,
          });
          return;
        }
        const pt = toParentClientPoint(
          panParsed.data.clientX ?? 0,
          panParsed.data.clientY ?? 0,
        );
        if (pt) {
          onIframePan({
            type: panParsed.data.type,
            clientX: pt.clientX,
            clientY: pt.clientY,
          });
        }
        return;
      }

      const keyParsed = vkKeydownMessageSchema.safeParse(event.data);
      if (keyParsed.success && onIframeKeydown) {
        onIframeKeydown(keyParsed.data);
        return;
      }

      const keyupParsed = vkKeyupMessageSchema.safeParse(event.data);
      if (keyupParsed.success && onIframeKeyup) {
        onIframeKeyup(keyupParsed.data);
        return;
      }

      const wheelParsed = vkWheelMessageSchema.safeParse(event.data);
      if (wheelParsed.success && onIframeWheel) {
        const pt = toParentClientPoint(
          wheelParsed.data.clientX,
          wheelParsed.data.clientY,
        );
        if (pt) {
          onIframeWheel({
            deltaX: wheelParsed.data.deltaX,
            deltaY: wheelParsed.data.deltaY,
            deltaMode: wheelParsed.data.deltaMode,
            shiftKey: wheelParsed.data.shiftKey,
            ctrlKey: wheelParsed.data.ctrlKey,
            metaKey: wheelParsed.data.metaKey,
            clientX: pt.clientX,
            clientY: pt.clientY,
          });
        }
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [
    dims.height,
    dims.width,
    onIframeKeydown,
    onIframeKeyup,
    onIframePan,
    onIframeWheel,
    onSelectElement,
    onSelectPage,
    onTriggerAction,
    page.key,
    scale,
  ]);

  const warnCount = page.lint?.warnings.length ?? 0;
  const disableIframePointer = shouldDisableCanvasIframePointer({
    spacePanning,
    iframePanning,
    isCoarsePointer,
    commentMode,
    prototypeMode,
  });

  async function runPageAction(kind: "approve" | "request-revision") {
    if (pageActionBusy) return;
    setPageActionBusy(true);
    try {
      if (kind === "approve") {
        await onApprove(page.key);
      } else {
        await onRequestRevision(page.key);
      }
    } finally {
      setPageActionBusy(false);
    }
  }

  return (
    <div
      id={`canvas-frame-${page.key}`}
      ref={containerRef}
      className="relative flex shrink-0 flex-col"
      style={{ width: `${outerWidth}px` }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectPage?.(page.key);
      }}
    >
      {isSelected && (
        <div
          role="toolbar"
          aria-label={`Aksi cepat untuk ${page.title}`}
          className="absolute -top-11 right-0 z-20 flex items-center gap-1 rounded-[10px] border border-accent/50 bg-surface p-1 shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="xs"
            className="min-h-[36px] sm:min-h-7"
            onClick={() => onFocus(page.key)}
            title="Mode fokus & riwayat versi"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
            Fokus
          </Button>
          {onZoomToPage && (
            <Button
              variant="ghost"
              size="xs"
              className="min-h-[36px] sm:min-h-7"
              onClick={() => onZoomToPage(page.key)}
              title="Zoom ke layar ini (Shift+2)"
            >
              <ZoomIn className="h-3 w-3" aria-hidden="true" />
              Zoom
            </Button>
          )}
          {page.status !== "planned" && page.status !== "approved" && (
            <Button
              variant="primary"
              size="xs"
              disabled={pageActionBusy || page.openComments > 0}
              title={
                page.openComments > 0
                  ? "Selesaikan semua komentar terbuka terlebih dahulu sebelum menyetujui halaman."
                  : undefined
              }
              className="min-h-[36px] sm:min-h-7"
              onClick={() => void runPageAction("approve")}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Setujui
            </Button>
          )}
          {page.status === "approved" && (
            <Button
              variant="secondary"
              size="xs"
              disabled={pageActionBusy}
              className="min-h-[36px] sm:min-h-7"
              onClick={() => void runPageAction("request-revision")}
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Minta revisi
            </Button>
          )}
          <a
            href={`/api/designkit/projects/${projectId}/export/${page.key}.html`}
            download={`${page.key}.html`}
            className="inline-flex min-h-[36px] sm:min-h-7 items-center gap-1 rounded-[8px] px-2 text-[11px] font-medium text-foreground hover:bg-surface-elevated"
            title="Unduh file HTML halaman ini"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            .html
          </a>
        </div>
      )}

      <div className="mb-1.5 flex h-7 items-center justify-between gap-2 px-0.5 text-xs">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectPage?.(page.key);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFocus(page.key);
          }}
          className={cn(
            "inline-flex items-center gap-1.5 text-left font-medium truncate max-w-[65%] cursor-pointer transition-colors",
            isSelected ? "text-accent font-semibold" : "text-foreground hover:text-accent",
          )}
          title="Klik untuk pilih layar · Klik dua kali untuk Mode Fokus"
        >
          <span className="truncate">{page.title}</span>
          <span className="font-mono text-[10px] text-muted">
            v{page.version}
          </span>
        </button>

        <div className="flex items-center gap-1">
          <Badge
            variant={
              page.status === "approved"
                ? "success"
                : page.status === "revising"
                  ? "warning"
                  : "neutral"
            }
            className="px-2 py-0 text-[10px] text-foreground"
          >
            {getDesignPageStatusLabel(page.status)}
          </Badge>
          {page.hasSandboxCode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFocus(page.key);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-accent/50 bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-foreground hover:border-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-accent transition-colors"
              title="Buka pratinjau interaktif Open Sandbox / 3D di Mode Fokus"
              aria-label={`Buka pratinjau Live 3D untuk ${page.title}`}
            >
              Live 3D
            </button>
          )}
          {page.lint?.craftScore && (
            <Badge
              variant={
                page.lint.craftScore.grade === "A"
                  ? "success"
                  : page.lint.craftScore.grade === "B"
                    ? "neutral"
                    : "warning"
              }
              className="px-1.5 py-0 text-[10px] font-semibold text-foreground"
              title={`Craft Score ${page.lint.craftScore.score}/100 (Mode: ${page.lint.craftScore.surfaceMode})`}
            >
              {page.lint.craftScore.grade}
            </Badge>
          )}
          {warnCount > 0 && (
            <Badge
              variant="warning"
              className="px-1.5 py-0 text-[10px] text-foreground"
              title={`${warnCount} peringatan lint`}
            >
              <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
              {warnCount}
            </Badge>
          )}
          {page.openComments > 0 && (
            <Badge
              variant="accent"
              className="px-1.5 py-0 text-[10px] text-foreground"
              title={`${page.openComments} komentar terbuka`}
            >
              <MessageSquare className="h-2.5 w-2.5" aria-hidden="true" />
              {page.openComments}
            </Badge>
          )}
        </div>
      </div>

      <div
        className={cn(
          "relative rounded-[12px] border bg-surface p-1 transition-all",
          isPulseTarget
            ? "border-accent ring-4 ring-accent/70 shadow-xl"
            : isSelected
              ? "border-accent ring-2 ring-accent/60 shadow-lg"
              : isActivelyClaimed && !isStalled
                ? "border-accent/60 shadow-md"
                : "border-border shadow-sm hover:border-accent/50",
        )}
        style={{ width: `${outerWidth}px` }}
      >
        {platform === "mobile" && (
          <div className="flex h-[22px] items-center justify-between rounded-t-[8px] bg-black/85 px-3 text-[10px] font-mono text-white">
            <span>09:41</span>
            <span>5G · 100%</span>
          </div>
        )}

        <div
          data-vk-preview-box={page.key}
          className={cn(
            "relative overflow-hidden bg-background",
            platform === "mobile" ? "rounded-b-[8px]" : "rounded-[8px]",
          )}
          style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
        >

          {lodOverview ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 bg-surface-elevated/60 p-6 text-center">
              <div className="space-y-1">
                <p className="text-base font-bold text-foreground line-clamp-2">
                  {page.title}
                </p>
                <p className="font-mono text-xs text-muted">{page.route}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground">
                  {getDesignPageStatusLabel(page.status)}
                </span>
                {page.lint?.craftScore && (
                  <span className="rounded-md border border-accent/40 bg-surface px-2.5 py-1 text-xs font-semibold text-foreground">
                    Craft {page.lint.craftScore.grade}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted">
                Zoom masuk atau klik untuk pratinjau
              </p>
            </div>
          ) : !renderedSrcDoc ? (
            hasFrameLoadError && !isLoadingFrame && page.status !== "planned" ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-muted">
                <span>Gagal memuat pratinjau halaman.</span>
                {onRetryFrameLoad && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRetryFrameLoad(page.key);
                    }}
                    className="inline-flex min-h-[36px] items-center rounded-[8px] border border-border bg-surface px-3 text-xs font-medium text-foreground hover:border-accent/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Muat ulang
                  </button>
                )}
              </div>
            ) : isLoadingFrame || page.status !== "planned" ? (
              <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
                Memuat pratinjau halaman...
              </div>
            ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-muted">
              {connectionState !== "connected" ? (
                <span>
                  Pembaruan terhenti sementara. Periksa banner status di atas.
                </span>
              ) : isActivelyClaimed && isStalled ? (
                <span className="text-warning">
                  Proses halaman &ldquo;{page.title}&rdquo; tampak terhenti. Cek
                  chat agent atau lepaskan kunci klaim di atas.
                </span>
              ) : isActivelyClaimed ? (
                <>
                  <span className="font-medium text-foreground">
                    Sedang dirancang agent...
                  </span>
                  {claimElapsedLabel && (
                    <span className="rounded-full border border-accent/40 bg-accent/15 px-2 py-0.5 font-mono text-[11px] text-accent">
                      {claimElapsedLabel}
                    </span>
                  )}
                </>
              ) : hasOtherActiveClaim ? (
                <span>
                  Halaman &ldquo;{page.title}&rdquo; dalam antrean setelah
                  halaman aktif selesai.
                </span>
              ) : isStalled ? (
                <span className="text-warning">
                  Belum ada progres untuk &ldquo;{page.title}&rdquo;. Periksa
                  sesi chat agent Anda.
                </span>
              ) : (
                <span>
                  Menunggu agent merancang halaman &ldquo;{page.title}&rdquo;...
                </span>
              )}
            </div>
            )
          ) : !motionRuntimeReady || !pluginsReady ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
              Menyiapkan pratinjau...
            </div>
          ) : !inView ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
              Pratinjau dijeda di luar viewport...
            </div>
          ) : !allowIframeMount ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
              Pratinjau dijeda untuk hemat memori. Klik layar ini untuk mengaktifkan.
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              title={`Pratinjau ${page.title}`}
              width={dims.width}
              height={dims.height}
              sandbox="allow-scripts"
              srcDoc={enhancedSrcDoc ?? renderedSrcDoc}
              className={
                disableIframePointer
                  ? "pointer-events-none"
                  : "pointer-events-auto"
              }
              style={{
                width: `${dims.width}px`,
                height: `${dims.height}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                border: 0,
              }}
              onLoad={() => {
                const win = iframeRef.current?.contentWindow;
                if (!win) return;
                win.postMessage(
                  {
                    type: "vk-set-mode",
                    enabled: commentMode,
                    prototypeMode,
                    forwardWheel: true,
                  },
                  "*",
                );
                if (effectiveSelectedVkIds.length > 0) {
                  win.postMessage(
                    { type: "vk-highlight-targets", vk_ids: effectiveSelectedVkIds },
                    "*",
                  );
                }
                if (previewPattern) {
                  win.postMessage(
                    {
                      type: "vk-preview-pattern",
                      patternId: previewPattern.patternId,
                      tone: previewPattern.tone,
                      css: previewPattern.css,
                    },
                    "*",
                  );
                }
              }}
            />
          )}

          {renderedSrcDoc &&
            inView &&
            isCoarsePointer &&
            !commentMode &&
            !prototypeMode &&
            !spacePanning &&
            !iframePanning && (
              <button
                type="button"
                aria-label={`Pilih atau fokus layar ${page.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPage?.(page.key);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onFocus(page.key);
                }}
                className="absolute inset-0 z-[5] bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
            )}

          {renderedSrcDoc &&
            inView &&
            !commentMode &&
            comments
              .filter((c) => c.status === "open")
              .map((comment, idx) => {
                const pos = computeScaledPinPosition(
                  comment.rect,
                  scale,
                  scaledWidth,
                  scaledHeight,
                );
                return (
                  <button
                    key={comment.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectComment?.(comment.id);
                    }}
                    aria-label={`Komentar #${idx + 1} pada ${comment.tag}`}
                    title={comment.text}
                    style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
                    className="absolute z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white/60 bg-accent text-[11px] font-bold text-accent-foreground shadow hover:scale-110 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer after:absolute after:-inset-2.5 after:content-['']"
                  >
                    {idx + 1}
                  </button>
                );
              })}
        </div>
      </div>
    </div>
  );
}
