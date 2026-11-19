import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { getDesignPageSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getDesignPageTool: McpToolDefinition<typeof getDesignPageSchema> = {
  name: "get_design_page",
  description: "Mengambil detail dan HTML tersanitasi sebuah halaman desain (versi terbaru atau versi tertentu).",
  inputSchema: getDesignPageSchema,
  fixHint: "Berikan project_id UUID, page_key yang valid, dan opsional version.",
  example: { project_id: "<uuid>", page_key: "layar-kasir" },
  async execute(input, ctx) {
    const data = await getDesignPageWithVersions(
      ctx.auth.userId,
      input.project_id,
      input.page_key,
      input.version,
    );
    if (!data) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Halaman desain "${input.page_key}" tidak ditemukan.`,
        fix: "Panggil get_design_status untuk melihat daftar page_key.",
      });
    }

    return formatMcpSuccess({
      summary: `Mengambil halaman "${data.page.key}" versi ${data.version}.`,
      data: {
        page: {
          key: data.page.key,
          title: data.page.title,
          purpose: data.page.purpose,
          route: data.page.route,
          status: data.page.status,
          sections: data.page.sections,
          states: data.page.states,
        },
        html: data.html,
        version: data.version,
        lint: data.lint,
      },
      nextSteps: [
        "Gunakan HTML ini sebagai referensi revisi atau panggil get_next_design_work untuk melanjutkan pekerjaan desain.",
      ],
    });
  },
};

