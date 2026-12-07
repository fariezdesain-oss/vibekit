import type { DesignSyncState } from "@/core/sync-state";
import type { FeaturePriority } from "@/lib/schemas/structure";
import type { DesignProjectStatus } from "@/lib/schemas/design";

export interface DesignWorkStructureFeatureInput {
  key: string;
  title: string;
  description?: string;
  phase: number;
  priority: FeaturePriority;
  constraints?: readonly string[];
  non_goals?: readonly string[];
  sub_features?: ReadonlyArray<{
    key: string;
    title: string;
    description?: string;
  }>;
}

export const MAX_CONTEXT_TECH_PRD_CHARS = 3_000;
export const MAX_WORK_PRD_EXCERPT_CHARS = 1_500;

export interface DesignWorkLinkedFeature {
  key: string;
  title: string;
  description: string;
  phase: number;
  priority: FeaturePriority;
  constraints: string[];
  non_goals: string[];
  sub_features: Array<{
    key: string;
    title: string;
    description: string;
  }>;
}

export interface DesignWorkRelevantPrd {
  user_flow?: string;
  core_features?: string;
  requirements?: string;
  database_schema?: string;
}

const RELEVANT_WORK_PRD_KEYS = [
  "user_flow",
  "core_features",
  "requirements",
  "database_schema",
] as const;

/**
 * Truncates long PRD sections cleanly at a newline boundary so design agents receive
 * compact context without mid-line Markdown table or sentence corruption.
 */
export function slicePrdExcerpt(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length <= maxChars) {
    return trimmed;
  }

  const head = trimmed.slice(0, maxChars);
  const lastNewline = head.lastIndexOf("\n");
  const cutoff = lastNewline > maxChars * 0.6 ? head.slice(0, lastNewline) : head;
  return `${cutoff.trimEnd()}\n...[ringkas — lihat PRD penuh di get_prd]`;
}

/**
 * Builds page-scoped feature details (including sub-features) and compact PRD excerpts
 * for get_next_design_work so multi-turn or compacted chat sessions retain domain rules.
 */
export function buildDesignWorkContext(params: {
  pageFeatureKeys: readonly string[];
  structureFeatures: readonly DesignWorkStructureFeatureInput[];
  prdSections: ReadonlyArray<{ section: string; content: string }>;
}): {
  linkedFeatures: DesignWorkLinkedFeature[];
  relevantPrd: DesignWorkRelevantPrd;
} {
  const targetKeys = new Set(params.pageFeatureKeys);
  const linkedFeatures: DesignWorkLinkedFeature[] = params.structureFeatures
    .filter((feature) => targetKeys.has(feature.key))
    .map((feature) => ({
      key: feature.key,
      title: feature.title,
      description: feature.description ?? "",
      phase: feature.phase,
      priority: feature.priority,
      constraints: [...(feature.constraints ?? [])],
      non_goals: [...(feature.non_goals ?? [])],
      sub_features: (feature.sub_features ?? []).map((sub) => ({
        key: sub.key,
        title: sub.title,
        description: sub.description ?? "",
      })),
    }));

  const sectionMap = new Map<string, string>();
  for (const row of params.prdSections) {
    sectionMap.set(row.section, row.content);
  }

  const relevantPrd: DesignWorkRelevantPrd = {};
  for (const key of RELEVANT_WORK_PRD_KEYS) {
    const excerpt = slicePrdExcerpt(
      sectionMap.get(key) ?? "",
      MAX_WORK_PRD_EXCERPT_CHARS,
    );
    if (excerpt.length > 0) {
      relevantPrd[key] = excerpt;
    }
  }

  return { linkedFeatures, relevantPrd };
}

/**
 * Builds a copyable MCP prompt instructing an AI agent to synchronize DesignKit
 * after upstream Structure or PRD edits.
 */
export function buildDesignSyncPrompt(params: {
  projectId: string;
  status: DesignProjectStatus;
  syncState: DesignSyncState;
}): string {
  const reasons: string[] = [];
  if (params.syncState.structureChangedSinceDesign) {
    reasons.push("perubahan Struktur Fitur");
  }
  if (params.syncState.prdChangedSinceDesign) {
    reasons.push("pembaruan PRD");
  }
  if (params.syncState.uncoveredPhase1Features.length > 0) {
    reasons.push(
      `${params.syncState.uncoveredPhase1Features.length} fitur Fase 1 belum punya halaman (${params.syncState.uncoveredPhase1Features.map((f) => f.key).join(", ")})`,
    );
  }
  const summary = reasons.length > 0 ? reasons.join(" dan ") : "pembaruan hulu";
  if (params.status === "done") {
    return `Sinkronkan DesignKit project ${params.projectId} dengan ${summary}. Panggil get_design_status dan get_design_context, minta user membuka revisi lewat "Lanjutkan revisi" terlebih dahulu (pilih halaman terdampak), lalu setelah status kembali "building" revisi halaman via get_next_design_work atau tambah halaman baru via add_design_pages di MCP designkit.`;
  }
  return `Sinkronkan DesignKit project ${params.projectId} dengan ${summary}. Panggil get_design_context lalu sesuaikan rencana/halaman via add_design_pages atau save_design_page lewat MCP designkit.`;
}
