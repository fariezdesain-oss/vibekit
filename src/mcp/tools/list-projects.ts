import { z } from "zod";
import { formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

const listProjectsSchema = z.object({});

export const listProjectsTool: McpToolDefinition<typeof listProjectsSchema> = {
  name: "list_projects",
  description:
    "Mengambil maksimal 20 project terbaru milik pengguna beserta tahap dan progres task.",
  inputSchema: listProjectsSchema,
  fixHint: "Panggil list_projects tanpa parameter: {}",
  example: {},
  async execute(_input, ctx) {
    const projects = await ctx.deps.listProjects(
      ctx.auth.userId,
      ctx.auth.scopedProjectId,
    );
    const scopedId = ctx.auth.scopedProjectId?.toLowerCase() ?? null;
    const filtered = scopedId
      ? projects.filter((p) => p.id.toLowerCase() === scopedId)
      : projects;

    return formatMcpSuccess({
      summary: `Ditemukan ${filtered.length} project milik Anda.`,
      data: { projects: filtered },
      nextSteps:
        filtered.length > 0
          ? scopedId
            ? [
                "Untuk melanjutkan project, panggil get_project_status dengan project_id yang dipilih.",
              ]
            : [
                "Untuk melanjutkan project, panggil get_project_status dengan project_id yang dipilih.",
                "Atau panggil start_project untuk memulai project baru.",
              ]
          : scopedId
            ? [
                `Token API ini dibatasi untuk project ${ctx.auth.scopedProjectId}, namun project tidak ditemukan.`,
              ]
            : [
                "Belum ada project. Minta ide aplikasi dari user lalu panggil start_project.",
              ],
    });
  },
};

