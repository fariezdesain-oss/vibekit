import type {
  DesignCraftScoreSummary,
  DesignLintIssue,
  DesignLintSeverityPriority,
} from "@/design/types";
import type { DesignSurfaceMode } from "@/lib/schemas/design";

const P1_RULES = new Set([
  "L15", // Missing planned states
  "L16", // Missing alt / label / button text
  "L17", // Mobile nav/touch targets
  "L18", // Interactive button / fake buttons / missing states
  "L19", // Low color contrast
  "L25", // Anti-slop copy / buzzwords / fake claims
  "L27", // Modal/CRUD accessibility
  "L36", // Filler data / fake identity
]);

export function resolveIssuePriority(
  rule: string,
  bucket: "error" | "warning" | "info",
): DesignLintSeverityPriority {
  if (bucket === "error") return "P0";
  if (bucket === "info") return "P3";
  return P1_RULES.has(rule) ? "P1" : "P2";
}

export function withIssuePriorities(
  items: readonly DesignLintIssue[],
  bucket: "error" | "warning" | "info",
): DesignLintIssue[] {
  return items.map((item) => ({
    ...item,
    priority: resolveIssuePriority(item.rule, bucket),
  }));
}

export function computeCraftScore(params: {
  errors: readonly DesignLintIssue[];
  warnings: readonly DesignLintIssue[];
  surfaceMode: DesignSurfaceMode;
}): DesignCraftScoreSummary {
  const p0 = params.errors.length;
  let p1 = 0;
  let p2 = 0;
  for (const warn of params.warnings) {
    const priority = warn.priority ?? resolveIssuePriority(warn.rule, "warning");
    if (priority === "P1") {
      p1 += 1;
    } else {
      p2 += 1;
    }
  }

  const rawScore = 100 - p0 * 25 - p1 * 8 - p2 * 4;
  const score = Math.max(0, Math.min(100, rawScore));

  let grade: DesignCraftScoreSummary["grade"] = "D";
  if (p0 > 0) {
    grade = "D";
  } else if (score >= 90) {
    grade = "A";
  } else if (score >= 75) {
    grade = "B";
  } else if (score >= 60) {
    grade = "C";
  }

  return {
    score,
    grade,
    surfaceMode: params.surfaceMode,
    counts: { p0, p1, p2 },
  };
}
