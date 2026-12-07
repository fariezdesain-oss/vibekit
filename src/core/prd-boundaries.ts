import type { PrdSectionName } from "@/lib/schemas/prd";

export interface PrdBoundaryInspectionResult {
  checked: boolean;
  hasConstraints: boolean;
  hasNonGoals: boolean;
  warnings: string[];
}

const CONSTRAINTS_HEADING_OR_LABEL_RE =
  /(?:^|\n)\s*(?:#{1,6}\s*|\*\*)?(?:batasan(?:\s+(?:fitur|sistem|bisnis|teknis))?|constraints?|business\s+rules?|aturan\s+bisnis|limits?)(?:\*\*)?(?:\s*:|\s*$)/im;

const NON_GOALS_HEADING_OR_LABEL_RE =
  /(?:^|\n)\s*(?:#{1,6}\s*|\*\*)?(?:non[\s-]?goals?|out[\s-]+of[\s-]+scope|di\s+luar\s+(?:ruang\s+)?lingkup|yang\s+tidak\s+(?:boleh\s+)?dilakukan|tidak\s+termasuk|bukan\s+tujuan|dilarang(?:\s+dibuat)?)(?:\*\*)?(?:\s*:|\s*$)/im;

export function inspectPrdBoundaries(
  section: PrdSectionName,
  markdown: string,
  language?: string,
): PrdBoundaryInspectionResult {
  if (section !== "requirements" && section !== "core_features") {
    return {
      checked: false,
      hasConstraints: true,
      hasNonGoals: true,
      warnings: [],
    };
  }

  const trimmed = markdown.trim();
  const hasConstraints = CONSTRAINTS_HEADING_OR_LABEL_RE.test(trimmed);
  const hasNonGoals = NON_GOALS_HEADING_OR_LABEL_RE.test(trimmed);
  const warnings: string[] = [];
  const isEn = language === "en";

  if (!hasConstraints) {
    warnings.push(
      isEn
        ? `PRD section "${section}" does not yet declare an explicit Constraints / Limits subsection (e.g. "## Constraints").`
        : `Bagian PRD "${section}" belum mencantumkan sub-bagian eksplisit Batasan / Aturan Bisnis (mis. "## Batasan").`,
    );
  }
  if (!hasNonGoals) {
    warnings.push(
      isEn
        ? `PRD section "${section}" does not yet declare an explicit Non-Goals / Out-of-Scope subsection (e.g. "## Non-Goals").`
        : `Bagian PRD "${section}" belum mencantumkan sub-bagian eksplisit Non-Goals / Di Luar Lingkup (mis. "## Non-Goals").`,
    );
  }

  return {
    checked: true,
    hasConstraints,
    hasNonGoals,
    warnings,
  };
}
