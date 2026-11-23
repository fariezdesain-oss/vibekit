"use client";

import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Maximize2,
  Minimize2,
  PanelTopClose,
  PanelTopOpen,
  RotateCcw,
  Search,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  DeviceToggle,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import {
  SHOWCASE_QUICK_JUMPS,
  buildStageDoc,
  buildStageDocKey,
  buildTokenPatchMessage,
  filterDesignUiStyles,
  moveStyleSelection,
} from "@/components/design/style-stage-helpers";
import { useMotionRuntimeCode } from "@/components/design/use-motion-runtime-url";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  DESIGN_UI_STYLES,
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { resolveDesignTokens } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface StyleShowcaseStageProps {
  slug: DesignUiStyleSlug;
  onChangeStyle?: (slug: DesignUiStyleSlug) => void;
  foundation: DesignFoundationSeed;
  tokens: DesignTokens;
  platform: DesignPlatform;
  className?: string;
}

interface DocSnapshot {
  key: string;
  html: string;
  initialVarsCss: string;
  error: string | null;
}

const RATIONALE_ITEMS: ReadonlyArray<{
  key: "color" | "type" | "icon" | "depth" | "motion";
  label: string;
}> = [
  { key: "color", label: "Warna" },
  { key: "type", label: "Tipografi" },
  { key: "icon", label: "Ikon" },
  { key: "depth", label: "Kedalaman" },
  { key: "motion", label: "Gerak" },
];

function createDocSnapshot(
  docKey: string,
  slug: DesignUiStyleSlug,
  tokens: DesignTokens,
  platform: DesignPlatform,
  motionRuntimeCode: string | null,
): DocSnapshot {
  try {
    const html = buildStageDoc({ slug, tokens, platform, motionRuntimeCode });
    const initialVarsCss = buildTokenPatchMessage(tokens, platform, slug).css;
    return { key: docKey, html, initialVarsCss, error: null };
  } catch (err) {
    return {
      key: docKey,
      html: "",
      initialVarsCss: "",
      error:
        err instanceof Error
          ? err.message
          : "Dokumen sampel gagal disusun di peramban.",
    };
  }
}

const ALL_STYLE_SLUGS: readonly DesignUiStyleSlug[] = DESIGN_UI_STYLES.map(
  (s) => s.slug,
);

export function StyleShowcaseStage({
  slug,
  onChangeStyle,
  foundation,
  tokens,
  platform,
  className,
}: StyleShowcaseStageProps) {
  const [localSlugOverride, setLocalSlugOverride] =
    useState<DesignUiStyleSlug | null>(null);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [styleMenuQuery, setStyleMenuQuery] = useState("");
  const stylePickerRef = useRef<HTMLDivElement | null>(null);
  const styleSearchRef = useRef<HTMLInputElement | null>(null);

  const effectiveSlug = onChangeStyle ? slug : (localSlugOverride ?? slug);
  const styleDef = useMemo(
    () => resolveDesignUiStyleBySlug(effectiveSlug),
    [effectiveSlug],
  );
  const kit = useMemo(() => resolveStyleKit(styleDef.slug), [styleDef.slug]);
  const effectiveTokens = useMemo(
    () =>
      !onChangeStyle && localSlugOverride && localSlugOverride !== slug
        ? resolveDesignTokens(foundation, null, styleDef.slug)
        : tokens,
    [foundation, localSlugOverride, onChangeStyle, slug, styleDef.slug, tokens],
  );
  const filteredStyles = useMemo(
    () => filterDesignUiStyles(DESIGN_UI_STYLES, styleMenuQuery, "all"),
    [styleMenuQuery],
  );
  const rationalePanelId = useId();

  const defaultDevice: DeviceViewportKey =
    platform === "mobile" ? "mobile_390" : "desktop";
  const [deviceSelection, setDeviceSelection] = useState<{
    platform: DesignPlatform;
    value: DeviceViewportKey;
  } | null>(null);
  const stageDevice =
    deviceSelection && deviceSelection.platform === platform
      ? deviceSelection.value
      : defaultDevice;

  const stagePlatform: DesignPlatform =
    stageDevice === "mobile_390" ? "mobile" : "web";

  const motionRuntimeCode = useMotionRuntimeCode();
  const [simulationRevision, setSimulationRevision] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenControlsCollapsed, setFullscreenControlsCollapsed] =
    useState(false);
  const docKey = buildStageDocKey({
    slug: styleDef.slug,
    platform: stagePlatform,
    hasMotionRuntime: Boolean(motionRuntimeCode),
    revision: simulationRevision,
  });

  const [docSnapshot, setDocSnapshot] = useState<DocSnapshot>(() =>
    createDocSnapshot(
      docKey,
      styleDef.slug,
      effectiveTokens,
      stagePlatform,
      motionRuntimeCode,
    ),
  );
  if (docSnapshot.key !== docKey) {
    setDocSnapshot(
      createDocSnapshot(
        docKey,
        styleDef.slug,
        effectiveTokens,
        stagePlatform,
        motionRuntimeCode,
      ),
    );
  }

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [activeJump, setActiveJump] = useState<{
    key: string;
    sectionId: string;
  }>({ key: docKey, sectionId: "identitas" });
  const [rationaleOpen, setRationaleOpen] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement | null>(null);
  const latestTokensRef = useRef(effectiveTokens);
  const lastPatchedRef = useRef<{ key: string; css: string } | null>(null);
  const pendingJumpRef = useRef<string | null>(null);

  useEffect(() => {
    latestTokensRef.current = effectiveTokens;
  }, [effectiveTokens]);

  useEffect(() => {
    if (!styleMenuOpen) return;
    function handleOutsideClick(ev: MouseEvent) {
      if (
        stylePickerRef.current &&
        ev.target instanceof Node &&
        !stylePickerRef.current.contains(ev.target)
      ) {
        setStyleMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.requestAnimationFrame(() => {
      styleSearchRef.current?.focus();
    });
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [styleMenuOpen]);

  useEffect(() => {
    if (!isFullscreen) return;
    function handleFullscreenKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        if (styleMenuOpen) {
          setStyleMenuOpen(false);
          return;
        }
        setIsFullscreen(false);
        window.requestAnimationFrame(() => {
          fullscreenBtnRef.current?.focus();
        });
      }
    }
    window.addEventListener("keydown", handleFullscreenKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleFullscreenKeyDown, true);
    };
  }, [isFullscreen, styleMenuOpen]);

  const activeJumpSection =
    activeJump.key === docKey ? activeJump.sectionId : "identitas";
  const activeError =
    docSnapshot.error ??
    (errorState?.key === docKey ? errorState.message : null);
  const isLoading = !activeError && loadedKey !== docKey;

  useEffect(() => {
    if (!isLoading) return;
    const timer = window.setTimeout(() => {
      setErrorState({
        key: docKey,
        message: "Waktu tunggu pemuatan pratinjau melebihi 12 detik.",
      });
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [docKey, isLoading]);

  useEffect(() => {
    if (loadedKey !== docKey || activeError) return;
    const patch = buildTokenPatchMessage(
      effectiveTokens,
      stagePlatform,
      styleDef.slug,
    );
    if (
      lastPatchedRef.current?.key === docKey &&
      lastPatchedRef.current.css === patch.css
    ) {
      return;
    }
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(patch, "*");
    lastPatchedRef.current = { key: docKey, css: patch.css };
  }, [
    activeError,
    docKey,
    effectiveTokens,
    loadedKey,
    stagePlatform,
    styleDef.slug,
  ]);

  function handleDeviceChange(next: DeviceViewportKey) {
    setDeviceSelection({ platform, value: next });
  }

  function handleIframeLoad() {
    setLoadedKey(docKey);
    setErrorState(null);
    const patch = buildTokenPatchMessage(
      latestTokensRef.current,
      stagePlatform,
      styleDef.slug,
    );
    if (patch.css !== docSnapshot.initialVarsCss) {
      iframeRef.current?.contentWindow?.postMessage(patch, "*");
    }
    lastPatchedRef.current = { key: docKey, css: patch.css };
    if (pendingJumpRef.current) {
      const targetSection = pendingJumpRef.current;
      pendingJumpRef.current = null;
      iframeRef.current?.contentWindow?.postMessage(
        { type: "vk-scroll-to", sectionId: targetSection },
        "*",
      );
    }
  }

  function handleIframeError() {
    setErrorState({
      key: docKey,
      message: "Frame pratinjau gagal dimuat oleh peramban.",
    });
  }

  function handleRefreshSimulation() {
    setErrorState(null);
    setLoadedKey(null);
    pendingJumpRef.current = null;
    lastPatchedRef.current = null;
    setSimulationRevision((count) => count + 1);
  }

  function handleSelectFullscreenStyle(nextSlug: DesignUiStyleSlug) {
    setErrorState(null);
    setLoadedKey(null);
    pendingJumpRef.current = null;
    lastPatchedRef.current = null;
    setStyleMenuOpen(false);
    if (onChangeStyle) {
      onChangeStyle(nextSlug);
    } else {
      setLocalSlugOverride(nextSlug);
    }
  }

  function handleToggleFullscreen(next: boolean) {
    if (!next) {
      setStyleMenuOpen(false);
    }
    setIsFullscreen(next);
  }

  function handleJumpTo(sectionId: string) {
    setActiveJump({ key: docKey, sectionId });
    if (loadedKey !== docKey) {
      pendingJumpRef.current = sectionId;
      return;
    }
    iframeRef.current?.contentWindow?.postMessage(
      { type: "vk-scroll-to", sectionId },
      "*",
    );
  }

  const hideSecondaryBars = isFullscreen && fullscreenControlsCollapsed;

  const stageContent = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-2.5 shrink-0">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-sm sm:text-base font-bold text-foreground">
              {styleDef.number}. {styleDef.name}
            </h3>
            <Badge variant="neutral" className="text-foreground">
              {styleDef.category}
            </Badge>
            <Badge variant="accent">
              {foundation.name} x {styleDef.name}
            </Badge>
          </div>
          {!hideSecondaryBars && (
            <p className="text-[11px] sm:text-xs text-muted leading-snug">
              {styleDef.summary}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <DeviceToggle
            variant="stage"
            platform={platform}
            value={stageDevice}
            onChange={handleDeviceChange}
          />
          <button
            type="button"
            onClick={handleRefreshSimulation}
            title="Muat ulang simulasi sampel"
            aria-label="Muat ulang simulasi sampel"
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[30px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors cursor-pointer hover:border-accent/60 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Muat ulang simulasi</span>
          </button>
          {isFullscreen && (
            <button
              type="button"
              aria-expanded={!fullscreenControlsCollapsed}
              aria-label={
                fullscreenControlsCollapsed
                  ? "Tampilkan bar navigasi dan ciri gaya"
                  : "Ringkas bar navigasi dan ciri gaya"
              }
              onClick={() => setFullscreenControlsCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[30px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors cursor-pointer hover:border-accent/60 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            >
              {fullscreenControlsCollapsed ? (
                <>
                  <PanelTopOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Tampilkan bar</span>
                </>
              ) : (
                <>
                  <PanelTopClose className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Ringkas bar</span>
                </>
              )}
            </button>
          )}
          <button
            ref={isFullscreen ? undefined : fullscreenBtnRef}
            type="button"
            aria-pressed={isFullscreen}
            aria-label={
              isFullscreen
                ? "Tutup tampilan layar penuh sampel"
                : "Buka tampilan layar penuh sampel"
            }
            onClick={() => handleToggleFullscreen(!isFullscreen)}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[30px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors cursor-pointer hover:border-accent/60 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tutup layar penuh</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Layar penuh</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!hideSecondaryBars && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div
              role="group"
              aria-label="Lompat ke bagian sampel"
              className="flex flex-nowrap overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap items-center gap-1.5 min-w-0"
            >
              {SHOWCASE_QUICK_JUMPS.map((item) => {
                const active = activeJumpSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleJumpTo(item.id)}
                    disabled={Boolean(activeError)}
                    className={cn(
                      "shrink-0 min-h-[44px] sm:min-h-[30px] rounded-[8px] border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50",
                      active
                        ? "border-accent bg-accent/15 text-foreground font-semibold"
                        : "border-border bg-background text-muted hover:text-foreground hover:border-accent/50",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {isFullscreen && (
              <div
                ref={stylePickerRef}
                className="relative flex items-center gap-1 shrink-0"
              >
                <button
                  type="button"
                  title="Gaya UI/UX sebelumnya"
                  aria-label="Gaya UI/UX sebelumnya"
                  onClick={() =>
                    handleSelectFullscreenStyle(
                      moveStyleSelection(ALL_STYLE_SLUGS, styleDef.slug, "ArrowUp"),
                    )
                  }
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-[8px] border border-border bg-surface text-foreground transition-colors cursor-pointer hover:border-accent/60 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={styleMenuOpen}
                  onClick={() => setStyleMenuOpen((open) => !open)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[30px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors cursor-pointer hover:border-accent/60 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <Layers className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                  <span className="max-w-[180px] truncate">
                    {styleDef.number}. {styleDef.name}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-muted transition-transform",
                      styleMenuOpen && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  title="Gaya UI/UX berikutnya"
                  aria-label="Gaya UI/UX berikutnya"
                  onClick={() =>
                    handleSelectFullscreenStyle(
                      moveStyleSelection(ALL_STYLE_SLUGS, styleDef.slug, "ArrowDown"),
                    )
                  }
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-[8px] border border-border bg-surface text-foreground transition-colors cursor-pointer hover:border-accent/60 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {styleMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Pilih gaya UI/UX"
                    className="absolute right-0 top-[calc(100%+6px)] z-30 flex w-[min(320px,calc(100vw-24px))] flex-col gap-1.5 rounded-[10px] border border-border bg-surface p-2 shadow-xl"
                  >
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                        aria-hidden="true"
                      />
                      <input
                        ref={styleSearchRef}
                        type="search"
                        value={styleMenuQuery}
                        onChange={(e) => setStyleMenuQuery(e.target.value)}
                        placeholder={`Cari ${DESIGN_UI_STYLES.length} gaya UI/UX...`}
                        aria-label="Cari gaya UI/UX"
                        className="w-full min-h-[34px] rounded-[7px] border border-border bg-background pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
                      />
                    </div>
                    <div className="max-h-[290px] overflow-y-auto space-y-0.5 pr-0.5">
                      {filteredStyles.length === 0 ? (
                        <p className="px-2 py-3 text-center text-xs text-muted">
                          Gaya tidak ditemukan.
                        </p>
                      ) : (
                        filteredStyles.map((item) => {
                          const selected = item.slug === styleDef.slug;
                          return (
                            <button
                              key={item.slug}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => handleSelectFullscreenStyle(item.slug)}
                              className={cn(
                                "flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                                selected
                                  ? "bg-accent/15 text-foreground font-semibold border border-accent/40"
                                  : "text-foreground hover:bg-surface-elevated border border-transparent",
                              )}
                            >
                              <span className="min-w-0 truncate">
                                <span className="font-mono text-[11px] text-muted mr-1.5">
                                  {item.number}.
                                </span>
                                {item.name}
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] text-muted">
                                  {item.category}
                                </span>
                                {selected && (
                                  <Check
                                    className="h-3.5 w-3.5 text-accent"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] border border-border/80 bg-background/80 px-2.5 py-1.5 text-[11px] text-muted shrink-0">
            <span className="font-semibold text-foreground">Ciri pembeda:</span>
            <span>Radius {kit.dna.shape.family}</span>
            <span>·</span>
            <span>Tepi {kit.dna.edge.width} {kit.dna.edge.style}</span>
            <span>·</span>
            <span>Gerak {kit.motion.enter} ({kit.motion.easeName})</span>
            <span>·</span>
            <span>Grafik {kit.dna.chart.barShape}</span>
            <span>·</span>
            <span>Modal {kit.dna.composition.modalVariant}</span>
          </div>
        </>
      )}

      <div
        className={cn(
          "relative overflow-hidden rounded-[10px] border border-border bg-background p-2 sm:p-3",
          isFullscreen && "flex-1 min-h-0 flex flex-col",
        )}
      >
        <div
          className={cn(
            "relative mx-auto overflow-hidden rounded-[8px] border border-border bg-surface transition-[max-width] duration-200 motion-reduce:transition-none",
            stagePlatform === "mobile" ? "w-full max-w-[390px] shadow-md" : "w-full",
            isFullscreen && "flex-1 min-h-0 flex flex-col",
          )}
        >
          {activeError ? (
            <div
              role="alert"
              className={cn(
                "flex flex-col items-center justify-center gap-3 p-6 text-center",
                isFullscreen ? "flex-1 min-h-0" : "min-h-[360px] sm:min-h-[460px]",
              )}
            >
              <AlertCircle className="h-6 w-6 text-danger" aria-hidden="true" />
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Gagal memuat sampel {styleDef.name}
                </p>
                <p className="text-xs text-muted">{activeError}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleRefreshSimulation}
                className="min-h-[44px] sm:min-h-[36px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Coba lagi
              </Button>
            </div>
          ) : (
            <>
              <iframe
                key={docKey}
                ref={iframeRef}
                title={`Sampel hidup ${styleDef.name} dengan fondasi ${foundation.name}`}
                sandbox="allow-scripts"
                srcDoc={docSnapshot.html}
                width={stagePlatform === "mobile" ? 390 : 960}
                height={480}
                onLoad={handleIframeLoad}
                onError={handleIframeError}
                className={cn(
                  "block w-full border-0 bg-transparent transition-opacity duration-150 motion-reduce:transition-none",
                  isFullscreen ? "flex-1 min-h-0 h-full" : "h-[380px] sm:h-[460px]",
                  isLoading ? "opacity-35" : "opacity-100",
                )}
              />

              {isLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/75 p-4 text-center"
                >
                  <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-surface px-4 py-2.5 text-xs font-medium text-foreground shadow-sm">
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 rounded-full border-2 border-border border-t-accent animate-spin motion-reduce:animate-none"
                    />
                    <span>Menyiapkan sampel {styleDef.name}...</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {!hideSecondaryBars && (
        <div className="rounded-[10px] border border-border bg-background shrink-0">
          <button
            type="button"
            aria-expanded={rationaleOpen}
            aria-controls={rationalePanelId}
            onClick={() => setRationaleOpen((open) => !open)}
            className="flex w-full min-h-[44px] sm:min-h-[38px] items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-elevated/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded-[10px]"
          >
            <span>Kenapa tampil begini</span>
            <span className="inline-flex items-center gap-2 text-[11px] font-normal text-muted">
              <span className="hidden sm:inline">
                Energi {kit.dials.energy}/3 · Ritme {kit.dials.rhythm}/3 · Gerak{" "}
                {kit.dials.motion}/3
              </span>
              {rationaleOpen ? (
                <ChevronUp className="h-4 w-4 text-muted" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
              )}
            </span>
          </button>

          {rationaleOpen && (
            <div
              id={rationalePanelId}
              className="border-t border-border px-3 py-2.5"
            >
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-[11.5px]">
                {RATIONALE_ITEMS.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-[8px] border border-border/80 bg-surface px-2.5 py-2 space-y-0.5"
                  >
                    <dt className="font-semibold text-foreground">{item.label}</dt>
                    <dd className="text-muted leading-relaxed">
                      {kit.rationale[item.key]}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      )}
    </>
  );

  if (isFullscreen && typeof document !== "undefined") {
    return (
      <>
        <section
          aria-label={`Stage sampel hidup ${styleDef.name}`}
          className={cn(
            "flex min-w-0 items-center justify-between gap-2 rounded-[12px] border border-border bg-surface p-3 text-xs text-muted",
            className,
          )}
        >
          <span>
            Pratinjau <strong className="text-foreground">{styleDef.name}</strong> sedang terbuka di layar penuh.
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleToggleFullscreen(false)}
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Tutup layar penuh
          </Button>
        </section>
        {createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Layar penuh sampel ${styleDef.name}`}
            className="fixed inset-0 z-[120] flex flex-col gap-2.5 bg-surface p-3 sm:p-4 overflow-hidden"
          >
            {stageContent}
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <section
      aria-label={`Stage sampel hidup ${styleDef.name}`}
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-[12px] border border-border bg-surface p-2.5 sm:p-3.5",
        className,
      )}
    >
      {stageContent}
    </section>
  );
}
