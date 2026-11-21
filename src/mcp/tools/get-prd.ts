import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { getPrdSchema } from "@/lib/schemas/prd";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getPrdSectionNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const getPrdTool: McpToolDefinition<typeof getPrdSchema> = {
  name: "get_prd",
  description:
    "Mengambil seluruh 7 bagian PRD terbaru atau salah satu bagian tertentu (termasuk edit manual dari pengguna).",
  inputSchema: getPrdSchema,
  fixHint: "Berikan project_id UUID dan opsional section yang valid.",
  example: { project_id: "<uuid>", section: "requirements" },
  async execute(input, ctx) {
    const data = await listPrdForProject(ctx.auth.userId, input.project_id);
    if (!data) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    const stageCheck = assertAllowedStageForTool(data.project.stage, "get_prd");
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const filtered = input.section
      ? data.sections.filter((s) => s.section === input.section)
      : data.sections;

    return formatMcpSuccess({
      summary: `Mengambil ${filtered.length} bagian PRD untuk "${data.project.title}".`,
      data: {
        sections: filtered.map((s) => ({
          section: s.section,
          version: s.version,
          updated_by: s.updatedBy,
          content_markdown: s.content,
        })),
        done: data.completeness.done,
        missing: data.completeness.missing,
      },
      nextSteps: getPrdSectionNextSteps(
        data.project.language,
        data.completeness.missing,
        `${ctx.appBaseUrl}/app/p/${data.project.id}/prd`,
        `${ctx.appBaseUrl}/designkit/p/${data.project.id}`,
        {
          prdApproved:
            Boolean(data.project.prdApprovedAt) ||
            stageAtLeast(data.project.stage, "tasks"),
        },
      ),
    });
  },
};

