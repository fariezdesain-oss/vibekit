import type {
  DesignPagePlatform,
  DesignPageState,
} from "@/lib/schemas/design";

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

export interface DesignLintIssue {
  rule: string;
  message: string;
  count: number;
  hint: string;
}

export interface DesignLintResultJson {
  errors: DesignLintIssue[];
  warnings: DesignLintIssue[];
  info?: DesignLintIssue[];
}

export interface DesignCommentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DesignPageViewItem {
  id: string;
  key: string;
  title: string;
  purpose: string;
  route: string;
  platform?: DesignPagePlatform | null;
  featureKeys: string[];
  sections: string[];
  states: DesignPageState[];
  notes: string | null;
  position: number;
  status: "planned" | "drafted" | "revising" | "approved";
  html?: string | null;
  version: number;
  lint: DesignLintResultJson | null;
  openComments: number;
  claimedAt?: string | null;
  updatedAt?: string | null;
}
