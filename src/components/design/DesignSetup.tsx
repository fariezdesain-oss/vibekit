"use client";

import {
  AlertCircle,
  Layers,
  Monitor,
  Palette,
  Paperclip,
  Plug,
  SlidersHorizontal,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import {
  DesignPickerModal,
  type DesignPickerMode,
} from "@/components/design/DesignPickerModal";
import { DesignReferenceStrip } from "@/components/design/DesignReferenceStrip";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  ACCEPT_REFERENCE_FILE_ATTR,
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
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import {
  buildCatalogGoogleFontsHref,
  resolveDesignTokens,
} from "@/design/tokens";
import { readApiErrorMessage, readJsonSafe } from "@/lib/http-client";
import type {
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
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
  const brandFoundations = useMemo(
    () => foundations.filter((f) => f.category === "brand"),
    [foundations],
  );

  const [platform, setPlatform] = useState<DesignPlatform>(defaultPlatform);
  const [foundationSlug, setFoundationSlug] = useState<string>(
    brandFoundations[0]?.slug ?? foundations[0]?.slug ?? "ramp",
  );
  const [uiStyle, setUiStyle] = useState<DesignUiStyleSlug>("minimalism");
  const [primaryOverride, setPrimaryOverride] = useState("");
  const [radiusPreset, setRadiusPreset] =
    useState<DesignRadiusPreset>("medium");
  const [effectLevel, setEffectLevel] =
    useState<DesignEffectLevel>("balanced");
  const [userBrief, setUserBrief] = useState("");
  const [references, setReferences] =
    useState<DesignReferenceMeta[]>(initialReferences);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pickerMode, setPickerMode] = useState<DesignPickerMode | null>(null);
  const [previewClicked, setPreviewClicked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeFoundation = useMemo(
    () =>
      foundations.find((f) => f.slug === foundationSlug) ?? foundations[0]!,
    [foundations, foundationSlug],
  );

  const activeStyle = useMemo(
    () => resolveDesignUiStyleBySlug(uiStyle),
    [uiStyle],
  );

  const previewTokens = useMemo(() => {
    const validPrimary = /^#[0-9a-fA-F]{6}$/.test(primaryOverride.trim())
      ? primaryOverride.trim()
      : undefined;
    return resolveDesignTokens(
      activeFoundation,
      {
        ...(validPrimary ? { primary: validPrimary } : {}),
        ...(radiusPreset !== "medium" ? { radiusPreset } : {}),
      },
      uiStyle,
    );
  }, [activeFoundation, primaryOverride, radiusPreset, uiStyle]);

  const catalogFontsHref = useMemo(
    () => buildCatalogGoogleFontsHref(foundations),
    [foundations],
  );

  const scopedPreviewCss = useMemo(
    () =>
      renderScopedStylePreviewCss({
        tokens: previewTokens,
        platform,
        uiStyle: activeStyle.slug,
        effectLevel,
        scopeClass: "vk-setup-preview",
      }),
    [previewTokens, platform, activeStyle.slug, effectLevel],
  );

  const isTranslucentStyle =
    activeStyle.slug === "glassmorphism" ||
    activeStyle.slug === "liquid-glass" ||
    activeStyle.slug === "spatial-ui";

  async function uploadReferenceFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setError(null);
    const remainingSlots = MAX_DESIGN_REFERENCES - references.length;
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
          `Format "${file.name}" belum didukung. Gunakan PNG, JPEG, WebP, SVG, PDF, HTML, CSS, Markdown, TXT, atau JSON.`,
        );
        return;
      }
    }

    setUploadingCount((prev) => prev + candidates.length);
    try {
      const formData = new FormData();
      for (const file of candidates) {
        formData.append("files", file);
      }

      const res = await fetch(
        `/api/designkit/projects/${projectId}/references`,
        {
          method: "POST",
          body: formData,
        },
      );

      if (!res.ok) {
        setError(
          await readApiErrorMessage(res, "Gagal mengunggah file referensi."),
        );
        return;
      }

      const json = await readJsonSafe<{
        references?: DesignReferenceMeta[];
      }>(res);
      if (json?.references && json.references.length > 0) {
        setReferences((prev) => [...prev, ...json.references!]);
      }

      if (ignoredOverflow) {
        setError(
          `Sebagian file dilewati karena batas maksimal ${MAX_DESIGN_REFERENCES} lampiran per project.`,
        );
      }
    } catch {
      setError("Gagal terhubung ke server saat mengunggah file referensi.");
    } finally {
      setUploadingCount((prev) => Math.max(0, prev - candidates.length));
    }
  }

  async function handleDeleteReference(refId: string) {
    setError(null);
    setDeletingId(refId);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/references/${refId}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        setError(
          await readApiErrorMessage(res, "Gagal menghapus file referensi."),
        );
        return;
      }
      setReferences((prev) => prev.filter((item) => item.id !== refId));
    } catch {
      setError("Gagal terhubung ke server saat menghapus lampiran.");
    } finally {
      setDeletingId(null);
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
      } = {};
      if (primaryOverride.trim()) {
        override.primary = primaryOverride.trim();
      }
      if (radiusPreset !== "medium") {
        override.radiusPreset = radiusPreset;
      }
      if (effectLevel !== "balanced") {
        override.effectLevel = effectLevel;
      }

      const trimmedBrief = userBrief.trim();
      const res = await fetch(`/api/designkit/projects/${projectId}`, {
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
      });
      if (!res.ok) {
        setError(await readApiErrorMessage(res, "Gagal memulai desain."));
        return;
      }
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server saat memulai desain.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-3 py-5 sm:px-4 sm:py-10">
      <link rel="stylesheet" href={catalogFontsHref} />
      <style>{scopedPreviewCss}</style>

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
          Tulis arahan visual atau lampirkan file referensi (opsional), lalu pilih
          platform, fondasi, dan gaya UI/UX untuk dikirim ke agent.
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
          placeholder="Opsional: Jelaskan tampilan yang kamu inginkan, nuansa, tata letak, atau tempel/seret screenshot & file referensi ke kotak ini..."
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
          deletingId={deletingId}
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
                "inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent",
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
                "inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent",
                platform === "mobile"
                  ? "border-accent bg-accent/15 text-foreground font-medium"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Aplikasi Mobile
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPickerMode("customize")}
            className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-2 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] text-foreground hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent"
            title="Lihat pratinjau paduan atau ubah warna dan sudut"
          >
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              {activeFoundation.swatches.slice(0, 3).map((hex, idx) => (
                <span
                  key={`${activeFoundation.slug}-dot-${idx}`}
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </span>
            <span className="truncate max-w-[200px] font-medium">
              {activeFoundation.name} x {activeStyle.name}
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
              title="Lampirkan gambar (PNG/JPEG/WebP) atau dokumen (PDF/SVG/HTML/CSS/MD/TXT/JSON), maks 5 file @ 2 MB"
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
              <span className="truncate max-w-[140px]">
                Fondasi: {activeFoundation.name}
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
                Gaya: {activeStyle.number}. {activeStyle.name}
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

      <div
        className={cn(
          "vk-setup-preview rounded-[12px] border border-border p-3 transition-all",
          `vk-style-${activeStyle.slug}`,
        )}
      >
        <div
          className="card flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-all"
          style={{
            backgroundColor: isTranslucentStyle
              ? "color-mix(in srgb, var(--vk-color-surface) 78%, transparent)"
              : "var(--vk-color-surface)",
          }}
        >
          <div className="min-w-0">
            <p
              className="truncate text-xs sm:text-sm font-bold"
              style={{ color: "var(--vk-color-text)" }}
            >
              Pratinjau: {activeFoundation.name} x {activeStyle.name}
            </p>
            <p
              className="text-[11px]"
              style={{ color: "var(--vk-color-muted)" }}
            >
              {previewTokens.mode === "dark" ? "Mode Gelap" : "Mode Terang"} ·{" "}
              {activeFoundation.fontDisplayName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPreviewClicked(true);
                setTimeout(() => setPreviewClicked(false), 1200);
              }}
              className="min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--vk-color-primary)",
                color: "var(--vk-color-primary-contrast)",
              }}
            >
              {previewClicked ? "Aktif" : "Tombol Utama"}
            </button>

            <button
              type="button"
              onClick={() => setPickerMode("customize")}
              className="min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--vk-color-surface-alt)",
                color: "var(--vk-color-text)",
              }}
            >
              Ubah
            </button>
          </div>
        </div>
      </div>

      {pickerMode && (
        <DesignPickerModal
          mode={pickerMode}
          onChangeMode={setPickerMode}
          onClose={() => setPickerMode(null)}
          foundations={foundations}
          foundationSlug={foundationSlug}
          onSelectFoundation={setFoundationSlug}
          uiStyle={uiStyle}
          onSelectStyle={setUiStyle}
          primaryOverride={primaryOverride}
          onChangePrimaryOverride={setPrimaryOverride}
          radiusPreset={radiusPreset}
          onChangeRadiusPreset={setRadiusPreset}
          effectLevel={effectLevel}
          onChangeEffectLevel={setEffectLevel}
          activeFoundation={activeFoundation}
          activeStyle={activeStyle}
          previewTokens={previewTokens}
          platform={platform}
        />
      )}
    </div>
  );
}
