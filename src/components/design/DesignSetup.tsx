"use client";

import {
  Layers,
  Monitor,
  Palette,
  Plug,
  Search,
  Smartphone,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FoundationCard } from "@/components/design/FoundationCard";
import { UiStylePicker } from "@/components/design/UiStylePicker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { readApiErrorMessage } from "@/lib/http-client";
import type {
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface DesignSetupProps {
  projectId: string;
  defaultPlatform: DesignPlatform;
  foundations: DesignFoundationSeed[];
  hasDesignKitConnected: boolean;
}

const RADIUS_OPTIONS: Array<{ value: DesignRadiusPreset; label: string }> = [
  { value: "sharp", label: "Tajam" },
  { value: "medium", label: "Sedang" },
  { value: "round", label: "Bulat" },
];

export function DesignSetup({
  projectId,
  defaultPlatform,
  foundations,
  hasDesignKitConnected,
}: DesignSetupProps) {
  const router = useRouter();
  const brandFoundations = useMemo(
    () => foundations.filter((f) => f.category === "brand"),
    [foundations],
  );
  const classicFoundations = useMemo(
    () => foundations.filter((f) => f.category === "classic"),
    [foundations],
  );

  const [foundationTab, setFoundationTab] = useState<"brand" | "classic">(
    brandFoundations.length > 0 ? "brand" : "classic",
  );
  const [foundationQuery, setFoundationQuery] = useState("");
  const [platform, setPlatform] = useState<DesignPlatform>(defaultPlatform);
  const [foundationSlug, setFoundationSlug] = useState<string>(
    brandFoundations[0]?.slug ?? foundations[0]?.slug ?? "ramp",
  );
  const [uiStyle, setUiStyle] = useState<DesignUiStyleSlug>("minimalism");
  const [primaryOverride, setPrimaryOverride] = useState("");
  const [radiusPreset, setRadiusPreset] =
    useState<DesignRadiusPreset>("medium");
  const [previewClicked, setPreviewClicked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleFoundations = useMemo(() => {
    const base =
      foundationTab === "brand" && brandFoundations.length > 0
        ? brandFoundations
        : classicFoundations.length > 0
          ? classicFoundations
          : foundations;
    const q = foundationQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.fontDisplayName.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    );
  }, [
    foundationTab,
    brandFoundations,
    classicFoundations,
    foundations,
    foundationQuery,
  ]);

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
        scopeClass: "vk-setup-preview",
      }),
    [previewTokens, platform, activeStyle.slug],
  );

  const isTranslucentStyle =
    activeStyle.slug === "glassmorphism" ||
    activeStyle.slug === "liquid-glass" ||
    activeStyle.slug === "spatial-ui";

  async function handleStart() {
    setError(null);
    setSubmitting(true);
    try {
      const override: { primary?: string; radiusPreset?: DesignRadiusPreset } =
        {};
      if (primaryOverride.trim()) {
        override.primary = primaryOverride.trim();
      }
      if (radiusPreset !== "medium") {
        override.radiusPreset = radiusPreset;
      }

      const res = await fetch(`/api/designkit/projects/${projectId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          foundation_slug: foundationSlug,
          ui_style: uiStyle,
          tokens_override:
            Object.keys(override).length > 0 ? override : undefined,
        }),
      });
      if (!res.ok) {
        setError(await readApiErrorMessage(res, "Gagal memulai desain."));
        return;
      }
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 sm:gap-6 px-3 py-4 sm:px-4 sm:py-6">
      <link rel="stylesheet" href={catalogFontsHref} />
      <style>{scopedPreviewCss}</style>
      {!hasDesignKitConnected && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-warning/40 bg-warning/10 p-3 sm:p-4">
          <div className="flex items-start gap-2 sm:gap-3">
            <Plug className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 text-warning shrink-0" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold text-foreground">
                Belum ada agent terhubung ke MCP DesignKit
              </p>
              <p className="text-[11px] sm:text-xs text-muted">
                Tambahkan scope <code className="font-mono">designkit</code> ke
                token Anda lalu daftarkan server MCP{" "}
                <code className="font-mono">designkit</code> di agent agar agent
                bisa merancang halaman otomatis.
              </p>
            </div>
          </div>
          <Link
            href={`/designkit/connect?projectId=${projectId}`}
            className={buttonVariants({ variant: "secondary", size: "compact" })}
          >
            Hubungkan DesignKit
          </Link>
        </Card>
      )}

      <div>
        <h1 className="text-lg sm:text-2xl font-bold text-foreground">
          Mulai Desain di DesignKit
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Tentukan platform, pilih Foundation terlebih dahulu, lalu padukan
          dengan salah satu dari 34 gaya UI/UX sebelum AI agent menyusun desain.
        </p>
      </div>

      <section className="space-y-2.5 sm:space-y-3">
        <h2 className="text-xs sm:text-sm font-semibold text-foreground">
          1. Pilih Jenis Desain
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setPlatform("web")}
            className={cn(
              "flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 rounded-[10px] sm:rounded-[12px] border p-2.5 sm:p-4 text-left transition-all cursor-pointer",
              platform === "web"
                ? "border-accent bg-accent/10 ring-1 ring-accent"
                : "border-border bg-surface hover:border-accent/50",
            )}
          >
            <Monitor className="h-5 w-5 sm:h-8 sm:w-8 text-accent shrink-0" />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-foreground">Web Responsif</p>
              <p className="text-[10.5px] sm:text-xs text-muted leading-snug">
                Desktop 1440px, Tablet 768px, dan Ponsel 390px dari satu HTML
                responsif.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPlatform("mobile")}
            className={cn(
              "flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 rounded-[10px] sm:rounded-[12px] border p-2.5 sm:p-4 text-left transition-all cursor-pointer",
              platform === "mobile"
                ? "border-accent bg-accent/10 ring-1 ring-accent"
                : "border-border bg-surface hover:border-accent/50",
            )}
          >
            <Smartphone className="h-5 w-5 sm:h-8 sm:w-8 text-accent shrink-0" />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-foreground">Aplikasi Mobile</p>
              <p className="text-[10.5px] sm:text-xs text-muted leading-snug">
                Frame ponsel 390x844 / 360x800 dengan navigasi bawah & area aman
                sentuh.
              </p>
            </div>
          </button>
        </div>
      </section>

      <section className="space-y-2.5 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <h2 className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 sm:gap-2">
            <Palette className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
            2. Tentukan Foundation Terlebih Dahulu
          </h2>
          <span className="text-[11px] sm:text-xs text-muted">
            Dipilih: <strong className="text-foreground">{activeFoundation.name}</strong> ({activeFoundation.fontDisplayName})
          </span>
        </div>

        <div className="rounded-[10px] sm:rounded-[12px] border border-border bg-surface p-2.5 sm:p-3 space-y-2.5 sm:space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Kategori Foundation"
              className="inline-flex rounded-[8px] sm:rounded-[10px] border border-border bg-background p-0.5 sm:p-1 self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={foundationTab === "brand"}
                onClick={() => setFoundationTab("brand")}
                className={cn(
                  "h-7 sm:min-h-[36px] rounded-[6px] sm:rounded-[8px] px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer",
                  foundationTab === "brand"
                    ? "bg-surface text-foreground shadow-sm border border-border"
                    : "text-muted hover:text-foreground",
                )}
              >
                Foundation ({brandFoundations.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={foundationTab === "classic"}
                onClick={() => setFoundationTab("classic")}
                className={cn(
                  "h-7 sm:min-h-[36px] rounded-[6px] sm:rounded-[8px] px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer",
                  foundationTab === "classic"
                    ? "bg-surface text-foreground shadow-sm border border-border"
                    : "text-muted hover:text-foreground",
                )}
              >
                Klasik ({classicFoundations.length})
              </button>
            </div>

            <div className="relative sm:w-64">
              <Search
                className="pointer-events-none absolute left-2.5 sm:left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={foundationQuery}
                onChange={(e) => setFoundationQuery(e.target.value)}
                placeholder="Cari foundation atau font..."
                aria-label="Cari foundation"
                className="h-8 sm:min-h-[38px] w-full rounded-[8px] sm:rounded-[10px] border border-border bg-background pl-8 pr-3 py-1 text-[11px] sm:text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
              />
            </div>
          </div>

          <div className="max-h-[240px] sm:max-h-[280px] overflow-y-auto space-y-1 pr-1">
            {visibleFoundations.map((f) => (
              <FoundationCard
                key={f.slug}
                foundation={f}
                selected={foundationSlug === f.slug}
                onSelect={() => setFoundationSlug(f.slug)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-2.5 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <h2 className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 sm:gap-2">
            <Layers className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
            3. Pilih Gaya UI/UX (34 Pilihan)
          </h2>
          <span className="text-[11px] sm:text-xs text-muted">
            Dipilih:{" "}
            <strong className="text-foreground">
              {activeStyle.number}. {activeStyle.name}
            </strong>
          </span>
        </div>

        <UiStylePicker value={uiStyle} onChange={setUiStyle} />
      </section>

      <section className="space-y-2.5 sm:space-y-3">
        <h2 className="text-xs sm:text-sm font-semibold text-foreground">
          4. Pratinjau Paduan (Foundation + Gaya UI/UX + Tombol Interaktif)
        </h2>
        <div
          className={cn(
            "vk-setup-preview rounded-[10px] sm:rounded-[12px] border border-border p-3 sm:p-5 transition-all",
            `vk-style-${activeStyle.slug}`,
          )}
        >
          <div
            className="card p-3 sm:p-4 space-y-2.5 sm:space-y-3 transition-all"
            style={{
              backgroundColor: isTranslucentStyle
                ? "color-mix(in srgb, var(--vk-color-surface) 78%, transparent)"
                : "var(--vk-color-surface)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  className="text-base font-bold"
                  style={{ color: "var(--vk-color-text)" }}
                >
                  {activeFoundation.name} x {activeStyle.name}
                </h3>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--vk-color-muted)" }}
                >
                  {activeStyle.summary}
                </p>
              </div>
              <span
                className="px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: "var(--vk-color-surface-alt)",
                  color: "var(--vk-color-text)",
                  borderRadius: "var(--vk-radius-sm)",
                  border: "1px solid var(--vk-color-border)",
                }}
              >
                {previewTokens.mode === "dark" ? "Gelap" : "Terang"} · {activeFoundation.fontDisplayName}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPreviewClicked(true);
                  setTimeout(() => setPreviewClicked(false), 1200);
                }}
                className="px-4 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--vk-color-primary)",
                  color: "var(--vk-color-primary-contrast)",
                }}
              >
                {previewClicked ? "Tombol Interaktif Aktif!" : "Uji Tombol Utama"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreviewClicked(true);
                  setTimeout(() => setPreviewClicked(false), 1200);
                }}
                className="px-3.5 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--vk-color-surface-alt)",
                  color: "var(--vk-color-text)",
                }}
              >
                Aksi Sekunder
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2.5 sm:space-y-3">
        <h2 className="text-xs sm:text-sm font-semibold text-foreground">
          5. Penyesuaian Opsional
        </h2>
        <Card className="grid grid-cols-1 gap-3 sm:gap-4 p-3 sm:p-4 sm:grid-cols-2">
          <div className="space-y-1 sm:space-y-1.5">
            <label
              htmlFor="primary-override"
              className="text-[11px] sm:text-xs font-medium text-foreground"
            >
              Warna Utama Kustom (Hex opsional)
            </label>
            <Input
              id="primary-override"
              placeholder="#2563EB (kosongkan untuk bawaan fondasi)"
              value={primaryOverride}
              onChange={(e) => setPrimaryOverride(e.target.value)}
            />
            <p className="text-[10.5px] sm:text-[11px] text-muted">
              Server otomatis memeriksa kontras teks &gt;= 4.5:1.
            </p>
          </div>

          <div className="space-y-1 sm:space-y-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-foreground block">
              Kebulatan Sudut
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2">
              {RADIUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRadiusPreset(opt.value)}
                  className={cn(
                    "rounded-[8px] sm:rounded-[10px] border px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer",
                    radiusPreset === opt.value
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border bg-surface text-muted hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </section>

      {error && <p className="text-xs sm:text-sm text-danger">{error}</p>}

      <div className="flex justify-end">
        <Button onClick={handleStart} disabled={submitting}>
          <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          {submitting ? "Memulai desain..." : "Mulai desain"}
        </Button>
      </div>
    </div>
  );
}
