"use client";

import { MotionConfig, motion } from "motion/react";
import { OrbitalSpinner } from "@/components/navigation/OrbitalSpinner";

export type RouteLoadingVariant =
  | "default"
  | "project"
  | "designkit-home"
  | "designkit-workspace";

export interface RouteLoadingViewProps {
  variant?: RouteLoadingVariant;
  label?: string;
  description?: string;
}

const VARIANT_COPY: Record<
  RouteLoadingVariant,
  { label: string; description: string }
> = {
  default: {
    label: "Memuat halaman VibeKit...",
    description: "Menyiapkan data dan tata letak terbaru.",
  },
  project: {
    label: "Memuat ruang kerja proyek...",
    description: "Menyinkronkan struktur, dokumen, dan progres agent.",
  },
  "designkit-home": {
    label: "Memuat proyek DesignKit...",
    description: "Mengambil daftar proyek dan status halaman desain.",
  },
  "designkit-workspace": {
    label: "Menyiapkan kanvas DesignKit...",
    description: "Memuat token desain, fondasi gaya, dan pratinjau halaman.",
  },
};

function LoadingStatusHeader({
  label,
  description,
}: {
  label: string;
  description: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="inline-flex items-center gap-3 rounded-[12px] border border-border bg-surface px-4 py-3 shadow-sm"
    >
      <OrbitalSpinner className="h-5 w-5" />
      <div className="text-left">
        <p className="text-xs sm:text-sm font-semibold text-foreground">
          {label}
        </p>
        <p className="text-[11px] sm:text-xs text-muted">{description}</p>
      </div>
    </motion.div>
  );
}

export function RouteLoadingView({
  variant = "default",
  label,
  description,
}: RouteLoadingViewProps) {
  const defaults = VARIANT_COPY[variant];
  const resolvedLabel = label ?? defaults.label;
  const resolvedDescription = description ?? defaults.description;

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label={resolvedLabel}
        className="flex flex-1 flex-col"
      >
        {variant === "designkit-workspace" ? (
          <div className="flex flex-1 flex-col">
            <div className="hidden md:block border-b border-border bg-background/90 px-3 py-2.5 sm:px-5">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-7 w-24 rounded-[8px] vk-shimmer" />
                  <div className="h-4 w-32 rounded-[6px] vk-shimmer hidden sm:block" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-7 w-20 rounded-[8px] vk-shimmer" />
                  <div className="h-7 w-24 rounded-[8px] vk-shimmer" />
                </div>
              </div>
            </div>

            <div className="vk-canvas-dot-grid relative flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10">
              <LoadingStatusHeader
                label={resolvedLabel}
                description={resolvedDescription}
              />

              <div className="grid w-full max-w-4xl gap-4 sm:grid-cols-2">
                <div className="h-52 rounded-[14px] border border-border bg-surface p-4 space-y-3">
                  <div className="h-5 w-32 rounded-[6px] vk-shimmer" />
                  <div className="h-28 rounded-[10px] vk-shimmer" />
                  <div className="h-4 w-44 rounded-[6px] vk-shimmer" />
                </div>
                <div className="h-52 rounded-[14px] border border-border bg-surface p-4 space-y-3 hidden sm:block">
                  <div className="h-5 w-36 rounded-[6px] vk-shimmer" />
                  <div className="h-28 rounded-[10px] vk-shimmer" />
                  <div className="h-4 w-40 rounded-[6px] vk-shimmer" />
                </div>
              </div>
            </div>
          </div>
        ) : variant === "designkit-home" ? (
          <div className="flex flex-1 flex-col">
            <div className="hidden md:block border-b border-border bg-background/90 px-3 py-2.5 sm:px-5">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
                <div className="h-7 w-28 rounded-[8px] vk-shimmer" />
                <div className="flex items-center gap-2">
                  <div className="h-7 w-24 rounded-[8px] vk-shimmer" />
                  <div className="h-7 w-7 rounded-[8px] vk-shimmer" />
                </div>
              </div>
            </div>

            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-3 py-5 sm:px-4 sm:py-7">
              <LoadingStatusHeader
                label={resolvedLabel}
                description={resolvedDescription}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-32 rounded-[12px] border border-border bg-surface p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-4 w-40 rounded-[6px] vk-shimmer" />
                      <div className="h-5 w-20 rounded-full vk-shimmer" />
                    </div>
                    <div className="h-3.5 w-52 rounded-[6px] vk-shimmer" />
                    <div className="h-8 w-28 rounded-[8px] vk-shimmer" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : variant === "project" ? (
          <div className="flex flex-1 flex-col">
            <div className="hidden md:block border-b border-border bg-background/90 px-3 py-2.5 sm:px-5">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
                <div className="h-7 w-32 rounded-[8px] vk-shimmer" />
                <div className="flex items-center gap-2">
                  {[0, 1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className="h-6 w-16 rounded-full vk-shimmer"
                    />
                  ))}
                </div>
                <div className="h-7 w-24 rounded-[8px] vk-shimmer hidden sm:block" />
              </div>
            </div>

            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-3 py-5 sm:px-4 sm:py-8">
              <LoadingStatusHeader
                label={resolvedLabel}
                description={resolvedDescription}
              />
              <div className="h-16 rounded-[12px] border border-border bg-surface p-3.5 flex items-center justify-between gap-3">
                <div className="h-4 w-60 rounded-[6px] vk-shimmer" />
                <div className="h-7 w-24 rounded-[8px] vk-shimmer" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="h-44 rounded-[12px] border border-border bg-surface p-4 space-y-3">
                  <div className="h-4 w-36 rounded-[6px] vk-shimmer" />
                  <div className="h-24 rounded-[10px] vk-shimmer" />
                </div>
                <div className="h-44 rounded-[12px] border border-border bg-surface p-4 space-y-3">
                  <div className="h-4 w-40 rounded-[6px] vk-shimmer" />
                  <div className="h-24 rounded-[10px] vk-shimmer" />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-10">
            <LoadingStatusHeader
              label={resolvedLabel}
              description={resolvedDescription}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-36 rounded-[12px] border border-border bg-surface p-4 space-y-3">
                <div className="h-4 w-36 rounded-[6px] vk-shimmer" />
                <div className="h-3.5 w-52 rounded-[6px] vk-shimmer" />
                <div className="h-12 rounded-[8px] vk-shimmer" />
              </div>
              <div className="h-36 rounded-[12px] border border-border bg-surface p-4 space-y-3">
                <div className="h-4 w-44 rounded-[6px] vk-shimmer" />
                <div className="h-3.5 w-48 rounded-[6px] vk-shimmer" />
                <div className="h-12 rounded-[8px] vk-shimmer" />
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
