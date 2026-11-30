import {
  computeCraftScore,
  withIssuePriorities,
} from "@/design/craft-score";
import {
  collectLintContext,
  type LintBuckets,
  type LintPageParams,
} from "@/design/lint/context";
import { applyCraftAndAntislopRules } from "@/design/lint/rules/craft-and-antislop";
import { applyKitAndMotionRules } from "@/design/lint/rules/kit-and-motion";
import { applyStructureAndA11yRules } from "@/design/lint/rules/structure-and-a11y";
import { applyStyleAndContrastRules } from "@/design/lint/rules/style-and-contrast";
import type { DesignLintResultJson } from "@/design/types";

export function lintDesignPage(params: LintPageParams): DesignLintResultJson {
  const ctx = collectLintContext(params);
  const buckets: LintBuckets = {
    errors: [],
    warnings: [],
    info: [],
  };

  applyStructureAndA11yRules(ctx, buckets);
  applyStyleAndContrastRules(ctx, buckets);
  applyKitAndMotionRules(ctx, buckets);
  applyCraftAndAntislopRules(ctx, buckets);

  const errors = withIssuePriorities(buckets.errors.slice(0, 20), "error");
  const warnings = withIssuePriorities(
    buckets.warnings.slice(0, 20),
    "warning",
  );
  const info = withIssuePriorities(buckets.info.slice(0, 20), "info");
  const craftScore = computeCraftScore({
    errors,
    warnings,
    surfaceMode: params.surfaceMode ?? "persuade",
  });

  return {
    errors,
    warnings,
    info,
    craftScore,
  };
}
