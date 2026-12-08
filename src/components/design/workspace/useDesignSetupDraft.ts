"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DesignFoundationSeed } from "@/design/foundations/catalog";
import {
  isCustomDesignUiStyle,
  resolveDesignUiStylePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { renderBackgroundPatternCss } from "@/design/styles/pattern-css";
import {
  buildCatalogGoogleFontsHref,
  resolveDesignTokens,
} from "@/design/tokens";
import type { DesignPageViewItem } from "@/design/types";
import {
  formatSandboxDepsInput,
  parseSandboxDepsInput,
} from "@/components/design/OpenSandboxToggleCard";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchWithTimeout,
  notifySessionExpired,
  readApiErrorMessage,
} from "@/lib/http-client";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignPagePatternEntry,
  DesignPluginId,
  DesignSandboxMode,
  DesignTokensOverride,
} from "@/lib/schemas/design";

export function useDesignSetupDraft(params: {
  projectId: string;
  foundationSlug: string | null;
  tokensOverride: DesignTokensOverride | null;
  uiStyle: DesignUiStyleSelection;
  foundations: readonly DesignFoundationSeed[];
  localPages: readonly DesignPageViewItem[];
  onSetBusy: (busy: boolean) => void;
  onActionError: (msg: string | null) => void;
}) {
  const {
    projectId,
    foundationSlug,
    tokensOverride,
    uiStyle,
    foundations,
    localPages,
    onSetBusy,
    onActionError,
  } = params;
  const router = useRouter();

  const [setupEditorOpen, setSetupEditorOpen] = useState(false);
  const [patternEditorOpen, setPatternEditorOpen] = useState(false);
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
  const [draftColorMode, setDraftColorMode] = useState<DesignColorMode>(() =>
    resolveDesignTokens(
      foundationSlug
        ? (foundations.find((f) => f.slug === foundationSlug) ?? null)
        : null,
      tokensOverride,
      uiStyle,
    ).mode,
  );
  const [draftEnabledPlugins, setDraftEnabledPlugins] = useState<
    DesignPluginId[]
  >(() => [...(tokensOverride?.enabledPlugins ?? [])]);
  const [draftSandboxMode, setDraftSandboxMode] = useState<DesignSandboxMode>(
    () => (tokensOverride?.sandboxMode === "open_sandbox" ? "open_sandbox" : "standard"),
  );
  const [draftSandboxDepsText, setDraftSandboxDepsText] = useState<string>(
    () => formatSandboxDepsInput(tokensOverride?.sandboxDependencies),
  );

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

  const savedEnabledPlugins = useMemo(
    () => tokensOverride?.enabledPlugins ?? [],
    [tokensOverride?.enabledPlugins],
  );
  const savedSandboxMode: DesignSandboxMode =
    tokensOverride?.sandboxMode === "open_sandbox" ? "open_sandbox" : "standard";
  const savedSandboxDepsText = useMemo(
    () => formatSandboxDepsInput(tokensOverride?.sandboxDependencies),
    [tokensOverride?.sandboxDependencies],
  );
  const syncSetupDraftToSaved = useCallback(() => {
    setDraftFoundationSlug(savedFoundationSlug);
    setDraftUiStyle(uiStyle);
    setDraftBackgroundPattern(savedBackgroundPattern);
    setDraftBackgroundPatternTone(savedBackgroundPatternTone);
    setDraftPatternCombo([...savedPatternCombo]);
    setDraftColorMode(savedColorMode);
    setDraftEnabledPlugins([...savedEnabledPlugins]);
    setDraftSandboxMode(savedSandboxMode);
    setDraftSandboxDepsText(savedSandboxDepsText);
  }, [
    savedBackgroundPattern,
    savedBackgroundPatternTone,
    savedColorMode,
    savedEnabledPlugins,
    savedFoundationSlug,
    savedPatternCombo,
    savedSandboxDepsText,
    savedSandboxMode,
    uiStyle,
  ]);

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
      localPages.filter((p) =>
        Boolean(tokensOverride?.pageBackgroundPatterns?.[p.key]),
      ).length,
    [localPages, tokensOverride?.pageBackgroundPatterns],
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

  const handleSelectDraftStyle = useCallback(
    (nextStyle: DesignUiStyleSelection) => {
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
    },
    [draftBackgroundPattern],
  );

  const patchDesignSetup = useCallback(
    async (
      payload: Record<string, unknown>,
      fallbackError: string,
    ): Promise<boolean> => {
      onSetBusy(true);
      onActionError(null);
      try {
        const res = await fetchWithTimeout(
          `/api/designkit/projects/${projectId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (res.status === 401) {
          notifySessionExpired();
          onActionError("Sesi login Anda telah berakhir. Silakan masuk kembali.");
          return false;
        }
        if (!res.ok) {
          onActionError(await readApiErrorMessage(res, fallbackError));
          return false;
        }
        router.refresh();
        return true;
      } catch (err) {
        onActionError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu. Coba lagi."
            : "Gagal terhubung ke server.",
        );
        return false;
      } finally {
        onSetBusy(false);
      }
    },
    [onActionError, onSetBusy, projectId, router],
  );

  const handleSaveSetupUpdate = useCallback(async () => {
    const parsedDeps = parseSandboxDepsInput(draftSandboxDepsText);
    const nextOverride: DesignTokensOverride = {
      ...(tokensOverride ?? {}),
      colorMode: draftColorMode,
      backgroundPattern: draftPattern.id,
      backgroundPatternTone: draftBackgroundPatternTone,
      backgroundPatternCombo: draftPatternCombo,
      enabledPlugins: draftEnabledPlugins,
      sandboxMode: isCustomDesignUiStyle(draftUiStyle)
        ? draftSandboxMode
        : "standard",
      ...(isCustomDesignUiStyle(draftUiStyle) && parsedDeps
        ? { sandboxDependencies: parsedDeps }
        : {}),
    };
    const ok = await patchDesignSetup(
      {
        foundation_slug: draftFoundationSlug,
        ui_style: draftUiStyle,
        tokens_override: nextOverride,
        ...( !isCustomDesignUiStyle(draftUiStyle) || !parsedDeps
          ? { clear_tokens: { sandboxDependencies: true } }
          : {} ),
      },
      "Gagal memperbarui Palet Warna, Gaya UI/UX, dan Pola Latar.",
    );
    if (ok) {
      setSetupEditorOpen(false);
    }
  }, [
    draftBackgroundPatternTone,
    draftColorMode,
    draftEnabledPlugins,
    draftFoundationSlug,
    draftPattern.id,
    draftPatternCombo,
    draftSandboxDepsText,
    draftSandboxMode,
    draftUiStyle,
    patchDesignSetup,
    tokensOverride,
  ]);

  const handleSaveThemeUpdate = useCallback(async () => {
    const baseOverride: DesignTokensOverride = tokensOverride
      ? { ...tokensOverride }
      : {};
    delete baseOverride.pageBackgroundPatterns;
    if (draftFoundationSlug !== savedFoundationSlug) {
      delete baseOverride.primary;
    }
    const parsedDeps = parseSandboxDepsInput(draftSandboxDepsText);
    const nextOverride: DesignTokensOverride = {
      ...baseOverride,
      colorMode: draftColorMode,
      enabledPlugins: draftEnabledPlugins,
      ...(isCustomDesignUiStyle(uiStyle)
        ? {
            sandboxMode: draftSandboxMode,
            sandboxDependencies: parsedDeps,
          }
        : {}),
      ...(!isCustomDesignUiStyle(uiStyle)
        ? {
            backgroundPattern: draftPattern.id,
            backgroundPatternTone: draftBackgroundPatternTone,
            backgroundPatternCombo: draftPatternCombo,
          }
        : {}),
    };
    const clearPatterns = Boolean(tokensOverride?.pageBackgroundPatterns);
    const ok = await patchDesignSetup(
      {
        foundation_slug: draftFoundationSlug,
        tokens_override: nextOverride,
        ...( (isCustomDesignUiStyle(uiStyle) && !parsedDeps) || clearPatterns
          ? {
              clear_tokens: {
                ...(isCustomDesignUiStyle(uiStyle) && !parsedDeps
                  ? { sandboxDependencies: true }
                  : {}),
                ...(clearPatterns ? { pageBackgroundPatterns: true } : {}),
              },
            }
          : {} ),
      },
      "Gagal memperbarui Palet Warna dan Tema proyek.",
    );
    if (ok) {
      setPatternEditorOpen(false);
    }
  }, [
    draftBackgroundPatternTone,
    draftColorMode,
    draftEnabledPlugins,
    draftFoundationSlug,
    draftPattern.id,
    draftPatternCombo,
    draftSandboxDepsText,
    draftSandboxMode,
    patchDesignSetup,
    savedFoundationSlug,
    tokensOverride,
    uiStyle,
  ]);

  const handleSavePagePatternOverride = useCallback(
    async (
      pageKey: string,
      nextEntry: DesignPagePatternEntry | null,
    ): Promise<boolean> => {
      return patchDesignSetup(
        {
          page_background_pattern_patch: {
            page_key: pageKey,
            entry: nextEntry,
          },
        },
        "Gagal memperbarui Pola Latar halaman.",
      );
    },
    [patchDesignSetup],
  );

  return {
    setupEditorOpen,
    setSetupEditorOpen,
    patternEditorOpen,
    setPatternEditorOpen,
    draftFoundationSlug,
    setDraftFoundationSlug,
    draftUiStyle,
    draftBackgroundPattern,
    setDraftBackgroundPattern,
    draftBackgroundPatternTone,
    setDraftBackgroundPatternTone,
    draftPatternCombo,
    setDraftPatternCombo,
    draftColorMode,
    setDraftColorMode,
    draftEnabledPlugins,
    setDraftEnabledPlugins,
    draftSandboxMode,
    setDraftSandboxMode,
    draftSandboxDepsText,
    setDraftSandboxDepsText,
    savedColorMode,
    syncSetupDraftToSaved,
    catalogFontsHref,
    draftFoundation,
    draftPattern,
    draftPreviewTokens,
    activeProjectFoundation,
    activeProjectPattern,
    activeProjectTokens,
    overriddenPageCount,
    isCustomStyle,
    isDraftCustomStyle,
    liveProjectPatternPreview,
    handleSelectDraftStyle,
    handleSaveSetupUpdate,
    handleSaveThemeUpdate,
    handleSavePagePatternOverride,
  };
}
