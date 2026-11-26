import { assertAllowedStageForTool } from "@/core/state-machine";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { resolveTemplateDetail } from "@/db/repositories/templates-repo";
import { projectIdInputSchema } from "@/lib/schemas/project";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getStructureTool: McpToolDefinition<typeof projectIdInputSchema> =
  {
    name: "get_structure",
    description:
      "Mengambil peta fitur dan sub-fitur terbaru (termasuk hasil edit manual pengguna di dashboard).",
    inputSchema: projectIdInputSchema,
    fixHint: "Berikan project_id berupa UUID yang valid.",
    example: { project_id: "11111111-1111-4111-8111-111111111111" },
    async execute(input, ctx) {
      const data = await getProjectStructure(ctx.auth.userId, input.project_id);
      if (!data) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Project "${input.project_id}" tidak ditemukan.`,
          fix: "Periksa project_id melalui list_projects.",
        });
      }

      const stageCheck = assertAllowedStageForTool(
        data.project.stage,
        "get_structure",
      );
      if (!stageCheck.allowed) {
        return formatMcpError({
          code: stageCheck.code,
          problem: stageCheck.problem,
          fix: stageCheck.fix,
        });
      }

      const templateDetail = await resolveTemplateDetail(
        data.project.templateSlug,
      );

      return formatMcpSuccess({
        summary: `Ditemukan ${data.features.length} fitur utama pada "${data.project.title}".`,
        data: {
          idea: data.project.idea,
          summary: data.summary,
          platforms: data.project.platforms ?? [],
          storage_mode: data.project.storageMode ?? null,
          template: data.project.templateSlug ?? null,
          template_detail: templateDetail,
          features: data.features,
        },
        nextSteps: [
          "Gunakan struktur ini sebagai acuan penulisan PRD (save_prd_section) dan pemecahan task (create_tasks).",
        ],
      });
    },
  };

