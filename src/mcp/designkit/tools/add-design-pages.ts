import {
  assertAllowedDesignStage,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import { addDesignPagesTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { addDesignPagesSchema } from "@/lib/schemas/design";
import { buildUncoveredLaterPhaseStep } from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const addDesignPagesTool: McpToolDefinition<
  typeof addDesignPagesSchema
> = {
  name: "add_design_pages",
  description:
    "Menambahkan batch 1-20 halaman/layar baru ke rencana desain yang sudah ada pada status plan_ready atau building tanpa menimpa halaman lain (mendukung perluasan puluhan halaman maupun gelombang platform kedua pada mode both).",
  inputSchema: addDesignPagesSchema,
  fixHint:
    "Berikan project_id UUID dan array pages (1..20) berisi { key, title, purpose, route, platform?, feature_keys, sections, states } yang unik serta sesuai batas maksimal platform.",
  example: {
    project_id: "<uuid>",
    pages: [
      {
        key: "daftar-admin",
        title: "Daftar Admin",
        purpose: "Mendaftarkan akun admin baru beserta peran akses awalnya.",
        route: "/register",
        platform: "web",
        feature_keys: ["autentikasi"],
        sections: ["Header ringkas", "Form pendaftaran", "Tautan masuk"],
        states: ["empty", "loading", "error"],
      },
    ],
  },
  async execute(input, ctx) {
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
      { includeHtml: false },
    );
    if (!summary) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit (list_projects).",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "add_design_pages",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const added = await addDesignPagesTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      pages: input.pages,
      source: "mcp",
    });

    if (!added.ok) {
      return formatMcpError({
        code: added.code,
        problem: added.errors.join("\n"),
        fix: "Periksa key halaman, kesesuaian platform, batas maksimal halaman, dan feature_keys lalu panggil ulang add_design_pages.",
        example: addDesignPagesTool.example,
      });
    }

    const designUrl = `${ctx.appBaseUrl}/designkit/p/${summary.project.id}`;
    const uncoveredLaterPhase = added.uncoveredLaterPhaseFeatures ?? [];
    const laterPhaseStep = buildUncoveredLaterPhaseStep(
      summary.project.language,
      uncoveredLaterPhase,
    );
    const baseNextSteps =
      added.designStatus === "building"
        ? [
            "Panggil get_next_design_work untuk langsung merancang HTML halaman-halaman baru tersebut.",
          ]
        : [
            `Halaman baru masuk ke rencana (${added.designStatus}). Minta user menyetujui rencana di ${designUrl} ("Setujui rencana") sebelum membuat HTML.`,
          ];

    return formatMcpSuccess({
      summary: `${added.pages.length} halaman baru ditambahkan ke desain (total: ${added.totalPages}, status: ${added.designStatus}).`,
      data: {
        added_count: added.pages.length,
        total_pages: added.totalPages,
        pages: added.pages.map((p) => ({
          key: p.key,
          title: p.title,
          route: p.route,
          platform: resolveDesignPagePlatform(
            p.platform,
            summary.design?.platform ?? "web",
          ),
          status: p.status,
          position: p.position,
        })),
        design_status: added.designStatus,
        ...(uncoveredLaterPhase.length > 0
          ? { uncovered_later_phase_features: uncoveredLaterPhase }
          : {}),
        design_url: designUrl,
      },
      nextSteps: laterPhaseStep
        ? [...baseNextSteps, laterPhaseStep]
        : baseNextSteps,
    });
  },
};
