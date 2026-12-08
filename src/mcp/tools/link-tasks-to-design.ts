import { linkTasksToDesignTx } from "@/db/repositories/tasks-repo";
import { linkTasksToDesignSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const linkTasksToDesignTool: McpToolDefinition<
  typeof linkTasksToDesignSchema
> = {
  name: "link_tasks_to_design",
  description:
    "Menautkan task yang sudah ada ke halaman desain DesignKit (design_page_key) dan mereset penanda design_stale.",
  inputSchema: linkTasksToDesignSchema,
  fixHint:
    "Berikan project_id UUID dan array links [{ task_key: 'T-001', design_page_key: 'layar-kasir' }].",
  example: {
    project_id: "<uuid>",
    links: [{ task_key: "T-002", design_page_key: "layar-kasir" }],
  },
  async execute(input, ctx) {
    const res = await linkTasksToDesignTx({
      userId: ctx.auth.userId,
      projectId: input.project_id,
      links: input.links,
    });
    if (!res.ok) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    if (res.linkedCount === 0 && res.failed.length > 0) {
      return formatMcpError({
        code: "VALIDATION_FAILED",
        problem: `Tidak ada task yang berhasil ditautkan: ${res.failed.map((f) => f.reason).join(" ")}`,
        fix: "Periksa daftar key task melalui list_tasks dan key halaman desain melalui get_task_design.",
      });
    }

    return formatMcpSuccess({
      summary: `${res.linkedCount} task berhasil ditautkan ke halaman desain (${res.failed.length} gagal).`,
      data: {
        linked_count: res.linkedCount,
        failed: res.failed,
      },
      nextSteps: [
        "Periksa apakah ada halaman desain yang belum memiliki task UI; jika ada, tambahkan lewat create_tasks (mode: 'append').",
      ],
    });
  },
};

