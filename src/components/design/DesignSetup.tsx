"use client";

import {
  AlertCircle,
  Layers,
  Monitor,
  Moon,
  Palette,
  Paperclip,
  Plug,
  SlidersHorizontal,
  Smartphone,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import { BackgroundPatternPicker } from "@/components/design/BackgroundPatternPicker";
import {
  DesignPickerModal,
  type DesignPickerMode,
} from "@/components/design/DesignPickerModal";
import { DesignReferenceStrip } from "@/components/design/DesignReferenceStrip";
import { DesignMediaManager } from "@/components/design/DesignMediaManager";
import { DesignTemplatePicker } from "@/components/design/DesignTemplatePicker";
import {
  formatSandboxDepsInput,
  OpenSandboxToggleCard,
  parseSandboxDepsInput,
} from "@/components/design/OpenSandboxToggleCard";
import { PluginPicker } from "@/components/design/PluginPicker";
import { resolveStylePreviewClasses } from "@/components/design/style-stage-helpers";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  ACCEPT_REFERENCE_FILE_ATTR,
  computeRemainingReferenceSlots,
  DESIGN_BRIEF_MAX_LENGTH,
  formatReferenceBytes,
  MAX_DESIGN_REFERENCE_BYTES,
  MAX_DESIGN_REFERENCES,
  resolveAllowedReferenceType,
  type DesignReferenceMeta,
} from "@/core/design-references";
import type { DesignFoundationSeed } from "@/design/foundations/catalog";
import { renderScopedStylePreviewCss } from "@/design/render";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { renderIconWithDna } from "@/design/styles/kit/icons";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import {
  buildCatalogGoogleFontsHref,
  resolveDesignTokens,
} from "@/design/tokens";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
  subscribeSessionRecovered,
} from "@/lib/http-client";
import { serializeProjectToTemplatePack } from "@/design/templates/packs";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignCustomPalette,
  DesignCustomTypography,
  DesignEffectLevel,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignPluginId,
  DesignRadiusPreset,
  DesignSandboxMode,
  DesignTemplatePackPayload,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface DesignSetupProps {
  projectId: string;
  defaultPlatform: DesignPlatform;
  foundations: DesignFoundationSeed[];
  hasDesignKitConnected: boolean;
  initialReferences?: DesignReferenceMeta[];
}

export function DesignSetup({
  projectId,
  defaultPlatform,
  foundations,
  hasDesignKitConnected,
  initialReferences = [],
}: DesignSetupProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [platform, setPlatform] = useState<DesignPlatform>(defaultPlatform);
  const [foundationSlug, setFoundationSlug] = useState<string | null>(null);
  const [uiStyle, setUiStyle] = useState<DesignUiStyleSelection>(
    CUSTOM_DESIGN_UI_STYLE_SLUG,
  );
  const [backgroundPattern, setBackgroundPattern] = useState<string>("none");
  const [backgroundPatternTone, setBackgroundPatternTone] =
    useState<DesignBackgroundPatternTone>("neutral");
  const [backgroundPatternCombo, setBackgroundPatternCombo] = useState<
    DesignPagePatternEntry[]
  >([]);
  const [primaryOverride, setPrimaryOverride] = useState("");
  const [radiusPreset, setRadiusPreset] =
    useState<DesignRadiusPreset>("medium");
  const [effectLevel, setEffectLevel] =
    useState<DesignEffectLevel>("balanced");
  const [colorModeOverride, setColorModeOverride] =
    useState<DesignColorMode | null>(null);
  const [userBrief, setUserBrief] = useState("");
  const [enabledPlugins, setEnabledPlugins] = useState<DesignPluginId[]>([]);
  const [appliedTemplateSlug, setAppliedTemplateSlug] = useState<string | null>(
    null,
  );
  const [customPaletteOverride, setCustomPaletteOverride] =
    useState<DesignCustomPalette | null>(null);
  const [typographyOverride, setTypographyOverride] =
    useState<DesignCustomTypography | null>(null);
  const [sharedCssOverride, setSharedCssOverride] = useState<string | null>(null);
  const [sandboxMode, setSandboxMode] = useState<DesignSandboxMode>("standard");
  const [sandboxDepsText, setSandboxDepsText] = useState("");
  const prePackSnapshotRef = useRef<{
    uiStyle: DesignUiStyleSelection;
    foundationSlug: string | null;
    colorModeOverride: DesignColorMode | null;
    effectLevel: DesignEffectLevel;
    radiusPreset: DesignRadiusPreset;
    enabledPlugins: DesignPluginId[];
    userBrief: string;
    customPalette: DesignCustomPalette | null;
    typography: DesignCustomTypography | null;
    sharedCss: string | null;
    sandboxMode: DesignSandboxMode;
    sandboxDepsText: string;
  } | null>(null);
  const lastAppliedPackBriefRef = useRef<string | null>(null);
  const [references, setReferences] =
    useState<DesignReferenceMeta[]>(initialReferences);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [pickerMode, setPickerMode] = useState<DesignPickerMode | null>(null);
  const [previewClicked, setPreviewClicked] = useState(false);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeFoundation = useMemo(
    () =>
      foundationSlug
        ? (foundations.find((f) => f.slug === foundationSlug) ?? null)
        : null,
    [foundations, foundationSlug],
  );

  const isCustomStyle = isCustomDesignUiStyle(uiStyle);

  useEffect(() => {
    return subscribeSessionRecovered(() => {
      router.refresh();
    });
  }, [router]);

  const activeStyle = useMemo(
    () => resolveDesignUiStyleBySlug(uiStyle),
    [uiStyle],
  );

  const activePattern = useMemo(
    () =>
      resolveDesignUiStylePattern(
        uiStyle,
        isCustomStyle ? "none" : backgroundPattern,
      ),
    [uiStyle, isCustomStyle, backgroundPattern],
  );

  const effectiveColorMode: DesignColorMode =
    colorModeOverride ??
    activeFoundation?.tokens.mode ??
    (isCustomStyle ? "light" : activeStyle.nativeTokens.mode);

  const hasValidPrimaryOverride = /^#[0-9a-fA-F]{6}$/.test(
    primaryOverride.trim(),
  );

  function handleSelectFoundation(nextSlug: string | null) {
    setFoundationSlug(nextSlug);
    setColorModeOverride(null);
    if (nextSlug) {
      setCustomPaletteOverride(null);
    }
  }

  function handleApplyTemplatePack(pack: DesignTemplatePackPayload): boolean {
    if (!appliedTemplateSlug) {
      prePackSnapshotRef.current = {
        uiStyle,
        foundationSlug,
        colorModeOverride,
        effectLevel,
        radiusPreset,
        enabledPlugins: [...enabledPlugins],
        userBrief,
        customPalette: customPaletteOverride,
        typography: typographyOverride,
        sharedCss: sharedCssOverride,
        sandboxMode,
        sandboxDepsText,
      };
    }
    lastAppliedPackBriefRef.current = pack.userBrief ?? null;
    setAppliedTemplateSlug(pack.slug ?? null);
    setUiStyle(pack.uiStyle ?? "custom");
    setFoundationSlug(pack.foundationSlug ?? null);
    setColorModeOverride(pack.colorMode ?? null);
    setEffectLevel(pack.effectLevel ?? "balanced");
    setRadiusPreset(pack.radiusPreset ?? "medium");
    setEnabledPlugins(pack.enabledPlugins ?? []);
    if (pack.userBrief) {
      setUserBrief(pack.userBrief);
    }
    setCustomPaletteOverride(
      pack.foundationSlug ? null : (pack.customPalette ?? null),
    );
    setTypographyOverride(pack.typography ?? null);
    setSharedCssOverride(pack.sharedCss ?? null);
    setSandboxMode(pack.sandboxMode ?? "standard");
    setSandboxDepsText(formatSandboxDepsInput(pack.sandboxDependencies));
    return true;
  }

  function handleDetachTemplatePack(): boolean {
    const snapshot = prePackSnapshotRef.current;
    const appliedBrief = (lastAppliedPackBriefRef.current ?? "").trim();
    setAppliedTemplateSlug(null);
    if (snapshot) {
      setUiStyle(snapshot.uiStyle);
      setFoundationSlug(snapshot.foundationSlug);
      setColorModeOverride(snapshot.colorModeOverride);
      setEffectLevel(snapshot.effectLevel);
      setRadiusPreset(snapshot.radiusPreset);
      setEnabledPlugins(snapshot.enabledPlugins);
      setCustomPaletteOverride(snapshot.customPalette);
      setTypographyOverride(snapshot.typography);
      setSharedCssOverride(snapshot.sharedCss);
      setSandboxMode(snapshot.sandboxMode);
      setSandboxDepsText(snapshot.sandboxDepsText);
      if (userBrief.trim() === appliedBrief) {
        setUserBrief(snapshot.userBrief);
      }
    } else {
      setColorModeOverride(null);
      setEffectLevel("balanced");
      setRadiusPreset("medium");
      setEnabledPlugins([]);
      setCustomPaletteOverride(null);
      setTypographyOverride(null);
      setSharedCssOverride(null);
      setSandboxMode("standard");
      setSandboxDepsText("");
      if (appliedBrief && userBrief.trim() === appliedBrief) {
        setUserBrief("");
      }
    }
    prePackSnapshotRef.current = null;
    lastAppliedPackBriefRef.current = null;
    return true;
  }

  function handleSelectStyle(nextStyle: DesignUiStyleSelection) {
    setUiStyle(nextStyle);
    if (isCustomDesignUiStyle(nextStyle)) {
      setBackgroundPattern("none");
      setBackgroundPatternCombo([]);
      return;
    }
    const compatible = resolveDesignUiStylePattern(nextStyle, backgroundPattern);
    if (compatible.id !== backgroundPattern) {
      setBackgroundPattern(compatible.id);
    }
    const validIds = new Set(
      resolveDesignUiStyleBySlug(nextStyle).patterns.map((p) => p.id),
    );
    setBackgroundPatternCombo((prev) =>
      prev.filter((item) => validIds.has(item.pattern)),
    );
  }

  const previewTokens = useMemo(() => {
    const validPrimary = hasValidPrimaryOverride
      ? primaryOverride.trim()
      : undefined;
    return resolveDesignTokens(
      activeFoundation,
      {
        ...(validPrimary ? { primary: validPrimary } : {}),
        ...(radiusPreset !== "medium" ? { radiusPreset } : {}),
        colorMode: effectiveColorMode,
        ...(!activeFoundation && customPaletteOverride
          ? { customPalette: customPaletteOverride }
          : {}),
        ...(typographyOverride ? { typography: typographyOverride } : {}),
      },
      uiStyle,
    );
  }, [
    activeFoundation,
    customPaletteOverride,
    effectiveColorMode,
    hasValidPrimaryOverride,
    primaryOverride,
    radiusPreset,
    typographyOverride,
    uiStyle,
  ]);

  const catalogFontsHref = useMemo(
    () => buildCatalogGoogleFontsHref(foundations),
    [foundations],
  );

  const scopedPreviewCss = useMemo(
    () =>
      isCustomStyle
        ? ""
        : renderScopedStylePreviewCss({
            tokens: previewTokens,
            platform,
            uiStyle: activeStyle.slug,
            effectLevel,
            radiusPreset,
            backgroundPattern: activePattern.id,
            backgroundPatternTone,
            hasCustomPalette: Boolean(activeFoundation),
            hasPrimaryOverride: hasValidPrimaryOverride,
            scopeClass: "vk-setup-preview",
          }),
    [
      isCustomStyle,
      previewTokens,
      platform,
      activeStyle.slug,
      effectLevel,
      radiusPreset,
      activePattern.id,
      backgroundPatternTone,
      activeFoundation,
      hasValidPrimaryOverride,
    ],
  );

  const activeStyleKit = useMemo(
    () => resolveStyleKit(activeStyle.slug),
    [activeStyle.slug],
  );
  const previewClasses = useMemo(
    () => resolveStylePreviewClasses(activeStyle.slug),
    [activeStyle.slug],
  );
  const previewIconSvg = useMemo(
    () => renderIconWithDna("mata", activeStyleKit.dna.icon, 16),
    [activeStyleKit.dna.icon],
  );

  async function uploadReferenceFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setError(null);
    const remainingSlots = computeRemainingReferenceSlots(
      references.length,
      uploadingCount,
    );
    if (remainingSlots <= 0) {
      setError(
        `Maksimal ${MAX_DESIGN_REFERENCES} file referensi per project sudah tercapai. Hapus salah satu lampiran terlebih dahulu.`,
      );
      return;
    }

    const candidates = incoming.slice(0, remainingSlots);
    const ignoredOverflow = incoming.length > remainingSlots;

    for (const file of candidates) {
      if (file.size === 0) {
        setError(
          `File "${file.name}" kosong (0 byte). Pilih file lain yang memiliki isi.`,
        );
        return;
      }
      if (file.size > MAX_DESIGN_REFERENCE_BYTES) {
        setError(
          `File "${file.name}" (${formatReferenceBytes(file.size)}) melebihi batas maksimal 2 MB per file.`,
        );
        return;
      }
      if (!resolveAllowedReferenceType(file.type, file.name)) {
        setError(
          `Format "${file.name}" belum didukung. Gunakan PNG, JPEG, WebP, SVG, HTML, CSS, Markdown, TXT, atau JSON.`,
        );
        return;
      }
    }

    setUploadingCount((prev) => prev + candidates.length);
    try {
      const added: DesignReferenceMeta[] = [];
      let failedMessage: string | null = null;
      for (const file of candidates) {
        const formData = new FormData();
        formData.append("files", file);

        const res = await fetchAppApi(
          `/api/designkit/projects/${projectId}/references`,
          {
            method: "POST",
            body: formData,
          },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );

        if (!res.ok) {
          failedMessage =
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : await readApiErrorMessage(
                  res,
                  `Gagal mengunggah "${file.name}".`,
                );
          break;
        }

        const json = await readJsonSafe<{
          references?: DesignReferenceMeta[];
        }>(res);
        if (json?.references && json.references.length > 0) {
          added.push(...json.references);
        }
      }

      if (added.length > 0) {
        setReferences((prev) => [...prev, ...added]);
      }

      if (failedMessage) {
        setError(failedMessage);
      } else if (ignoredOverflow) {
        setError(
          `Sebagian file dilewati karena batas maksimal ${MAX_DESIGN_REFERENCES} lampiran per project.`,
        );
      }
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Unggahan file referensi melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server saat mengunggah file referensi.",
      );
    } finally {
      setUploadingCount((prev) => Math.max(0, prev - candidates.length));
    }
  }

  async function handleDeleteReference(refId: string) {
    setError(null);
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.add(refId);
      return next;
    });
    try {
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}/references/${refId}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus file referensi."),
        );
        return;
      }
      setReferences((prev) => prev.filter((item) => item.id !== refId));
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server saat menghapus lampiran.",
      );
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(refId);
        return next;
      });
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadReferenceFiles(e.dataTransfer.files);
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const pastedFiles: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      void uploadReferenceFiles(pastedFiles);
    }
  }

  async function handleStart() {
    setError(null);
    if (
      primaryOverride.trim() !== "" &&
      !/^#[0-9a-fA-F]{6}$/.test(primaryOverride.trim())
    ) {
      setError(
        "Format warna utama kustom harus hex 6 digit (#RRGGBB). Periksa di Kustomisasi atau kosongkan.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const override: {
        primary?: string;
        radiusPreset?: DesignRadiusPreset;
        effectLevel?: DesignEffectLevel;
        colorMode?: DesignColorMode;
        backgroundPattern?: string;
        backgroundPatternTone?: DesignBackgroundPatternTone;
        backgroundPatternCombo?: DesignPagePatternEntry[];
        enabledPlugins?: DesignPluginId[];
        templatePackId?: string;
        customPalette?: DesignCustomPalette;
        typography?: DesignCustomTypography;
        sharedCss?: string;
        sandboxMode?: DesignSandboxMode;
        sandboxDependencies?: Record<string, string>;
      } = {};
      if (primaryOverride.trim()) {
        override.primary = primaryOverride.trim();
      }
      if (radiusPreset !== "medium") {
        override.radiusPreset = radiusPreset;
      }
      override.effectLevel = effectLevel;
      const naturalMode = isCustomStyle
        ? "light"
        : (activeFoundation?.tokens.mode ?? activeStyle.nativeTokens.mode);
      if (colorModeOverride !== null || effectiveColorMode !== naturalMode) {
        override.colorMode = effectiveColorMode;
      }
      if (!isCustomStyle && activePattern.id !== "none") {
        override.backgroundPattern = activePattern.id;
      }
      if (!isCustomStyle && backgroundPatternTone !== "neutral") {
        override.backgroundPatternTone = backgroundPatternTone;
      }
      if (!isCustomStyle && backgroundPatternCombo.length > 0) {
        override.backgroundPatternCombo = backgroundPatternCombo;
      }
      if (enabledPlugins.length > 0) {
        override.enabledPlugins = enabledPlugins;
      }
      if (appliedTemplateSlug) {
        override.templatePackId = appliedTemplateSlug;
      }
      if (!foundationSlug && customPaletteOverride) {
        override.customPalette = customPaletteOverride;
      }
      if (typographyOverride) {
        override.typography = typographyOverride;
      }
      if (sharedCssOverride?.trim()) {
        override.sharedCss = sharedCssOverride.trim();
      }
      if (isCustomStyle && sandboxMode === "open_sandbox") {
        override.sandboxMode = "open_sandbox";
        const parsedDeps = parseSandboxDepsInput(sandboxDepsText);
        if (parsedDeps) {
          override.sandboxDependencies = parsedDeps;
        }
      }

      const trimmedBrief = userBrief.trim();
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platform,
            foundation_slug: foundationSlug,
            ui_style: uiStyle,
            tokens_override:
              Object.keys(override).length > 0 ? override : undefined,
            ...(trimmedBrief ? { user_brief: trimmedBrief } : {}),
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal memulai desain."),
        );
        return;
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server saat memulai desain.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-3 py-5 sm:px-4 sm:py-10">
      {!isCustomStyle && <link rel="stylesheet" href={catalogFontsHref} />}
      {scopedPreviewCss && <style>{scopedPreviewCss}</style>}

      {!hasDesignKitConnected && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 border-warning/40 bg-warning/10 p-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Plug
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="text-xs min-w-0">
              <p className="font-semibold text-foreground">
                Belum ada agent terhubung ke MCP DesignKit
              </p>
              <p className="text-[11px] text-muted">
                Tambahkan scope <code className="font-mono">designkit</code> lalu
                hubungkan agent agar arahan dan referensi ini langsung dibaca saat
                merancang halaman.
              </p>
            </div>
          </div>
          <Link
            href={`/designkit/connect?projectId=${projectId}`}
            className={buttonVariants({
              variant: "secondary",
              size: "compact",
            })}
          >
            Hubungkan DesignKit
          </Link>
        </Card>
      )}

      <div className="text-center space-y-1.5">
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground">
          Mau desain tampilan seperti apa?
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Tulis gaya UI yang Anda mau dan tempel/lampirkan gambar contoh template maupun palet warna, atau pilih preset Gaya &amp; Palet secara opsional.
        </p>
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "rounded-[12px] border bg-surface p-3 sm:p-4 shadow-sm transition-colors focus-within:border-accent/70",
          isDragging
            ? "border-accent bg-accent/5 ring-2 ring-accent/30"
            : "border-border",
        )}
      >
        <label htmlFor="design-user-brief" className="sr-only">
          Arahan desain dan instruksi referensi untuk AI agent
        </label>
        <Textarea
          id="design-user-brief"
          aria-label="Arahan desain untuk AI agent"
          placeholder="Contoh: Gunakan gaya neo brutalism / minimalis clean sesuai contoh template terlampir, dan ikuti warna dari gambar palet... (bisa langsung tempel Ctrl+V atau seret gambar ke kotak ini)"
          value={userBrief}
          onChange={(e) => setUserBrief(e.target.value)}
          onPaste={handlePaste}
          maxLength={DESIGN_BRIEF_MAX_LENGTH}
          rows={4}
          className="border-0 bg-transparent px-1 py-1 text-[13px] sm:text-sm leading-relaxed focus-visible:outline-none resize-none min-h-[96px] sm:min-h-[120px] max-h-[260px] overflow-y-auto"
        />

        {isDragging && (
          <p className="rounded-[8px] border border-dashed border-accent bg-accent/10 px-3 py-2 text-center text-xs font-medium text-foreground">
            Lepaskan file di sini untuk melampirkan sebagai referensi desain
          </p>
        )}

        <DesignReferenceStrip
          projectId={projectId}
          references={references}
          uploadingCount={uploadingCount}
          deletingIds={deletingIds}
          onDelete={handleDeleteReference}
        />

        {error && (
          <div
            role="alert"
            className="mt-2.5 flex items-start gap-2 rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[11px] font-medium text-muted">
              Platform:
            </span>
            <button
              type="button"
              aria-pressed={platform === "web"}
              onClick={() => setPlatform("web")}
              className={cn(
                "inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                platform === "web"
                  ? "border-accent bg-accent/15 text-foreground font-medium"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              Web Responsif
            </button>
            <button
              type="button"
              aria-pressed={platform === "mobile"}
              onClick={() => setPlatform("mobile")}
              className={cn(
                "inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                platform === "mobile"
                  ? "border-accent bg-accent/15 text-foreground font-medium"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Aplikasi Mobile
            </button>
            <button
              type="button"
              aria-pressed={platform === "both"}
              onClick={() => setPlatform("both")}
              className={cn(
                "inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                platform === "both"
                  ? "border-accent bg-accent/15 text-foreground font-medium"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Web + Mobile
            </button>
          </div>

          <div
            role="group"
            aria-label="Mode tampilan terang atau gelap"
            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated p-0.5"
          >
            <button
              type="button"
              aria-pressed={effectiveColorMode === "light"}
              onClick={() => setColorModeOverride("light")}
              className={cn(
                "inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                effectiveColorMode === "light"
                  ? "bg-accent text-accent-foreground shadow-xs"
                  : "text-muted hover:text-foreground",
              )}
            >
              <Sun className="h-3 w-3" aria-hidden="true" />
              Terang
            </button>
            <button
              type="button"
              aria-pressed={effectiveColorMode === "dark"}
              onClick={() => setColorModeOverride("dark")}
              className={cn(
                "inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                effectiveColorMode === "dark"
                  ? "bg-accent text-accent-foreground shadow-xs"
                  : "text-muted hover:text-foreground",
              )}
            >
              <Moon className="h-3 w-3" aria-hidden="true" />
              Gelap
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPickerMode("customize")}
            className="inline-flex max-w-full min-w-0 min-h-[44px] sm:min-h-[32px] items-center gap-2 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] text-foreground hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent"
            title="Lihat pratinjau paduan atau ubah palet warna, sudut, dan pola latar"
          >
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              {(hasValidPrimaryOverride
                ? [
                    primaryOverride.trim(),
                    ...(activeFoundation
                      ? activeFoundation.swatches
                      : isCustomStyle
                        ? [
                            previewTokens.color.bg,
                            previewTokens.color.accent,
                          ]
                        : activeStyle.swatches.slice(1)),
                  ]
                : activeFoundation
                  ? activeFoundation.swatches
                  : isCustomStyle
                    ? [
                        previewTokens.color.primary,
                        previewTokens.color.accent,
                        previewTokens.color.surfaceAlt,
                      ]
                    : activeStyle.swatches
              )
                .slice(0, 3)
                .map((hex, idx) => (
                  <span
                    key={`${uiStyle}-dot-${idx}`}
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: hex }}
                  />
                ))}
            </span>
            <span className="truncate max-w-[260px] font-medium">
              {isCustomStyle ? "Bebas (Referensi)" : activeStyle.name} ·{" "}
              {activeFoundation
                ? activeFoundation.name
                : isCustomStyle
                  ? (customPaletteOverride?.name ?? "Palet Referensi")
                  : "Warna Asli Gaya"}
              {hasValidPrimaryOverride
                ? ` · ${primaryOverride.trim().toUpperCase()}`
                : ""}
            </span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_REFERENCE_FILE_ATTR}
              aria-label="Pilih file referensi desain"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void uploadReferenceFiles(e.target.files);
                  e.target.value = "";
                }
              }}
            />

            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={
                uploadingCount > 0 || references.length >= MAX_DESIGN_REFERENCES
              }
              className="min-h-[44px] sm:min-h-[34px]"
              title="Lampirkan gambar (PNG/JPEG/WebP) atau dokumen teks/kode (SVG/HTML/CSS/MD/TXT/JSON), maks 5 file @ 2 MB"
            >
              <Paperclip className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>
                Lampirkan
                {references.length > 0
                  ? ` (${references.length}/${MAX_DESIGN_REFERENCES})`
                  : ""}
              </span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPickerMode("foundation")}
              className="min-h-[44px] sm:min-h-[34px]"
            >
              <Palette className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span className="truncate max-w-[160px]">
                Palet:{" "}
                {activeFoundation
                  ? activeFoundation.name
                  : isCustomStyle
                    ? (customPaletteOverride?.name ?? "Bebas (Referensi)")
                    : "Asli Gaya"}
              </span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPickerMode("style")}
              className="min-h-[44px] sm:min-h-[34px]"
            >
              <Layers className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span className="truncate max-w-[170px]">
                Gaya:{" "}
                {isCustomStyle
                  ? "Bebas (Referensi)"
                  : `${activeStyle.number}. ${activeStyle.name}`}
              </span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPickerMode("customize")}
              className="min-h-[44px] sm:min-h-[34px]"
            >
              <SlidersHorizontal
                className="h-3.5 w-3.5 text-muted"
                aria-hidden="true"
              />
              <span>Kustomisasi</span>
            </Button>
          </div>

          <div className="ml-auto flex items-center gap-2.5">
            <span className="text-[11px] tabular-nums text-muted">
              {userBrief.length}/{DESIGN_BRIEF_MAX_LENGTH}
            </span>
            <Button
              onClick={handleStart}
              disabled={submitting || uploadingCount > 0}
              size="sm"
              className="min-h-[44px] sm:min-h-[36px] px-4"
            >
              {submitting ? "Memulai desain..." : "Mulai desain"}
            </Button>
          </div>
        </div>
      </div>

      {isCustomStyle ? (
        <div className="space-y-3">
          <div className="rounded-[12px] border border-border bg-surface p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] font-semibold text-accent">
                  Mode Bebas Aktif
                </span>
                <h3 className="text-xs sm:text-sm font-bold text-foreground">
                  Ikuti Teks Arahan, Contoh Template &amp; Gambar Palet
                </h3>
              </div>
              <p className="text-[11px] sm:text-xs text-muted">
                Tanpa mengunci CSS Style Kit bawaan: agent akan membaca arahan visual serta file lampiran Anda (dan mengekstrak palet warna ke token proyek).
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPickerMode("style")}
              className="min-h-[44px] sm:min-h-[34px] shrink-0"
            >
              Pilih Preset Opsional
            </Button>
          </div>
          <DesignTemplatePicker
            activePackSlug={appliedTemplateSlug}
            disabled={submitting}
            canExportCurrent
            onApplyPack={handleApplyTemplatePack}
            onDetachPack={handleDetachTemplatePack}
            onBuildCurrentPackPayload={(name) =>
              serializeProjectToTemplatePack({
                name,
                platform,
                foundationSlug,
                uiStyle,
                userBrief,
                customPalette: foundationSlug ? null : customPaletteOverride,
                typography: typographyOverride,
                sharedCss: sharedCssOverride,
                enabledPlugins,
                effectLevel,
                radiusPreset,
                colorMode: effectiveColorMode,
                sandboxMode,
                sandboxDependencies: parseSandboxDepsInput(sandboxDepsText),
              })
            }
          />
          <PluginPicker
            value={enabledPlugins}
            onChange={setEnabledPlugins}
            disabled={submitting}
          />
          <OpenSandboxToggleCard
            mode={sandboxMode}
            depsText={sandboxDepsText}
            disabled={submitting}
            onChangeMode={setSandboxMode}
            onChangeDepsText={setSandboxDepsText}
          />
          <DesignMediaManager projectId={projectId} compact />
        </div>
      ) : (
        <>
          {appliedTemplateSlug && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-accent/40 bg-surface px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">
                  Template Pack aktif:{" "}
                  <code className="font-mono text-accent">{appliedTemplateSlug}</code>
                </p>
                <p className="text-[11px] text-muted">
                  Pack diterapkan ke proyek gaya resmi; Anda dapat mencopotnya kapan saja sebelum memulai desain.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={handleDetachTemplatePack}
                className="min-h-[44px] sm:min-h-[32px] shrink-0"
              >
                Copot Pack Aktif
              </Button>
            </div>
          )}
          <BackgroundPatternPicker
            uiStyle={uiStyle}
            value={activePattern.id}
            onChange={setBackgroundPattern}
            tone={backgroundPatternTone}
            onChangeTone={setBackgroundPatternTone}
            colorMode={effectiveColorMode}
            combo={backgroundPatternCombo}
            onChangeCombo={setBackgroundPatternCombo}
            compact
          />

          <div
            data-theme={previewTokens.mode === "dark" ? "dark" : undefined}
            data-vk-pattern={activePattern.id !== "none" ? activePattern.id : undefined}
            data-vk-pattern-tone={
              activePattern.id !== "none" ? backgroundPatternTone : undefined
            }
            className={cn(
              "vk-setup-preview p-3 transition-all",
              `vk-style-${activeStyle.slug}`,
            )}
            style={{
              borderRadius: "var(--vk-dna-radius-card, 12px)",
              border:
                "var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border))",
            }}
          >
            <div
              className={cn(
                previewClasses.cardClass,
                "flex flex-wrap items-center justify-between gap-3",
              )}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center justify-center"
                    style={{ color: "var(--vk-color-primary)" }}
                    dangerouslySetInnerHTML={{ __html: previewIconSvg }}
                  />
                  <h3
                    className="truncate text-xs sm:text-sm font-bold"
                    style={{
                      fontFamily: "var(--vk-font-display)",
                      margin: 0,
                      lineHeight: 1.25,
                    }}
                  >
                    Pratinjau: {activeStyle.number}. {activeStyle.name} ·{" "}
                    {activeFoundation ? activeFoundation.name : "Warna Asli Gaya"}
                  </h3>
                  <span className={previewClasses.badgeClass}>
                    {activeStyle.category}
                  </span>
                </div>
                <p
                  className="text-[11px]"
                  style={{
                    fontFamily: "var(--vk-font-body)",
                    color: "var(--vk-color-muted)",
                    margin: 0,
                  }}
                >
                  {previewTokens.mode === "dark" ? "Mode Gelap" : "Mode Terang"} ·{" "}
                  {activeStyle.fontDisplayName} · Latar: {activePattern.label}
                  {activePattern.id !== "none"
                    ? ` (${backgroundPatternTone === "colored" ? "Berwarna" : "Netral"})`
                    : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewClicked(true);
                    if (previewTimerRef.current !== null) {
                      window.clearTimeout(previewTimerRef.current);
                    }
                    previewTimerRef.current = window.setTimeout(
                      () => setPreviewClicked(false),
                      1200,
                    );
                  }}
                  className={cn(
                    previewClasses.primaryBtnClass,
                    "min-h-[44px] sm:min-h-[34px]",
                    previewClicked && "vk-btn-pressed is-pressed",
                  )}
                >
                  {previewClicked ? "Aktif" : "Tombol Utama"}
                </button>

                <button
                  type="button"
                  onClick={() => setPickerMode("customize")}
                  className={cn(
                    previewClasses.secondaryBtnClass,
                    "min-h-[44px] sm:min-h-[34px]",
                  )}
                >
                  Ubah
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {pickerMode && (
        <DesignPickerModal
          mode={pickerMode}
          onChangeMode={setPickerMode}
          onClose={() => setPickerMode(null)}
          foundations={foundations}
          foundationSlug={foundationSlug}
          onSelectFoundation={handleSelectFoundation}
          uiStyle={uiStyle}
          onSelectStyle={handleSelectStyle}
          primaryOverride={primaryOverride}
          onChangePrimaryOverride={setPrimaryOverride}
          radiusPreset={radiusPreset}
          onChangeRadiusPreset={setRadiusPreset}
          effectLevel={effectLevel}
          onChangeEffectLevel={setEffectLevel}
          colorMode={effectiveColorMode}
          onChangeColorMode={setColorModeOverride}
          backgroundPattern={activePattern.id}
          onChangeBackgroundPattern={setBackgroundPattern}
          backgroundPatternTone={backgroundPatternTone}
          onChangeBackgroundPatternTone={setBackgroundPatternTone}
          backgroundPatternCombo={backgroundPatternCombo}
          onChangeBackgroundPatternCombo={setBackgroundPatternCombo}
          activeFoundation={activeFoundation}
          activeStyle={activeStyle}
          previewTokens={previewTokens}
          platform={platform}
        />
      )}
    </div>
  );
}
