import type { DesignCommentRect, DesignLintResultJson } from "@/db/schema";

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
