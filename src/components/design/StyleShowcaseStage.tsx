"use client";

import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  DeviceToggle,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import {
  SHOWCASE_QUICK_JUMPS,
  buildStageDoc,
  buildTokenPatchMessage,
} from "@/components/design/style-stage-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { DesignPlatform } from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface StyleShowcaseStageProps {
  slug: DesignUiStyleSlug;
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
): DocSnapshot {
  try {
    const html = buildStageDoc({ slug, tokens, platform });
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

export function StyleShowcaseStage({
  slug,
  foundation,
  tokens,
  platform,
  className,
}: StyleShowcaseStageProps) {
  const styleDef = useMemo(() => resolveDesignUiStyleBySlug(slug), [slug]);
  const kit = useMemo(() => resolveStyleKit(styleDef.slug), [styleDef.slug]);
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

  const [retryCount, setRetryCount] = useState(0);
  const docKey = `${styleDef.slug}:${stagePlatform}:${retryCount}`;

  const [docSnapshot, setDocSnapshot] = useState<DocSnapshot>(() =>
    createDocSnapshot(docKey, styleDef.slug, tokens, stagePlatform),
  );
  if (docSnapshot.key !== docKey) {
    setDocSnapshot(
      createDocSnapshot(docKey, styleDef.slug, tokens, stagePlatform),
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
  const latestTokensRef = useRef(tokens);
  const lastPatchedRef = useRef<{ key: string; css: string } | null>(null);

  useEffect(() => {
    latestTokensRef.current = tokens;
  }, [tokens]);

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
    const patch = buildTokenPatchMessage(tokens, stagePlatform, styleDef.slug);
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
  }, [activeError, docKey, loadedKey, stagePlatform, styleDef.slug, tokens]);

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
  }

  function handleIframeError() {
    setErrorState({
      key: docKey,
      message: "Frame pratinjau gagal dimuat oleh peramban.",
    });
  }

  function handleRetry() {
    setErrorState(null);
    setLoadedKey(null);
    setRetryCount((count) => count + 1);
  }

  function handleJumpTo(sectionId: string) {
    setActiveJump({ key: docKey, sectionId });
    iframeRef.current?.contentWindow?.postMessage(
      { type: "vk-scroll-to", sectionId },
      "*",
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
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-2.5">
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
          <p className="text-[11px] sm:text-xs text-muted leading-snug">
            {styleDef.summary}
          </p>
        </div>

        <DeviceToggle
          variant="stage"
          platform={platform}
          value={stageDevice}
          onChange={handleDeviceChange}
        />
      </div>

      <div
        role="group"
        aria-label="Lompat ke bagian sampel"
        className="flex flex-nowrap overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap items-center gap-1.5"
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

      <div className="relative overflow-hidden rounded-[10px] border border-border bg-background p-2 sm:p-3">
        <div
          className={cn(
            "relative mx-auto overflow-hidden rounded-[8px] border border-border bg-surface transition-[max-width] duration-200 motion-reduce:transition-none",
            stagePlatform === "mobile" ? "w-full max-w-[390px] shadow-md" : "w-full",
          )}
        >
          {activeError ? (
            <div
              role="alert"
              className="flex min-h-[360px] sm:min-h-[460px] flex-col items-center justify-center gap-3 p-6 text-center"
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
                onClick={handleRetry}
                className="min-h-[44px] sm:min-h-[36px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Coba lagi
              </Button>
            </div>
          ) : (
            <>
              <iframe
                ref={iframeRef}
                title={`Sampel hidup ${styleDef.name} dengan fondasi ${foundation.name}`}
                sandbox="allow-scripts"
                srcDoc={docSnapshot.html}
                width={stagePlatform === "mobile" ? 390 : 960}
                height={480}
                onLoad={handleIframeLoad}
                onError={handleIframeError}
                className={cn(
                  "block w-full h-[380px] sm:h-[460px] border-0 bg-transparent transition-opacity duration-150 motion-reduce:transition-none",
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

      <div className="rounded-[10px] border border-border bg-background">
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
    </section>
  );
}
