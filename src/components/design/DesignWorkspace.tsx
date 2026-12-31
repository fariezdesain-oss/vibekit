"use client";

import { AlertTriangle, Check, Copy, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DesignCommentViewItem } from "@/components/design/CommentSidebar";
import { DesignMdView } from "@/components/design/DesignMdView";
import { DesignMediaManager } from "@/components/design/DesignMediaManager";
import { DesignTemplatePicker } from "@/components/design/DesignTemplatePicker";
import { PageFocusModal } from "@/components/design/PageFocusModal";
import { PlanEditor } from "@/components/design/PlanEditor";
import { DesignCanvasStage } from "@/components/design/workspace/DesignCanvasStage";
import { DesignReopenRevisionModal } from "@/components/design/workspace/DesignReopenRevisionModal";
import { DesignSetupEditorModal } from "@/components/design/workspace/DesignSetupEditorModal";
import { DesignStyleReferenceModal } from "@/components/design/workspace/DesignStyleReferenceModal";
import { DesignWorkspaceHeader } from "@/components/design/workspace/DesignWorkspaceHeader";
import { useDesignCanvasTransform } from "@/components/design/workspace/useDesignCanvasTransform";
import { useDesignCommentAnchor } from "@/components/design/workspace/useDesignCommentAnchor";
import { useDesignIncrementalSync } from "@/components/design/workspace/useDesignIncrementalSync";
import { useDesignSetupDraft } from "@/components/design/workspace/useDesignSetupDraft";
import { useDesignWorkspaceActions } from "@/components/design/workspace/useDesignWorkspaceActions";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button } from "@/components/ui/button";
import {
  canCompleteDesignWorkspace,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import type {
  DesignFeatureSummary,
  DesignSyncState,
} from "@/core/sync-state";
import { buildDesignSyncPrompt } from "@/design/work-context";
import {
  resolveDefaultDesignWorkspaceTab,
  resolveFrameViewportForPage,
  type CanvasTool,
  type DesignWorkspaceTab,
} from "@/design/canvas-flow";
import type { DesignFoundationSeed } from "@/design/foundations/catalog";
import type { DummyActionPayload } from "@/design/inspector-helpers";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  isCustomDesignUiStyle,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { serializeProjectToTemplatePack } from "@/design/templates/packs";
import type { DesignPageViewItem } from "@/design/types";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  subscribeSessionRecovered,
} from "@/lib/http-client";
import type {
  DesignPlatform,
  DesignProjectStatus,
  DesignTemplatePackPayload,
  DesignTokensOverride,
} from "@/lib/schemas/design";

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
  structureFeatures?: DesignFeatureSummary[];
  designSyncState?: DesignSyncState;
  initialStage?: string;
  initialLatestEventId?: number;
  initialNowMs?: number;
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
  structureFeatures = [],
  designSyncState,
  initialStage,
  initialLatestEventId,
  initialNowMs,
}: DesignWorkspaceProps) {
  const router = useRouter();
  const [tab, setTab] = useState<DesignWorkspaceTab>(() =>
    resolveDefaultDesignWorkspaceTab(status),
  );
  const [platformFilter, setPlatformFilter] = useState<"all" | "web" | "mobile">(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "approved" | "drafted" | "revising" | "planned"
  >("all");
  const [selectedPageKey, setSelectedPageKey] = useState<string | null>(null);
  const [focusedPageKey, setFocusedPageKey] = useState<string | null>(null);
  const [activeDummyAction, setActiveDummyAction] = useState<{
    pageKey: string;
    action: DummyActionPayload;
  } | null>(null);
  const [styleRefTrigger, setStyleRefTrigger] = useState<HTMLElement | null>(
    null,
  );
  const [reopenTrigger, setReopenTrigger] = useState<HTMLElement | null>(
    null,
  );
  const [copiedSyncPrompt, setCopiedSyncPrompt] = useState(false);
  const [mediaEditorOpen, setMediaEditorOpen] = useState(false);
  const [templateEditorOpen, setTemplateEditorOpen] = useState(false);
  const syncCopyTimerRef = useRef<number | null>(null);
  const styleRefOpen = styleRefTrigger !== null;
  const reopenModalOpen = reopenTrigger !== null;

  useEffect(() => {
    return () => {
      if (syncCopyTimerRef.current !== null) {
        window.clearTimeout(syncCopyTimerRef.current);
      }
    };
  }, []);

  async function handleCopySyncPrompt() {
    if (!designSyncState?.needsSync) return;
    const promptText = buildDesignSyncPrompt({
      projectId,
      status,
      syncState: designSyncState,
    });
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedSyncPrompt(true);
      if (syncCopyTimerRef.current !== null) {
        window.clearTimeout(syncCopyTimerRef.current);
      }
      syncCopyTimerRef.current = window.setTimeout(
        () => setCopiedSyncPrompt(false),
        1800,
      );
    } catch {
      setActionError(
        "Clipboard diblokir browser. Buka chat agent dan minta sinkronisasi DesignKit via get_design_context.",
      );
    }
  }

  const bridgeRef = useRef<{
    schedulePromptAnchorUpdate: () => void;
    revealAndZoomToPage: (pageKey: string) => void;
    setCanvasFullscreen: (v: boolean) => void;
    canvasFullscreen: boolean;
    clearPendingTargets: () => void;
    hasCommentSelection: boolean;
    clearCommentSelection: () => void;
  }>({
    schedulePromptAnchorUpdate: () => {},
    revealAndZoomToPage: () => {},
    setCanvasFullscreen: () => {},
    canvasFullscreen: false,
    clearPendingTargets: () => {},
    hasCommentSelection: false,
    clearCommentSelection: () => {},
  });

  const {
    busy,
    setBusy,
    actionError,
    setActionError,
    handlePageAction,
    handleDesignStatusAction,
    handleDeleteDesign,
  } = useDesignWorkspaceActions({
    projectId,
    onAfterDelete: () => {
      setFocusedPageKey(null);
      bridgeRef.current.clearPendingTargets();
      setSelectedPageKey(null);
    },
  });

  const sync = useDesignIncrementalSync({
    projectId,
    status,
    pages,
    renderedFrames,
    initialStage,
    initialLatestEventId,
    initialNowMs,
    onActionError: setActionError,
  });

  const retryNowRef = useRef(sync.retryNow);
  useEffect(() => {
    retryNowRef.current = sync.retryNow;
  }, [sync.retryNow]);

  useEffect(() => {
    return subscribeSessionRecovered(() => {
      retryNowRef.current();
      router.refresh();
    });
  }, [router]);

  const setup = useDesignSetupDraft({
    projectId,
    foundationSlug: foundationSlug ?? null,
    tokensOverride,
    uiStyle,
    foundations,
    localPages: sync.localPages,
    onSetBusy: setBusy,
    onActionError: setActionError,
  });

  const effectivePlatformFilter = platform === "both" ? platformFilter : "all";

  const visiblePages = useMemo(() => {
    return sync.localPages.filter((p) => {
      if (
        effectivePlatformFilter !== "all" &&
        resolveDesignPagePlatform(p.platform, platform) !==
          effectivePlatformFilter
      ) {
        return false;
      }
      if (statusFilter !== "all" && p.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [sync.localPages, platform, effectivePlatformFilter, statusFilter]);

  const canvasActive = tab === "canvas" && visiblePages.length > 0;

  const notifyTransformAnchor = useCallback(() => {
    bridgeRef.current.schedulePromptAnchorUpdate();
  }, []);

  const handleClearOnToolChange = useCallback((nextTool: CanvasTool) => {
    if (nextTool !== "comment") {
      bridgeRef.current.clearPendingTargets();
    }
    if (nextTool !== "select" && nextTool !== "prototype") {
      setActiveDummyAction(null);
    }
  }, []);

  const handleSetPlatformFilterAll = useCallback(() => {
    setPlatformFilter("all");
    setStatusFilter("all");
  }, []);

  const handleEscape = useCallback(() => {
    const b = bridgeRef.current;
    if (b.hasCommentSelection) {
      b.clearCommentSelection();
    }
    if (b.hasCommentSelection || activeDummyAction || selectedPageKey) {
      setActiveDummyAction(null);
      setSelectedPageKey(null);
      return;
    }
    if (b.canvasFullscreen) {
      b.setCanvasFullscreen(false);
      if (typeof document !== "undefined" && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [activeDummyAction, selectedPageKey]);

  const {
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
  } = useDesignCanvasTransform({
    platform,
    canvasActive,
    visiblePages,
    selectedPageKey,
    focusedPageKey,
    setupEditorOpen: setup.setupEditorOpen,
    styleRefOpen,
    patternEditorOpen: setup.patternEditorOpen,
    hasBlockingModal: reopenModalOpen || mediaEditorOpen || templateEditorOpen,
    onClosePatternEditor: () => setup.setPatternEditorOpen(false),
    onSetPlatformFilterAll: handleSetPlatformFilterAll,
    onClearCommentAndDummyOnToolChange: handleClearOnToolChange,
    onEscape: handleEscape,
    notifyTransformAnchor,
  });

  const handleRevealAndZoomProxy = useCallback((pageKey: string) => {
    bridgeRef.current.revealAndZoomToPage(pageKey);
  }, []);

  const {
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
    schedulePromptAnchorUpdate,
    handleSidebarSelectComment,
    handleSelectElement,
    handleSelectActiveTargetIndex,
    handleRemoveTargetVkId,
    handleUpdateTargetElement,
  } = useDesignCommentAnchor({
    platform,
    viewport,
    activeTool,
    localPages: sync.localPages,
    comments,
    selectedPageKey,
    hasActiveDummyAction: Boolean(activeDummyAction),
    canvasFullscreen,
    canvasViewportRef,
    onSelectPageKey: setSelectedPageKey,
    onRevealAndZoomToPage: handleRevealAndZoomProxy,
  });

  useEffect(() => {
    bridgeRef.current = {
      schedulePromptAnchorUpdate,
      revealAndZoomToPage,
      setCanvasFullscreen,
      canvasFullscreen,
      clearPendingTargets,
      hasCommentSelection: Boolean(pendingTargets || activeCommentId),
      clearCommentSelection: () => {
        clearPendingTargets();
        setCommentDraft("");
        setActiveCommentId(null);
      },
    };
  }, [
    activeCommentId,
    canvasFullscreen,
    clearPendingTargets,
    pendingTargets,
    revealAndZoomToPage,
    schedulePromptAnchorUpdate,
    setActiveCommentId,
    setCanvasFullscreen,
    setCommentDraft,
  ]);

  const focusedPage = focusedPageKey
    ? (sync.localPages.find((p) => p.key === focusedPageKey) ?? null)
    : null;
  const focusedPlatform = focusedPage
    ? resolveDesignPagePlatform(focusedPage.platform, platform)
    : null;

  const canComplete = canCompleteDesignWorkspace({
    status,
    pages: sync.localPages,
    openCommentCount: sync.openCommentCount,
  });
  const canEditSetup =
    (status === "planning" || status === "plan_ready") &&
    sync.localPages.every((p) => p.status === "planned");

  async function handleApplyWorkspaceTemplatePack(
    pack: DesignTemplatePackPayload,
  ): Promise<boolean> {
    setBusy(true);
    setActionError(null);
    try {
      const targetIsCustom = canEditSetup
        ? isCustomDesignUiStyle(pack.uiStyle ?? "custom")
        : isCustomDesignUiStyle(uiStyle);
      const effectiveSandboxMode = targetIsCustom
        ? (pack.sandboxMode ?? "standard")
        : "standard";
      const effectiveSandboxDeps =
        targetIsCustom && pack.sandboxDependencies
          ? pack.sandboxDependencies
          : undefined;
      const nextOverride: DesignTokensOverride = {
        ...(tokensOverride ?? {}),
        enabledPlugins: pack.enabledPlugins ?? [],
        colorMode: pack.colorMode ?? setup.activeProjectTokens.mode,
        effectLevel: pack.effectLevel ?? tokensOverride?.effectLevel,
        radiusPreset: pack.radiusPreset ?? tokensOverride?.radiusPreset,
        typography: pack.typography ?? undefined,
        sharedCss: pack.sharedCss ?? undefined,
        templatePackId: pack.slug ?? undefined,
        sandboxMode: effectiveSandboxMode,
        sandboxDependencies: effectiveSandboxDeps,
        ...(!pack.foundationSlug && pack.customPalette
          ? { customPalette: pack.customPalette }
          : {}),
      };
      const payload: Record<string, unknown> = {
        tokens_override: nextOverride,
        clear_tokens: {
          customPalette: Boolean(pack.foundationSlug) || !pack.customPalette,
          typography: !pack.typography,
          sharedCss: !pack.sharedCss,
          sandboxDependencies: !effectiveSandboxDeps,
        },
      };
      if (canEditSetup) {
        payload.foundation_slug = pack.foundationSlug ?? null;
        payload.ui_style = pack.uiStyle ?? "custom";
        if (pack.userBrief !== undefined) {
          payload.user_brief = pack.userBrief;
        }
      }
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menerapkan Template Pack ke proyek."),
        );
        return false;
      }
      setTemplateEditorOpen(false);
      router.refresh();
      return true;
    } catch (err) {
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Koneksi terganggu saat menerapkan Template Pack.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleDetachWorkspaceTemplatePack(): Promise<boolean> {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tokens_override: {
              enabledPlugins: [],
              sandboxMode: "standard",
            },
            clear_tokens: {
              templatePackId: true,
              customPalette: true,
              typography: true,
              sharedCss: true,
              enabledPlugins: true,
              sandboxDependencies: true,
            },
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal mencopot Template Pack dari proyek."),
        );
        return false;
      }
      setTemplateEditorOpen(false);
      router.refresh();
      return true;
    } catch (err) {
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Koneksi terganggu saat mencopot Template Pack.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 sm:gap-5 px-2.5 py-2.5 sm:px-4 sm:py-5">
      <WaitingAgentBanner
        projectId={projectId}
        status={sync.turnState.bannerStatus}
        statusLabel={sync.turnState.statusLabel}
        title={
          sync.progressHealth.activePageKey &&
          sync.progressHealth.level === "active" &&
          sync.progressHealth.message
            ? sync.progressHealth.message
            : sync.turnState.title
        }
        description={`Platform: ${platform === "both" ? "WEB + MOBILE" : platform.toUpperCase()} · Palet: ${foundationName}${uiStyleName ? ` · Gaya: ${uiStyleName}` : ""}${setup.isCustomStyle ? "" : ` · Latar: ${setup.activeProjectPattern.label}`}`}
        showPrompt={sync.turnState.showPrompt}
        promptText={sync.turnState.promptText}
        isDisconnected={sync.isDisconnected}
        connectionState={sync.connectionState}
        onRetryNow={sync.retryNow}
        stallNotice={sync.bannerStallNotice}
      />

      <div className="flex flex-col gap-2.5 sm:gap-4">
        <DesignWorkspaceHeader
          projectId={projectId}
          platform={platform}
          effectivePlatformFilter={effectivePlatformFilter}
          status={status}
          tab={tab}
          pageCount={sync.localPages.length}
          viewport={viewport}
          busy={busy}
          canEditSetup={canEditSetup}
          canComplete={canComplete}
          isCustomStyle={setup.isCustomStyle}
          styleRefOpen={styleRefOpen}
          setupEditorOpen={setup.setupEditorOpen}
          patternEditorOpen={setup.patternEditorOpen}
          mediaEditorOpen={mediaEditorOpen}
          templateEditorOpen={templateEditorOpen}
          onSelectTab={setTab}
          onChangeViewport={setViewport}
          onOpenStyleRef={(triggerEl) => setStyleRefTrigger(triggerEl)}
          onToggleSetupEditor={() => {
            setup.syncSetupDraftToSaved();
            setup.setPatternEditorOpen(false);
            setMediaEditorOpen(false);
            setTemplateEditorOpen(false);
            setup.setSetupEditorOpen((prev) => !prev);
          }}
          onTogglePatternEditor={() => {
            setup.syncSetupDraftToSaved();
            setup.setSetupEditorOpen(false);
            setMediaEditorOpen(false);
            setTemplateEditorOpen(false);
            setup.setPatternEditorOpen((prev) => !prev);
          }}
          onToggleMediaEditor={() => {
            setup.setSetupEditorOpen(false);
            setup.setPatternEditorOpen(false);
            setTemplateEditorOpen(false);
            setMediaEditorOpen((prev) => !prev);
          }}
          onToggleTemplateEditor={() => {
            setup.setSetupEditorOpen(false);
            setup.setPatternEditorOpen(false);
            setMediaEditorOpen(false);
            setTemplateEditorOpen((prev) => !prev);
          }}
          onReopenDesign={(triggerEl) => {
            setActionError(null);
            setReopenTrigger(triggerEl);
          }}
          onCompleteDesign={() => void handleDesignStatusAction("complete")}
          onDeleteDesign={() => void handleDeleteDesign()}
        />

        {actionError && (
          <p role="alert" className="text-xs text-danger">
            {actionError}
          </p>
        )}

        {designSyncState?.needsSync && (
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-[10px] sm:rounded-[12px] border border-warning/40 bg-warning/10 px-3 py-2 sm:px-4 sm:py-3 text-[11px] sm:text-xs">
            <div className="flex items-start gap-2 sm:gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">
                  Struktur atau PRD diperbarui setelah desain dibuat
                </p>
                <p className="text-muted">
                  {[
                    designSyncState.structureChangedSinceDesign
                      ? "Struktur Fitur diubah."
                      : null,
                    designSyncState.prdChangedSinceDesign
                      ? "PRD diperbarui."
                      : null,
                    designSyncState.uncoveredPhase1Features.length > 0
                      ? `${designSyncState.uncoveredPhase1Features.length} fitur Fase 1 belum punya halaman (${designSyncState.uncoveredPhase1Features.map((f) => f.title).join(", ")}).`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" ")}{" "}
                  Salin prompt agar agent meninjau perubahan lewat{" "}
                  <code className="font-mono">get_design_context</code>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Button
                type="button"
                variant="secondary"
                size="compact"
                onClick={() => void handleCopySyncPrompt()}
              >
                {copiedSyncPrompt ? (
                  <>
                    <Check
                      className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success"
                      aria-hidden="true"
                    />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy
                      className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                      aria-hidden="true"
                    />
                    Salin prompt sinkronisasi
                  </>
                )}
              </Button>
              {status === "done" && (
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  disabled={busy}
                  onClick={(e) => {
                    setActionError(null);
                    setReopenTrigger(e.currentTarget);
                  }}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Pilih halaman revisi
                </Button>
              )}
            </div>
          </div>
        )}

        {mediaEditorOpen ? (
          <DesignMediaManager projectId={projectId} />
        ) : null}

        {templateEditorOpen ? (
          <DesignTemplatePicker
            activePackSlug={tokensOverride?.templatePackId ?? null}
            disabled={busy}
            canExportCurrent
            onApplyPack={(pack) => handleApplyWorkspaceTemplatePack(pack)}
            onDetachPack={() => handleDetachWorkspaceTemplatePack()}
            onBuildCurrentPackPayload={(name) =>
              serializeProjectToTemplatePack({
                name,
                platform,
                foundationSlug,
                uiStyle,
                customPalette: tokensOverride?.customPalette ?? null,
                typography: tokensOverride?.typography ?? null,
                sharedCss: tokensOverride?.sharedCss ?? null,
                enabledPlugins: tokensOverride?.enabledPlugins ?? [],
                effectLevel: tokensOverride?.effectLevel,
                radiusPreset: tokensOverride?.radiusPreset,
                colorMode: setup.activeProjectTokens.mode,
                sandboxMode: tokensOverride?.sandboxMode,
                sandboxDependencies: tokensOverride?.sandboxDependencies ?? null,
              })
            }
          />
        ) : null}

        {(setup.patternEditorOpen && !canEditSetup) ||
        (setup.setupEditorOpen && canEditSetup) ? (
          <DesignSetupEditorModal
            mode={setup.setupEditorOpen && canEditSetup ? "setup" : "theme"}
            platform={platform}
            uiStyle={uiStyle}
            foundations={foundations}
            tokensOverride={tokensOverride}
            catalogFontsHref={setup.catalogFontsHref}
            busy={busy}
            overriddenPageCount={setup.overriddenPageCount}
            draftFoundationSlug={setup.draftFoundationSlug}
            draftUiStyle={setup.draftUiStyle}
            draftBackgroundPatternId={setup.draftPattern.id}
            draftBackgroundPatternTone={setup.draftBackgroundPatternTone}
            draftPatternCombo={setup.draftPatternCombo}
            draftColorMode={setup.draftColorMode}
            draftEnabledPlugins={setup.draftEnabledPlugins}
            draftSandboxMode={setup.draftSandboxMode}
            draftSandboxDepsText={setup.draftSandboxDepsText}
            draftFoundation={setup.draftFoundation}
            draftPreviewTokens={setup.draftPreviewTokens}
            isDraftCustomStyle={setup.isDraftCustomStyle}
            onChangeDraftFoundationSlug={setup.setDraftFoundationSlug}
            onSelectDraftStyle={setup.handleSelectDraftStyle}
            onChangeDraftBackgroundPattern={setup.setDraftBackgroundPattern}
            onChangeDraftBackgroundPatternTone={
              setup.setDraftBackgroundPatternTone
            }
            onChangeDraftPatternCombo={setup.setDraftPatternCombo}
            onChangeDraftColorMode={setup.setDraftColorMode}
            onChangeDraftEnabledPlugins={setup.setDraftEnabledPlugins}
            onChangeDraftSandboxMode={setup.setDraftSandboxMode}
            onChangeDraftSandboxDepsText={setup.setDraftSandboxDepsText}
            onCancel={() => {
              setup.syncSetupDraftToSaved();
              setup.setPatternEditorOpen(false);
              setup.setSetupEditorOpen(false);
            }}
            onSave={() => {
              if (setup.setupEditorOpen && canEditSetup) {
                void setup.handleSaveSetupUpdate();
              } else {
                void setup.handleSaveThemeUpdate();
              }
            }}
          />
        ) : null}

        {tab === "plan" && (
          <div className="pt-1">
            <PlanEditor
              projectId={projectId}
              projectPlatform={platform}
              pages={sync.localPages}
              structureFeatures={structureFeatures}
              canApprove={status === "plan_ready"}
              canEdit={
                (status === "planning" || status === "plan_ready") &&
                sync.localPages.length > 0 &&
                sync.localPages.every((p) => p.status === "planned")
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

        {tab === "canvas" && (
          <DesignCanvasStage
            projectId={projectId}
            platform={platform}
            status={status}
            tokensOverride={tokensOverride}
            localPages={sync.localPages}
            visiblePages={visiblePages}
            localRenderedFrames={sync.localRenderedFrames}
            loadingFrameKeys={sync.loadingFrameKeys}
            failedFrameKeys={sync.failedFrameKeys}
            onRequestFrameHtml={sync.ensureFrameLoaded}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            comments={comments}
            openCommentCount={sync.openCommentCount}
            connectionState={sync.connectionState}
            progressHealth={sync.progressHealth}
            activeClaimElapsedLabel={sync.activeClaimElapsedLabel}
            releasingClaim={sync.releasingClaim}
            effectivePlatformFilter={effectivePlatformFilter}
            viewport={viewport}
            activeTool={activeTool}
            spacePanning={spacePanning}
            iframePanning={iframePanning}
            canvasFullscreen={canvasFullscreen}
            selectedPageKey={selectedPageKey}
            activeDummyAction={activeDummyAction}
            pendingTargets={pendingTargets}
            selectionLimitNotice={selectionLimitNotice}
            activeCommentId={activeCommentId}
            activeComment={activeComment}
            selectedPage={selectedPage}
            showPromptBar={showPromptBar}
            commentFilter={commentFilter}
            commentDraft={commentDraft}
            commentsMinimized={commentsMinimized}
            promptAnchor={promptAnchor}
            liveProjectPatternPreview={setup.liveProjectPatternPreview}
            canvasStageRef={canvasStageRef}
            canvasViewportRef={canvasViewportRef}
            transformRef={transformRef}
            panStartPosRef={panStartPosRef}
            justPannedUntilRef={justPannedUntilRef}
            popoverRef={popoverRef}
            onPlatformFilterChange={setPlatformFilter}
            onSelectedPageKeyChange={setSelectedPageKey}
            onActiveToolChange={setActiveTool}
            onActiveDummyActionChange={setActiveDummyAction}
            onRetryNow={sync.retryNow}
            onRouterRefresh={() => router.refresh()}
            onReleaseClaim={sync.handleReleaseClaim}
            onSelectTool={handleSelectTool}
            onFitAll={handleFitAll}
            onZoomToPage={handleZoomToPage}
            onRevealAndZoomToPage={revealAndZoomToPage}
            onToggleFullscreen={toggleCanvasFullscreen}
            onCancelSmoothWheel={cancelSmoothWheel}
            onSchedulePromptAnchorUpdate={schedulePromptAnchorUpdate}
            onEscape={handleEscape}
            onSetSelectionState={setSelectionState}
            onClearPendingTargets={clearPendingTargets}
            onCommentDraftChange={setCommentDraft}
            onActiveCommentIdChange={setActiveCommentId}
            onCommentFilterChange={setCommentFilter}
            onCommentsMinimizedChange={setCommentsMinimized}
            onSidebarSelectComment={handleSidebarSelectComment}
            onSelectElement={handleSelectElement}
            onSelectActiveTargetIndex={handleSelectActiveTargetIndex}
            onRemoveTargetVkId={handleRemoveTargetVkId}
            onUpdateTargetElement={handleUpdateTargetElement}
            onMarkOpeningFileDialog={markOpeningFileDialog}
            onIframeWheel={handleIframeWheel}
            onIframePan={handleIframePan}
            onIframeKeydown={handleIframeKeydown}
            onIframeKeyup={handleIframeKeyup}
            onApprovePage={(k) => handlePageAction(k, "approve")}
            onRequestRevisionPage={(k) => handlePageAction(k, "request-revision")}
            onFocusPage={(k) => {
              setActionError(null);
              setFocusedPageKey(k);
            }}
          />
        )}
      </div>

      <DesignStyleReferenceModal
        open={styleRefOpen}
        uiStyle={uiStyle}
        uiStyleName={uiStyleName}
        foundationName={foundationName}
        isCustomStyle={setup.isCustomStyle}
        activeProjectFoundation={setup.activeProjectFoundation}
        activeProjectTokens={setup.activeProjectTokens}
        activeProjectPatternId={setup.activeProjectPattern.id}
        platform={platform}
        tokensOverride={tokensOverride}
        returnFocusTo={styleRefTrigger}
        onClose={() => setStyleRefTrigger(null)}
      />

      <DesignReopenRevisionModal
        open={reopenModalOpen}
        pages={sync.localPages}
        projectPlatform={platform}
        busy={busy}
        error={actionError}
        returnFocusTo={reopenTrigger}
        onClose={() => {
          setActionError(null);
          setReopenTrigger(null);
        }}
        onConfirm={async (payload) => {
          const ok = await handleDesignStatusAction("reopen", payload);
          if (ok) {
            setReopenTrigger(null);
            setTab("canvas");
          }
          return ok;
        }}
      />

      {focusedPage && focusedPlatform && (
        <PageFocusModal
          key={focusedPage.key}
          projectId={projectId}
          page={focusedPage}
          pages={sync.localPages}
          initialRenderedHtml={sync.localRenderedFrames[focusedPage.key] ?? null}
          platform={focusedPlatform}
          viewport={resolveFrameViewportForPage(focusedPlatform, viewport)}
          actionError={actionError}
          uiStyle={uiStyle}
          defaultBackgroundPattern={setup.activeProjectPattern.id}
          defaultBackgroundPatternTone={
            tokensOverride?.backgroundPatternTone ?? "neutral"
          }
          colorMode={setup.activeProjectTokens.mode}
          patternCombo={tokensOverride?.backgroundPatternCombo ?? []}
          pagePatternOverride={
            tokensOverride?.pageBackgroundPatterns?.[focusedPage.key] ?? null
          }
          onChangePagePatternOverride={(next) =>
            setup.handleSavePagePatternOverride(focusedPage.key, next)
          }
          onSwitchPage={(k) => {
            setFocusedPageKey(k);
            setSelectedPageKey(k);
          }}
          onApprove={(k) => handlePageAction(k, "approve")}
          onRequestRevision={(k) => handlePageAction(k, "request-revision")}
          enabledPlugins={tokensOverride?.enabledPlugins ?? []}
          sandboxMode={tokensOverride?.sandboxMode ?? "standard"}
          onClose={() => {
            setActionError(null);
            setFocusedPageKey(null);
          }}
        />
      )}

      <p className="text-[11px] text-muted">
        Catatan sinkronisasi: Pratinjau DesignKit berupa HTML statis sebagai
        acuan struktur, teks, urutan bagian, warna, font, dan jarak (token{" "}
        <code className="font-mono">DESIGN.md</code>). Implementasi nyata di
        framework proyek
        {platform === "mobile" || platform === "both"
          ? " (terutama Mobile native)"
          : ""}{" "}
        dapat memiliki penyesuaian perilaku kecil. Periksa hasil tiap halaman.
      </p>
    </main>
  );
}
