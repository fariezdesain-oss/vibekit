import {
  assertAllowedDesignStage,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import {
  getDesignPageWithVersions,
  MAX_PAGE_VERSIONS,
} from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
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
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
      { includeHtml: false },
    );
    if (!summary) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "get_design_page",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const data = await getDesignPageWithVersions(
      ctx.auth.userId,
      summary.project.id,
      input.page_key,
      input.version,
    );
    if (!data) {
      if (input.version !== undefined) {
        const latest = await getDesignPageWithVersions(
          ctx.auth.userId,
          summary.project.id,
          input.page_key,
        );
        if (latest) {
          return formatMcpError({
            code: "NOT_FOUND",
            problem: `Versi ${input.version} untuk halaman desain "${input.page_key}" tidak ditemukan (riwayat menyimpan maks. ${MAX_PAGE_VERSIONS} versi; versi terbaru saat ini: v${latest.version}).`,
            fix: `Panggil get_design_page tanpa parameter version untuk mengambil versi terbaru (v${latest.version}).`,
          });
        }
      }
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
          platform: resolveDesignPagePlatform(
            data.page.platform,
            summary.design?.platform ?? "web",
          ),
          status: data.page.status,
          sections: data.page.sections,
          states: data.page.states,
        },
        html: data.html,
        has_sandbox_code: Boolean(data.sandboxCode),
        ...(data.sandboxCode ? { sandbox_code: data.sandboxCode } : {}),
        version: data.version,
        lint: data.lint,
      },
      nextSteps: [
        "Gunakan HTML ini sebagai referensi revisi atau panggil get_next_design_work untuk melanjutkan pekerjaan desain.",
      ],
    });
  },
};

