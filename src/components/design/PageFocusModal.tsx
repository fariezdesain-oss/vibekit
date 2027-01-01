"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Download,
  ExternalLink,
  History,
  Info,
  MousePointerClick,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEVICE_DIMENSIONS,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import { PagePatternOverrideControl } from "@/components/design/PagePatternOverrideControl";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import { useDesignPluginsState } from "@/components/design/use-design-plugins";
import { useMotionRuntimeState } from "@/components/design/use-motion-runtime-url";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  STYLE_CONFORMANCE_RULE_RANGE_LABEL,
  buildDeleteVersionConfirmMessage,
  formatSurfaceModeBadgeLabel,
  getDesignPageStatusLabel,
  summarizeLintIssues,
  summarizeStyleConformance,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import {
  buildDummyActionPreviewEntries,
  resolveDummyTargetPage,
  vkActionMessageSchema,
  vkKeydownMessageSchema,
  type DummyActionPayload,
} from "@/design/inspector-helpers";
import { injectMotionRuntimeIntoSrcDoc } from "@/design/motion-inject";
import { injectPluginRuntimesIntoSrcDoc } from "@/design/plugin-inject";
import type { DesignPluginId } from "@/design/plugins/registry";
import {
  isCustomDesignUiStyle,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { formatDateTimeId } from "@/lib/format-date";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  DEFAULT_POLL_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignSandboxMode,
} from "@/lib/schemas/design";

interface VersionItem {
  id: string;
  version: number;
  summary: string;
  createdAt: string;
  lint: DesignPageViewItem["lint"];
}

interface PageVersionResponse {
  html: string;
  renderedHtml: string | null;
  hasSandboxCode?: boolean;
  sandboxError?: string | null;
  version: number;
  lint: DesignPageViewItem["lint"];
  versions: VersionItem[];
}

interface PageFocusModalProps {
  projectId: string;
  page: DesignPageViewItem;
  pages?: DesignPageViewItem[];
  initialRenderedHtml: string | null;
  platform: DesignPlatform;
  viewport: DeviceViewportKey;
  actionError: string | null;
  uiStyle?: DesignUiStyleSelection;
  defaultBackgroundPattern?: string;
  defaultBackgroundPatternTone?: DesignBackgroundPatternTone;
  colorMode?: DesignColorMode;
  patternCombo?: readonly DesignPagePatternEntry[];
  pagePatternOverride?: DesignPagePatternEntry | null;
  onChangePagePatternOverride?: (
    next: DesignPagePatternEntry | null,
  ) => Promise<boolean> | boolean;
  onSwitchPage?: (pageKey: string) => void;
  onApprove: (pageKey: string) => Promise<boolean>;
  onRequestRevision: (pageKey: string) => Promise<boolean>;
  onClose: () => void;
  enabledPlugins?: readonly DesignPluginId[];
  sandboxMode?: DesignSandboxMode;
}

export function PageFocusModal({
  projectId,
  page,
  pages = [],
  initialRenderedHtml,
  platform,
  viewport,
  actionError,
  uiStyle,
  defaultBackgroundPattern = "none",
  defaultBackgroundPatternTone = "neutral",
  colorMode = "light",
  patternCombo = [],
  pagePatternOverride = null,
  onChangePagePatternOverride,
  onSwitchPage,
  onApprove,
  onRequestRevision,
  onClose,
  enabledPlugins = [],
  sandboxMode = "standard",
}: PageFocusModalProps) {
  const queryClient = useQueryClient();
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [sandboxLive, setSandboxLive] = useState<boolean>(
    () => sandboxMode === "open_sandbox" && Boolean(page.hasSandboxCode),
  );
  const [splitDesktopMobile, setSplitDesktopMobile] = useState(false);
  const [prevPageKey, setPrevPageKey] = useState(page.key);
  const [patternMutatedLocally, setPatternMutatedLocally] = useState(false);
  const [prevInitialRenderedHtml, setPrevInitialRenderedHtml] =
    useState(initialRenderedHtml);
  const [actionBusy, setActionBusy] = useState(false);

  if (page.key !== prevPageKey) {
    setPrevPageKey(page.key);
    setSplitDesktopMobile(false);
  }
  if (initialRenderedHtml !== prevInitialRenderedHtml) {
    setPrevInitialRenderedHtml(initialRenderedHtml);
    setPatternMutatedLocally(false);
  }
  const [patternSaving, setPatternSaving] = useState<boolean>(false);
  const [versionClearing, setVersionClearing] = useState(false);
  const [versionActionError, setVersionActionError] = useState<string | null>(null);
  const [focusDummyAction, setFocusDummyAction] =
    useState<DummyActionPayload | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusIframeRef = useRef<HTMLIFrameElement | null>(null);
  const mobileFocusIframeRef = useRef<HTMLIFrameElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const requestedVersion =
    selectedVersion !== null && selectedVersion !== page.version
      ? selectedVersion
      : null;

  const canRequestLiveSandbox =
    sandboxMode === "open_sandbox" &&
    (requestedVersion !== null || Boolean(page.hasSandboxCode));

  const versionQuery = useQuery<PageVersionResponse>({
    queryKey: [
      "designkit-page-version",
      projectId,
      page.key,
      requestedVersion ?? "latest",
      requestedVersion === null ? page.version : requestedVersion,
      defaultBackgroundPattern,
      defaultBackgroundPatternTone,
      pagePatternOverride?.pattern ?? null,
      pagePatternOverride?.tone ?? null,
      sandboxLive && canRequestLiveSandbox ? "sandbox-live" : "snapshot",
    ],
    retry: (failureCount, err) => {
      if (err instanceof AppFetchError && err.kind === "unauthorized") {
        return false;
      }
      return failureCount < 1;
    },
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (requestedVersion !== null && requestedVersion > 0) {
        searchParams.set("version", String(requestedVersion));
      }
      if (sandboxLive && canRequestLiveSandbox) {
        searchParams.set("sandboxLive", "1");
      }
      const qs = searchParams.toString();
      const query = qs ? `?${qs}` : "";
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}/pages/${page.key}${query}`,
        { cache: "no-store" },
        DEFAULT_POLL_TIMEOUT_MS,
      );
      if (res.status === 401) {
        throw new AppFetchError(
          "unauthorized",
          "Sesi login Anda telah berakhir. Silakan masuk kembali.",
          { status: 401 },
        );
      }
      if (!res.ok) {
        throw new Error("Gagal memuat riwayat versi halaman desain.");
      }
      const data = await readJsonSafe<PageVersionResponse>(res);
      if (!data) {
        throw new Error("Respons versi halaman desain tidak valid.");
      }
      return data;
    },
  });

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    function handleKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (ev.key === "Tab") {
        trapDialogTabKey(dialogRef.current, ev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    function handleFocusMessage(event: MessageEvent) {
      const desktopWin = focusIframeRef.current?.contentWindow;
      const mobileWin = mobileFocusIframeRef.current?.contentWindow;
      if (
        (!desktopWin || event.source !== desktopWin) &&
        (!mobileWin || event.source !== mobileWin)
      ) {
        return;
      }
      const parsed = vkActionMessageSchema.safeParse(event.data);
      if (parsed.success) {
        setFocusDummyAction(parsed.data);
        return;
      }
      const keydownParsed = vkKeydownMessageSchema.safeParse(event.data);
      if (keydownParsed.success && keydownParsed.data.key === "Escape") {
        onCloseRef.current();
      }
    }
    window.addEventListener("message", handleFocusMessage);
    return () => window.removeEventListener("message", handleFocusMessage);
  }, []);

  const versions = versionQuery.data?.versions ?? [];
  const activeVersion =
    versionQuery.data?.version ?? requestedVersion ?? page.version;
  const activeLint = versionQuery.data?.lint ?? page.lint;
  const { code: motionRuntimeCode, ready: motionRuntimeReady } =
    useMotionRuntimeState();
  const { codeMap: pluginCodeMap, ready: pluginsReady } =
    useDesignPluginsState(enabledPlugins);
  const effectiveHasSandbox =
    requestedVersion === null
      ? (versionQuery.data?.hasSandboxCode ?? Boolean(page.hasSandboxCode))
      : Boolean(versionQuery.data?.hasSandboxCode);
  const isShowingLiveSandbox =
    sandboxLive && effectiveHasSandbox && sandboxMode === "open_sandbox";
  const activeRenderedHtml =
    requestedVersion === null &&
    !patternMutatedLocally &&
    !isShowingLiveSandbox
      ? (versionQuery.data?.renderedHtml ?? initialRenderedHtml ?? null)
      : (versionQuery.data?.renderedHtml ?? null);
  const enhancedRenderedHtml = useMemo(() => {
    if (!activeRenderedHtml) return null;
    if (isShowingLiveSandbox) {
      return activeRenderedHtml;
    }
    const withMotion = injectMotionRuntimeIntoSrcDoc(
      activeRenderedHtml,
      motionRuntimeCode,
    );
    return injectPluginRuntimesIntoSrcDoc(withMotion, pluginCodeMap);
  }, [activeRenderedHtml, isShowingLiveSandbox, motionRuntimeCode, pluginCodeMap]);

  const dims = DEVICE_DIMENSIONS[viewport];
  const lintSummary = summarizeLintIssues(activeLint);
  const styleConformance = summarizeStyleConformance(activeLint);

  async function runAction(kind: "approve" | "request-revision") {
    setActionBusy(true);
    try {
      const ok =
        kind === "approve"
          ? await onApprove(page.key)
          : await onRequestRevision(page.key);
      if (ok) {
        onCloseRef.current();
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleChangePagePattern(
    next: DesignPagePatternEntry | null,
  ): Promise<void> {
    if (!onChangePagePatternOverride || patternSaving) return;
    setPatternSaving(true);
    try {
      const ok = await onChangePagePatternOverride(next);
      if (ok) {
        setPatternMutatedLocally(true);
        await queryClient.invalidateQueries({
          queryKey: ["designkit-page-version", projectId, page.key],
        });
      }
    } finally {
      setPatternSaving(false);
    }
  }

  async function handleClearVersions(
    versionId?: string,
    versionNumber?: number,
  ) {
    const confirmed = window.confirm(
      buildDeleteVersionConfirmMessage({
        pageTitle: page.title,
        versionNumber,
        totalVersions: versions.length,
      }),
    );
    if (!confirmed) return;

    setVersionActionError(null);
    setVersionClearing(true);
    try {
      const query = versionId ? `?versionId=${versionId}` : "";
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}/pages/${page.key}${query}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setVersionActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus riwayat versi desain."),
        );
        return;
      }
      if (!versionId || versionNumber === selectedVersion) {
        setSelectedVersion(null);
      }
      await queryClient.invalidateQueries({
        queryKey: ["designkit-page-version", projectId, page.key],
      });
    } catch (err) {
      setVersionActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setVersionClearing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-modal-title"
        className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-[14px] border border-border bg-surface shadow-2xl"
      >
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-border px-3 py-2 sm:px-5 sm:py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2
                id="focus-modal-title"
                className="text-sm sm:text-base font-bold text-foreground truncate"
              >
                {page.title}
              </h2>
              <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10.5px] sm:text-xs text-foreground">
                {page.route}
              </code>
              <Badge
                variant={
                  page.status === "approved"
                    ? "success"
                    : page.status === "revising"
                      ? "warning"
                      : "neutral"
                }
                className="text-foreground"
              >
                {getDesignPageStatusLabel(page.status)}
              </Badge>
              <Badge variant="neutral" className="text-foreground">
                v{activeVersion}
              </Badge>
              {!isCustomDesignUiStyle(uiStyle) && page.status !== "planned" && (
                <Badge
                  variant={styleConformance.ok ? "success" : "warning"}
                  className="text-foreground"
                >
                  {styleConformance.ok
                    ? "Sesuai Style Kit"
                    : `Style Kit: ${styleConformance.issues.length} catatan`}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-[11px] sm:text-xs text-muted line-clamp-1 sm:line-clamp-none">{page.purpose}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {effectiveHasSandbox && sandboxMode === "open_sandbox" && (
                <div
                  role="group"
                  aria-label="Mode Pratinjau Open Sandbox"
                  className="inline-flex items-center rounded-[8px] border border-border bg-background p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={sandboxLive}
                    onClick={() => setSandboxLive(true)}
                    className={`inline-flex min-h-[44px] sm:min-h-[26px] items-center rounded-[6px] px-2.5 text-[11px] font-medium cursor-pointer transition-colors ${
                      sandboxLive
                        ? "bg-accent text-accent-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    Live Sandbox
                  </button>
                  <button
                    type="button"
                    aria-pressed={!sandboxLive}
                    onClick={() => setSandboxLive(false)}
                    className={`inline-flex min-h-[44px] sm:min-h-[26px] items-center rounded-[6px] px-2.5 text-[11px] font-medium cursor-pointer transition-colors ${
                      !sandboxLive
                        ? "bg-accent text-accent-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    HTML Snapshot
                  </button>
                </div>
              )}

            {platform !== "mobile" && (
              <button
                type="button"
                aria-pressed={splitDesktopMobile}
                onClick={() => setSplitDesktopMobile((prev) => !prev)}
                className={`hidden xl:inline-flex h-7 items-center gap-1.5 rounded-[7px] border px-2 text-[11px] font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-accent transition-colors ${
                  splitDesktopMobile
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-surface-elevated text-foreground hover:border-accent/50"
                }`}
                title="Tampilkan pratinjau Desktop dan Mobile berdampingan"
              >
                <Columns2 className="h-3 w-3" aria-hidden="true" />
                Split Desktop + Mobile
              </button>
            )}

            <a
              href={`/api/designkit/projects/${projectId}/export/${page.key}.html`}
              download={`${page.key}.html`}
              className="inline-flex h-8 sm:h-7 items-center gap-1 rounded-[7px] border border-border bg-surface-elevated px-2 text-[11px] font-medium text-foreground hover:border-accent/50"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              Unduh HTML
            </a>

            {page.status !== "planned" && page.status !== "approved" && (
              <Button
                variant="primary"
                size="compact"
                disabled={actionBusy || page.openComments > 0}
                title={
                  page.openComments > 0
                    ? "Selesaikan semua komentar terbuka terlebih dahulu sebelum menyetujui halaman."
                    : undefined
                }
                onClick={() => void runAction("approve")}
              >
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Setujui
              </Button>
            )}
            {page.status === "approved" && (
              <Button
                variant="secondary"
                size="compact"
                disabled={actionBusy}
                onClick={() => void runAction("request-revision")}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Minta revisi
              </Button>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => onCloseRef.current()}
              aria-label="Tutup mode fokus"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-9 sm:min-w-9 shrink-0 items-center justify-center rounded-[8px] sm:rounded-[10px] text-foreground hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {actionError && (
          <div
            role="alert"
            className="shrink-0 border-b border-danger/40 bg-danger/10 px-3 sm:px-5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-foreground"
          >
            {actionError}
          </div>
        )}

        <div className="flex flex-1 flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden">
          <div className="min-h-[260px] sm:min-h-[300px] flex-1 overflow-auto overscroll-contain bg-background p-3 sm:p-6">
            {!activeRenderedHtml ? (
              <div className="flex h-72 items-center justify-center rounded-[12px] border border-dashed border-border p-6 text-center text-sm text-muted">
                {versionQuery.isLoading ? (
                  "Memuat pratinjau versi halaman..."
                ) : versionQuery.isError ? (
                  <div className="space-y-2">
                    <p className="text-foreground">
                      Gagal memuat pratinjau versi halaman desain.
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="min-h-[44px] sm:min-h-8"
                      onClick={() => void versionQuery.refetch()}
                    >
                      Coba lagi
                    </Button>
                  </div>
                ) : (
                  "Halaman ini masih berstatus direncanakan dan belum memiliki HTML dari agent."
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {focusDummyAction && (() => {
                  const resolved = resolveDummyTargetPage(
                    focusDummyAction,
                    pages,
                    page.key,
                  );
                  const dummyEntries =
                    buildDummyActionPreviewEntries(focusDummyAction);
                  return (
                    <div
                      role="status"
                      className="sticky top-0 z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-[10px] border border-accent/50 bg-surface px-3.5 py-2.5 text-xs shadow-sm"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="flex items-center gap-1.5 font-semibold text-foreground">
                          <MousePointerClick
                            className="h-3.5 w-3.5 text-accent shrink-0"
                            aria-hidden="true"
                          />
                          Simulasi Tombol: &ldquo;{focusDummyAction.label}&rdquo;
                        </p>
                        <p className="text-[11px] text-accent">
                          {resolved.routeSummary}
                        </p>
                        <p className="text-[11px] text-muted truncate">
                          Data dummy:{" "}
                          {dummyEntries
                            .map((d) => `${d.label}: ${d.value}`)
                            .join(" · ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {resolved.targetPage && onSwitchPage && (
                          <Button
                            size="xs"
                            variant="primary"
                            className="min-h-[44px] sm:min-h-7"
                            onClick={() => onSwitchPage(resolved.targetPage!.key)}
                          >
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            Buka Halaman Tujuan
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setFocusDummyAction(null)}
                          aria-label="Tutup simulasi tombol"
                          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-7 sm:min-w-7 items-center justify-center rounded text-muted hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
                {splitDesktopMobile && platform !== "mobile" ? (
                  (() => {
                    const desktopDims = DEVICE_DIMENSIONS.desktop;
                    return (
                  <div className="mx-auto flex min-w-max items-start justify-center gap-4">
                    <div className="overflow-hidden rounded-[12px] border border-border bg-surface shadow">
                      <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-3 py-1 text-[10px] font-mono text-foreground">
                        <span>Desktop</span>
                        <span>{desktopDims.width}px</span>
                      </div>
                      {versionQuery.data?.sandboxError && (
                        <div
                          role="alert"
                          className="border-b border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground"
                        >
                          Gagal menjalankan Live Sandbox: {versionQuery.data.sandboxError}
                        </div>
                      )}
                      {!motionRuntimeReady ||
                      (!isShowingLiveSandbox &&
                        enabledPlugins.length > 0 &&
                        !pluginsReady) ? (
                        <div
                          className="flex items-center justify-center p-4 text-center text-xs text-muted"
                          style={{
                            width: `${desktopDims.width}px`,
                            height: `${desktopDims.height}px`,
                            maxWidth: "100%",
                          }}
                        >
                          Menyiapkan pratinjau...
                        </div>
                      ) : (
                        <iframe
                          ref={focusIframeRef}
                          title={`Mode fokus ${page.title}`}
                          sandbox="allow-scripts"
                          srcDoc={enhancedRenderedHtml ?? activeRenderedHtml}
                          width={desktopDims.width}
                          height={desktopDims.height}
                          onLoad={() => {
                            focusIframeRef.current?.contentWindow?.postMessage(
                              {
                                type: "vk-set-mode",
                                enabled: false,
                                prototypeMode: true,
                                forwardWheel: false,
                              },
                              "*",
                            );
                          }}
                          style={{
                            width: `${desktopDims.width}px`,
                            height: `${desktopDims.height}px`,
                            border: 0,
                          }}
                        />
                      )}
                    </div>

                    <div className="overflow-hidden rounded-[12px] border border-border bg-surface shadow">
                      <div className="flex items-center justify-between bg-black/80 px-3 py-1 text-[10px] font-mono text-white">
                        <span>Mobile · 390px</span>
                        <span>09:41 · 5G</span>
                      </div>
                      {!motionRuntimeReady ||
                      (!isShowingLiveSandbox &&
                        enabledPlugins.length > 0 &&
                        !pluginsReady) ? (
                        <div
                          className="flex items-center justify-center p-4 text-center text-xs text-muted"
                          style={{
                            width: "390px",
                            height: `${Math.min(desktopDims.height, 844)}px`,
                          }}
                        >
                          Menyiapkan pratinjau mobile...
                        </div>
                      ) : (
                        <iframe
                          ref={mobileFocusIframeRef}
                          title={`Mode fokus mobile ${page.title}`}
                          sandbox="allow-scripts"
                          srcDoc={enhancedRenderedHtml ?? activeRenderedHtml}
                          width={390}
                          height={Math.min(desktopDims.height, 844)}
                          onLoad={() => {
                            mobileFocusIframeRef.current?.contentWindow?.postMessage(
                              {
                                type: "vk-set-mode",
                                enabled: false,
                                prototypeMode: true,
                                forwardWheel: false,
                              },
                              "*",
                            );
                          }}
                          style={{
                            width: "390px",
                            height: `${Math.min(desktopDims.height, 844)}px`,
                            border: 0,
                          }}
                        />
                      )}
                    </div>
                  </div>
                    );
                  })()
                ) : (
                  <div className="mx-auto w-fit max-w-full overflow-auto rounded-[12px] border border-border bg-surface shadow">
                    {versionQuery.data?.sandboxError && (
                      <div
                        role="alert"
                        className="border-b border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground"
                      >
                        Gagal menjalankan Live Sandbox: {versionQuery.data.sandboxError}
                      </div>
                    )}
                    {platform === "mobile" && (
                      <div className="flex items-center justify-between bg-black/80 px-3 py-1 text-[10px] font-mono text-white">
                        <span>09:41</span>
                        <span>5G · 100%</span>
                      </div>
                    )}
                    {!motionRuntimeReady ||
                    (!isShowingLiveSandbox &&
                      enabledPlugins.length > 0 &&
                      !pluginsReady) ? (
                      <div
                        className="flex items-center justify-center p-4 text-center text-xs text-muted"
                        style={{
                          width: `${dims.width}px`,
                          height: `${dims.height}px`,
                          maxWidth: "100%",
                        }}
                      >
                        Menyiapkan pratinjau...
                      </div>
                    ) : (
                      <iframe
                        ref={focusIframeRef}
                        title={`Mode fokus ${page.title}`}
                        sandbox="allow-scripts"
                        srcDoc={enhancedRenderedHtml ?? activeRenderedHtml}
                        width={dims.width}
                        height={dims.height}
                        onLoad={() => {
                          focusIframeRef.current?.contentWindow?.postMessage(
                            {
                              type: "vk-set-mode",
                              enabled: false,
                              prototypeMode: true,
                              forwardWheel: false,
                            },
                            "*",
                          );
                        }}
                        style={{
                          width: `${dims.width}px`,
                          height: `${dims.height}px`,
                          maxWidth: "100%",
                          border: 0,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="w-full shrink-0 overflow-y-auto overscroll-contain border-t border-border bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-5 lg:w-80 lg:border-l lg:border-t-0">
            {uiStyle &&
              !isCustomDesignUiStyle(uiStyle) &&
              onChangePagePatternOverride && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Pola Latar Halaman
                    </h3>
                    {patternSaving && (
                      <span role="status" className="text-[11px] text-muted">
                        Menyimpan...
                      </span>
                    )}
                  </div>
                  <PagePatternOverrideControl
                    uiStyle={uiStyle}
                    defaultPattern={defaultBackgroundPattern}
                    defaultTone={defaultBackgroundPatternTone}
                    colorMode={colorMode}
                    patternCombo={patternCombo}
                    override={pagePatternOverride}
                    disabled={actionBusy || patternSaving}
                    onChange={(next) => {
                      void handleChangePagePattern(next);
                    }}
                  />
                </section>
              )}
            {!isCustomDesignUiStyle(uiStyle) && page.status !== "planned" && (
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Kesesuaian Style Kit
                  </h3>
                  <Badge
                    variant={styleConformance.ok ? "success" : "warning"}
                  className="text-foreground"
                >
                  {styleConformance.ok
                    ? "Sesuai"
                    : `${styleConformance.issues.length} perlu selaras`}
                </Badge>
              </div>
              {styleConformance.ok ? (
                <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                  Komponen, dialek ikon, gerak, dan salinan memenuhi aturan Style Kit ({STYLE_CONFORMANCE_RULE_RANGE_LABEL}).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {styleConformance.issues.map((item, idx) => (
                    <div
                      key={`${item.rule}-${idx}`}
                      className="rounded-[10px] border border-warning/45 bg-warning/10 p-2.5 text-xs space-y-1"
                    >
                      <p className="font-semibold text-foreground">
                        {item.rule}: {item.message}
                      </p>
                      <p className="text-muted">{item.hint}</p>
                    </div>
                  ))}
                </div>
              )}
              </section>
            )}

            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                  <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                  Pemeriksaan Lint ({lintSummary.totalIssues})
                </h3>
                {lintSummary.craftScore && (
                  <Badge
                    variant={
                      lintSummary.craftScore.grade === "A"
                        ? "success"
                        : lintSummary.craftScore.grade === "B"
                          ? "neutral"
                          : "warning"
                    }
                    className="px-2 py-0.5 text-[10.5px] font-semibold text-foreground"
                  >
                    Grade {lintSummary.craftScore.grade} ({lintSummary.craftScore.score}/100)
                  </Badge>
                )}
              </div>
              {lintSummary.craftScore && (
                <div className="rounded-[8px] border border-border bg-surface-elevated px-2.5 py-2 text-[11px] text-foreground flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Mode:{" "}
                    <strong>
                      {formatSurfaceModeBadgeLabel(lintSummary.craftScore.surfaceMode)}
                    </strong>
                  </span>
                  <span className="text-muted tabular-nums">
                    {lintSummary.craftScore.counts.p0} P0 ·{" "}
                    {lintSummary.craftScore.counts.p1} P1 ·{" "}
                    {lintSummary.craftScore.counts.p2} P2
                  </span>
                </div>
              )}
              {lintSummary.errors.length === 0 &&
              lintSummary.warnings.length === 0 &&
              lintSummary.info.length === 0 ? (
                <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                  Tidak ada catatan lint untuk versi ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {lintSummary.errors.map((err, idx) => (
                    <div
                      key={`${err.rule}-${idx}`}
                      className="rounded-[10px] border border-danger/45 bg-danger/10 p-2.5 text-xs space-y-1"
                    >
                      <p className="font-semibold text-foreground">
                        [{err.priority ?? "P0"}] {err.rule}: {err.message}
                      </p>
                      <p className="text-muted">{err.hint}</p>
                    </div>
                  ))}
                  {lintSummary.warnings.map((w, idx) => (
                    <div
                      key={`${w.rule}-${idx}`}
                      className="rounded-[10px] border border-warning/45 bg-warning/10 p-2.5 text-xs space-y-1"
                    >
                      <p className="font-semibold text-foreground">
                        [{w.priority ?? "P2"}] {w.rule}: {w.message}
                      </p>
                      <p className="text-muted">{w.hint}</p>
                    </div>
                  ))}
                  {lintSummary.info.map((item, idx) => (
                    <div
                      key={`${item.rule}-${idx}`}
                      className="rounded-[10px] border border-border bg-background p-2.5 text-xs space-y-1"
                    >
                      <p className="flex items-center gap-1 font-medium text-foreground">
                        <Info className="h-3 w-3 text-accent shrink-0" aria-hidden="true" />
                        [{item.priority ?? "P3"}] {item.rule}: {item.message}
                      </p>
                      <p className="text-muted">{item.hint}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                  <History className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Riwayat Versi
                </h3>
                {versions.length > 0 && (
                  <Button
                    size="xs"
                    variant="danger"
                    className="min-h-[44px] sm:min-h-7"
                    disabled={versionClearing}
                    onClick={() => void handleClearVersions()}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    {versionClearing ? "Menghapus..." : "Bersihkan"}
                  </Button>
                )}
              </div>

              {versionActionError && (
                <p role="alert" className="text-xs text-danger">
                  {versionActionError}
                </p>
              )}

              {versionQuery.isLoading && (
                <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                  Memuat daftar versi halaman...
                </p>
              )}

              {versionQuery.isError && (
                <div className="rounded-[10px] border border-danger/45 bg-danger/10 p-3 space-y-2 text-xs text-foreground">
                  <p>Gagal memuat riwayat versi halaman desain.</p>
                  <Button
                    size="xs"
                    variant="secondary"
                    className="min-h-[44px] sm:min-h-7"
                    onClick={() => void versionQuery.refetch()}
                  >
                    Coba lagi
                  </Button>
                </div>
              )}

              {!versionQuery.isLoading &&
                !versionQuery.isError &&
                versions.length === 0 && (
                  <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                    Belum ada versi tersimpan untuk halaman ini.
                  </p>
                )}

              {!versionQuery.isError && versions.length > 0 && (
                <div className="space-y-1.5">
                  {versions.map((v) => {
                    const isActive = v.version === activeVersion;
                    return (
                      <div
                        key={v.id}
                        className={`flex items-start gap-1.5 rounded-[10px] border p-2.5 text-xs transition-colors ${
                          isActive
                            ? "border-accent bg-accent/10"
                            : "border-border bg-background hover:border-accent/40"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedVersion(v.version)}
                          className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-foreground">
                              Versi {v.version}
                            </span>
                            <span className="text-[11px] text-muted">
                              {formatDateTimeId(v.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-muted leading-snug">{v.summary}</p>
                        </button>
                        <button
                          type="button"
                          disabled={versionClearing}
                          onClick={() =>
                            void handleClearVersions(v.id, v.version)
                          }
                          aria-label={`Hapus versi ${v.version}`}
                          title={`Hapus arsip riwayat versi ${v.version} (tidak me-rollback halaman aktif)`}
                          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-7 sm:min-w-7 shrink-0 items-center justify-center rounded text-danger hover:bg-danger/15 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </aside>
        </div>
      </section>
    </div>
  );
}
