import { assertAllowedDesignStage } from "@/core/design-state";
import { resolveOrUpdateDesignCommentTx } from "@/db/repositories/design-comments-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { resolveDesignCommentSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const resolveDesignCommentTool: McpToolDefinition<
  typeof resolveDesignCommentSchema
> = {
  name: "resolve_design_comment",
  description:
    "Menandai komentar elemen sebagai resolved beserta catatan singkat perubahan yang dilakukan.",
  inputSchema: resolveDesignCommentSchema,
  fixHint: "Berikan project_id UUID, comment_id UUID, dan note (3..300 karakter).",
  example: {
    project_id: "<uuid>",
    comment_id: "<uuid>",
    note: "Memperbesar tombol Bayar menjadi 48px dengan warna primary.",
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
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "resolve_design_comment",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const result = await resolveOrUpdateDesignCommentTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      commentId: input.comment_id,
      status: "resolved",
      note: input.note,
      allowedStatuses: ["building"],
    });
    if (!result) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Komentar "${input.comment_id}" tidak ditemukan.`,
        fix: "Panggil list_design_comments untuk melihat ID komentar yang valid.",
      });
    }
    if ("error" in result) {
      return formatMcpError({
        code: "CONFLICT",
        problem: result.message ?? "Konflik status komentar.",
        fix: "Pastikan status desain sedang building, halaman tidak planned, dan jumlah komentar terbuka tidak melebihi batas.",
      });
    }

    return formatMcpSuccess({
      summary: `Komentar ditandai resolved (status halaman: ${result.pageStatus}).`,
      data: {
        comment_id: result.comment.id,
        status: result.comment.status,
        page_status: result.pageStatus,
      },
      nextSteps: [
        "Jika masih ada komentar lain pada halaman ini yang sudah dikerjakan, panggil resolve_design_comment lagi; jika sudah semua, panggil get_next_design_work.",
      ],
    });
  },
};

