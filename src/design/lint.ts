import {
  collectLintContext,
  type LintBuckets,
  type LintPageParams,
} from "@/design/lint/context";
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

  return {
    errors: buckets.errors.slice(0, 20),
    warnings: buckets.warnings.slice(0, 20),
    info: buckets.info.slice(0, 20),
  };
}
