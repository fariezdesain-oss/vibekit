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
}

export function DeviceToggle({ platform, value, onChange }: DeviceToggleProps) {
  const options: Array<{ key: DeviceViewportKey; label: string; icon: "desktop" | "tablet" | "mobile" }> =
    platform === "mobile"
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
    <div className="inline-flex items-center rounded-[10px] border border-border bg-surface p-0.5">
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={cn(
            "inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors",
            value === opt.key
              ? "bg-accent/15 text-accent"
              : "text-muted hover:text-foreground",
          )}
        >
          {opt.icon === "desktop" && <Monitor className="h-3.5 w-3.5" />}
          {opt.icon === "tablet" && <Tablet className="h-3.5 w-3.5" />}
          {opt.icon === "mobile" && <Smartphone className="h-3.5 w-3.5" />}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}

