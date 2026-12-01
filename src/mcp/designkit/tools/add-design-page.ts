import { assertAllowedDesignStage } from "@/core/design-state";
import { addDesignPageTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { addDesignPageSchema } from "@/lib/schemas/design";
import { buildUncoveredLaterPhaseStep } from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const addDesignPageTool: McpToolDefinition<typeof addDesignPageSchema> = {
  name: "add_design_page",
  description:
    "Menambahkan 1 halaman/layar baru ke rencana desain yang sudah ada pada status plan_ready atau building tanpa menimpa halaman lain.",
  inputSchema: addDesignPageSchema,
  fixHint:
    "Berikan project_id UUID dan objek page { key, title, purpose, route, feature_keys, sections, states } yang valid serta belum terdaftar.",
  example: {
    project_id: "<uuid>",
    page: {
      key: "daftar-admin",
      title: "Daftar Admin",
      purpose: "Mendaftarkan akun admin baru beserta peran akses awalnya.",
      route: "/register",
      feature_keys: ["autentikasi"],
      sections: ["Header ringkas", "Form pendaftaran", "Tautan masuk"],
      states: ["empty", "loading", "error"],
    },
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
      "add_design_page",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const added = await addDesignPageTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      page: input.page,
      source: "mcp",
    });

    if (!added.ok) {
      return formatMcpError({
        code: added.code,
        problem: added.errors.join("\n"),
        fix: "Periksa key halaman, batas maksimal halaman platform, dan feature_keys lalu panggil ulang add_design_page.",
        example: addDesignPageTool.example,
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
            `Panggil get_next_design_work atau langsung buat HTML halaman "${added.page.key}" lalu simpan lewat save_design_page.`,
          ]
        : [
            `Halaman baru masuk ke rencana (${added.designStatus}). Minta user menyetujui rencana di ${designUrl} ("Setujui rencana") sebelum membuat HTML.`,
          ];

    return formatMcpSuccess({
      summary: `Halaman "${added.page.key}" ditambahkan ke desain (status proyek: ${added.designStatus}).`,
      data: {
        page: {
          key: added.page.key,
          title: added.page.title,
          route: added.page.route,
          status: added.page.status,
          position: added.page.position,
        },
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
