import type { TargetPlatform } from "@/core/templates";
import { DESIGN_UI_STYLE_SLUGS } from "@/design/styles/catalog";
import type {
  DesignPagePlatform,
  DesignPlatform,
  DesignProjectStatus,
} from "@/lib/schemas/design";

export const DESIGN_PROJECT_STATUSES = [
  "planning",
  "plan_ready",
  "building",
  "done",
] as const;

export type DesignStatusOrNotStarted = DesignProjectStatus | "not_started";

export type DesignStageCheckResult =
  | { allowed: true }
  | {
      allowed: false;
      code: "FORBIDDEN_STAGE" | "DESIGN_NOT_READY";
      problem: string;
      fix: string;
    };

export function assertAllowedDesignStage(
  status: DesignStatusOrNotStarted,
  toolName: string,
): DesignStageCheckResult {
  if (toolName === "get_design_status") {
    return { allowed: true };
  }

  if (status === "not_started") {
    return {
      allowed: false,
      code: "DESIGN_NOT_READY",
      problem: "Desain untuk project ini belum dimulai oleh user di DesignKit.",
      fix: `Minta user membuka halaman DesignKit (/designkit/p/<project_id>), memilih platform, fondasi, serta 1 dari ${DESIGN_UI_STYLE_SLUGS.length} gaya UI/UX, lalu menekan Mulai desain.`,
    };
  }

  switch (toolName) {
    case "get_design_context":
    case "get_design_page":
    case "list_design_comments":
    case "save_design_notes":
      return { allowed: true };

    case "save_design_plan": {
      if (status === "planning" || status === "plan_ready") {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Rencana desain tidak bisa ditimpa pada status "${status}".`,
        fix: "Gunakan add_design_page jika ingin menambah halaman baru saat status building, atau panggil get_design_status untuk melihat tahap aktif.",
      };
    }

    case "add_design_page":
    case "add_design_pages":
    case "update_design_tokens": {
      if (status === "building" || status === "plan_ready") {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Tool "${toolName}" hanya dapat dijalankan saat status desain "plan_ready" atau "building" (saat ini: "${status}").`,
        fix:
          status === "done"
            ? 'Desain sudah selesai. Minta user menekan "Lanjutkan revisi" atau menambahkan komentar revisi di web terlebih dahulu.'
            : "Susun rencana awal halaman terlebih dahulu lewat save_design_plan.",
      };
    }

    case "get_next_design_work":
    case "save_design_page":
    case "resolve_design_comment": {
      if (status === "building") {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Tool "${toolName}" hanya dapat dijalankan saat status desain "building" (saat ini: "${status}").`,
        fix:
          status === "plan_ready"
            ? 'Minta user menyetujui rencana halaman ("Setujui rencana") di web terlebih dahulu.'
            : status === "done"
              ? 'Desain sudah selesai. Minta user menekan "Lanjutkan revisi" jika ingin merevisi.'
              : "Selesaikan penyusunan rencana lewat save_design_plan terlebih dahulu.",
      };
    }

    default:
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Tool "${toolName}" tidak dikenali dalam state machine DesignKit.`,
        fix: "Gunakan daftar tool DesignKit resmi dan periksa get_design_status.",
      };
  }
}

export function canModifyDesignSetup(draftedPageCount: number): boolean {
  return draftedPageCount === 0;
}

export function canCompleteDesignWorkspace(params: {
  status: DesignStatusOrNotStarted;
  pages: ReadonlyArray<{ status: string }>;
  openCommentCount: number;
}): boolean {
  return (
    params.status === "building" &&
    params.pages.length > 0 &&
    params.pages.every(
      (p) => p.status === "drafted" || p.status === "approved",
    ) &&
    params.openCommentCount === 0
  );
}

/**
 * Resolves the concrete preview/lint/implementation platform (`"web" | "mobile"`)
 * for a DesignKit page given the project's top-level platform setting.
 */
export function resolveDesignPagePlatform(
  pagePlatform: DesignPagePlatform | null | undefined,
  projectPlatform: DesignPlatform,
): DesignPagePlatform {
  if (projectPlatform === "web") return "web";
  if (projectPlatform === "mobile") return "mobile";
  return pagePlatform === "mobile" ? "mobile" : "web";
}

export function inferDefaultDesignPlatform(
  platforms: readonly TargetPlatform[] | null | undefined,
): DesignPlatform {
  if (!platforms || platforms.length === 0) return "web";
  const hasMobile = platforms.includes("mobile");
  const hasWebOrDesktop =
    platforms.includes("web") || platforms.includes("desktop");
  if (hasMobile && hasWebOrDesktop) {
    return "both";
  }
  if (hasMobile && platforms.length === 1) {
    return "mobile";
  }
  return "web";
}

/**
 * Finds DesignKit page keys that are not linked by any task's `design_page_key`, deduplicated in page order.
 */
export function findUnlinkedDesignPages(
  designPageKeys: readonly string[],
  taskDesignPageKeys: readonly (string | null | undefined)[],
): string[] {
  const linked = new Set<string>();
  for (const key of taskDesignPageKeys) {
    if (key) {
      linked.add(key);
    }
  }
  const seen = new Set<string>();
  const unlinked: string[] = [];
  for (const pageKey of designPageKeys) {
    if (!linked.has(pageKey) && !seen.has(pageKey)) {
      seen.add(pageKey);
      unlinked.push(pageKey);
    }
  }
  return unlinked;
}

/**
 * Finds DesignKit page keys present in the existing plan but removed from the next plan.
 */
export function diffRemovedDesignPageKeys(
  existingPageKeys: readonly string[],
  nextPageKeys: readonly string[],
): string[] {
  const nextSet = new Set(nextPageKeys);
  const seen = new Set<string>();
  const removed: string[] = [];
  for (const pageKey of existingPageKeys) {
    if (!nextSet.has(pageKey) && !seen.has(pageKey)) {
      seen.add(pageKey);
      removed.push(pageKey);
    }
  }
  return removed;
}

