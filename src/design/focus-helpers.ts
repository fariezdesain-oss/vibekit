import type { DesignStatusOrNotStarted } from "@/core/design-state";
import type { DesignCommentRect, DesignLintResultJson } from "@/db/schema";
import type { DesignPageStatus } from "@/lib/schemas/design";

const PAGE_STATUS_LABELS: Record<DesignPageStatus, string> = {
  planned: "Direncanakan",
  drafted: "Draft siap",
  revising: "Perlu revisi",
  approved: "Disetujui",
};

const PROJECT_STATUS_LABELS: Record<DesignStatusOrNotStarted, string> = {
  not_started: "Belum dimulai",
  planning: "Menyusun rencana",
  plan_ready: "Rencana siap",
  building: "Membangun halaman",
  done: "Selesai",
};

export function getDesignPageStatusLabel(status: DesignPageStatus): string {
  return PAGE_STATUS_LABELS[status];
}

export function getDesignProjectStatusLabel(
  status: DesignStatusOrNotStarted,
): string {
  return PROJECT_STATUS_LABELS[status];
}

export interface ScaledPinPosition {
  left: number;
  top: number;
}

const PIN_MARGIN = 6;
const PIN_SIZE = 28;

export function computeScaledPinPosition(
  rect: DesignCommentRect,
  scale: number,
  frameWidth: number,
  frameHeight: number,
): ScaledPinPosition {
  const rawX = Math.round(rect.x * scale);
  const rawY = Math.round(rect.y * scale);
  const maxLeft = Math.max(PIN_MARGIN, frameWidth - PIN_SIZE);
  const maxTop = Math.max(PIN_MARGIN, frameHeight - PIN_SIZE);
  return {
    left: Math.min(maxLeft, Math.max(PIN_MARGIN, rawX)),
    top: Math.min(maxTop, Math.max(PIN_MARGIN, rawY)),
  };
}

export function summarizeLintIssues(
  lint: DesignLintResultJson | null | undefined,
) {
  const errors = lint?.errors ?? [];
  const warnings = lint?.warnings ?? [];
  const info = lint?.info ?? [];
  return {
    errors,
    warnings,
    info,
    totalIssues: errors.length + warnings.length,
  };
}

const STYLE_CONFORMANCE_RULES = new Set([
  "L20",
  "L22",
  "L23",
  "L24",
  "L25",
  "L26",
  "L27",
  "L28",
  "L29",
]);

export interface StyleConformanceIssue {
  level: "error" | "warning";
  rule: string;
  message: string;
  count: number;
  hint: string;
}

export function summarizeStyleConformance(
  lint: DesignLintResultJson | null | undefined,
): { ok: boolean; issues: StyleConformanceIssue[] } {
  const issues: StyleConformanceIssue[] = [];
  for (const err of lint?.errors ?? []) {
    if (STYLE_CONFORMANCE_RULES.has(err.rule)) {
      issues.push({ level: "error", ...err });
    }
  }
  for (const warn of lint?.warnings ?? []) {
    if (STYLE_CONFORMANCE_RULES.has(warn.rule)) {
      issues.push({ level: "warning", ...warn });
    }
  }
  return {
    ok: issues.length === 0,
    issues,
  };
}
