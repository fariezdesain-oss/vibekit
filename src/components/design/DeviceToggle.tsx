"use client";

import { Monitor, Smartphone, Tablet } from "lucide-react";
import type { DesignPlatform } from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

export type DeviceViewportKey =
  | "desktop"
  | "tablet"
  | "mobile_web"
  | "mobile_390"
  | "mobile_360";

export const DEVICE_DIMENSIONS: Record<
  DeviceViewportKey,
  { width: number; height: number; label: string }
> = {
  desktop: { width: 1440, height: 900, label: "Desktop 1440×900" },
  tablet: { width: 768, height: 1024, label: "Tablet 768×1024" },
  mobile_web: { width: 390, height: 844, label: "Ponsel 390×844" },
  mobile_390: { width: 390, height: 844, label: "390×844" },
  mobile_360: { width: 360, height: 800, label: "360×800" },
};

interface DeviceToggleProps {
  platform: DesignPlatform;
  value: DeviceViewportKey;
  onChange: (next: DeviceViewportKey) => void;
  variant?: "workspace" | "stage";
}

export function DeviceToggle({
  platform,
  value,
  onChange,
  variant = "workspace",
}: DeviceToggleProps) {
  const options: Array<{
    key: DeviceViewportKey;
    label: string;
    icon: "desktop" | "tablet" | "mobile";
  }> =
    variant === "stage"
      ? [
          { key: "desktop", label: "Desktop", icon: "desktop" },
          { key: "mobile_390", label: "Mobile", icon: "mobile" },
        ]
      : platform === "mobile"
        ? [
            { key: "mobile_390", label: "390×844", icon: "mobile" },
            { key: "mobile_360", label: "360×800", icon: "mobile" },
          ]
        : [
            { key: "desktop", label: "Desktop", icon: "desktop" },
            { key: "tablet", label: "Tablet", icon: "tablet" },
            { key: "mobile_web", label: "Ponsel", icon: "mobile" },
          ];

  return (
    <div
      role="group"
      aria-label="Ukuran layar pratinjau"
      className="inline-flex shrink-0 items-center rounded-[8px] border border-border bg-surface p-0.5"
    >
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.key)}
            className={cn(
              "inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-medium leading-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
              variant === "stage"
                ? "min-h-[44px] sm:min-h-[30px]"
                : "h-7 sm:h-6 px-2 py-0.5",
              active
                ? "bg-accent/15 text-foreground font-semibold border border-accent/40"
                : "text-muted hover:text-foreground border border-transparent",
            )}
          >
            {opt.icon === "desktop" && (
              <Monitor className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            {opt.icon === "tablet" && (
              <Tablet className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            {opt.icon === "mobile" && (
              <Smartphone className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

