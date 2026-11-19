"use client";

import { Monitor, Palette, Plug, Smartphone, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FoundationCard } from "@/components/design/FoundationCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DesignFoundationSeed } from "@/design/foundations/catalog";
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
  const [platform, setPlatform] = useState<DesignPlatform>(defaultPlatform);
  const [foundationSlug, setFoundationSlug] = useState<string>(
    foundations[0]?.slug ?? "netral-bersih",
  );
  const [primaryOverride, setPrimaryOverride] = useState("");
  const [radiusPreset, setRadiusPreset] =
    useState<DesignRadiusPreset>("medium");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          tokens_override:
            Object.keys(override).length > 0 ? override : undefined,
        }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(json.error?.message ?? "Gagal memulai desain.");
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
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
      {!hasDesignKitConnected && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-warning/40 bg-warning/10 p-4">
          <div className="flex items-start gap-3">
            <Plug className="mt-0.5 h-4 w-4 text-warning shrink-0" />
            <div className="text-sm">
              <p className="font-semibold text-foreground">
                Belum ada agent terhubung ke MCP DesignKit
              </p>
              <p className="text-xs text-muted">
                Tambahkan scope <code className="font-mono">designkit</code> ke
                token Anda lalu daftarkan server MCP{" "}
                <code className="font-mono">designkit</code> di agent agar agent
                bisa merancang halaman otomatis.
              </p>
            </div>
          </div>
          <Link
            href={`/designkit/connect?projectId=${projectId}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Hubungkan DesignKit
          </Link>
        </Card>
      )}

      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Mulai Desain di DesignKit
        </h1>
        <p className="mt-1 text-sm text-muted">
          Pilih jenis aplikasi dan fondasi visual. Setelah dimulai, AI agent
          akan membaca PRD dan menyusun rencana halaman di canvas.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">
          1. Pilih Jenis Desain
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setPlatform("web")}
            className={cn(
              "flex items-center gap-4 rounded-[12px] border p-4 text-left transition-all",
              platform === "web"
                ? "border-accent bg-accent/10 ring-1 ring-accent"
                : "border-border bg-surface hover:border-accent/50",
            )}
          >
            <Monitor className="h-8 w-8 text-accent shrink-0" />
            <div>
              <p className="font-semibold text-foreground">Web Responsif</p>
              <p className="text-xs text-muted">
                Desktop 1440px, Tablet 768px, dan Ponsel 390px dari satu HTML
                responsif.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPlatform("mobile")}
            className={cn(
              "flex items-center gap-4 rounded-[12px] border p-4 text-left transition-all",
              platform === "mobile"
                ? "border-accent bg-accent/10 ring-1 ring-accent"
                : "border-border bg-surface hover:border-accent/50",
            )}
          >
            <Smartphone className="h-8 w-8 text-accent shrink-0" />
            <div>
              <p className="font-semibold text-foreground">Aplikasi Mobile</p>
              <p className="text-xs text-muted">
                Frame ponsel 390×844 / 360×800 dengan navigasi bawah & area aman
                sentuh.
              </p>
            </div>
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Palette className="h-4 w-4 text-accent" />
          2. Pilih Fondasi Desain
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {foundations.map((f) => (
            <FoundationCard
              key={f.slug}
              foundation={f}
              selected={foundationSlug === f.slug}
              onSelect={() => setFoundationSlug(f.slug)}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">
          3. Penyesuaian Opsional
        </h2>
        <Card className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="primary-override"
              className="text-xs font-medium text-foreground"
            >
              Warna Utama Kustom (Hex opsional)
            </label>
            <Input
              id="primary-override"
              placeholder="#2563EB (kosongkan untuk bawaan fondasi)"
              value={primaryOverride}
              onChange={(e) => setPrimaryOverride(e.target.value)}
            />
            <p className="text-[11px] text-muted">
              Server otomatis memeriksa kontras teks ≥ 4.5:1.
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground block">
              Kebulatan Sudut
            </span>
            <div className="flex items-center gap-2">
              {RADIUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRadiusPreset(opt.value)}
                  className={cn(
                    "rounded-[10px] border px-3 py-1.5 text-xs font-medium transition-colors",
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

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex justify-end">
        <Button onClick={handleStart} disabled={submitting}>
          <Sparkles className="h-4 w-4" />
          {submitting ? "Memulai desain..." : "Mulai desain"}
        </Button>
      </div>
    </div>
  );
}

