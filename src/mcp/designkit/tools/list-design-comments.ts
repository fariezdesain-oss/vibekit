import { buildMcpCommentAttachmentPayload } from "@/core/design-comment-attachments";
import { assertAllowedDesignStage } from "@/core/design-state";
import {
  listDesignCommentAttachmentsByCommentIds,
  listDesignCommentsForProject,
} from "@/db/repositories/design-comments-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignCommentsSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const listDesignCommentsTool: McpToolDefinition<
  typeof listDesignCommentsSchema
> = {
  name: "list_design_comments",
  description:
    "Menampilkan daftar komentar elemen pada halaman desain (maks 100), dapat difilter berdasarkan page_key dan status open/resolved.",
  inputSchema: listDesignCommentsSchema,
  fixHint: "Berikan project_id UUID, opsional page_key dan status.",
  example: { project_id: "<uuid>", status: "open" },
  async execute(input, ctx) {
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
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
      "list_design_comments",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const rows = await listDesignCommentsForProject({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      pageKey: input.page_key,
      status: input.status,
    });
    if (!rows) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    const attachmentRecords =
      rows.length > 0
        ? await listDesignCommentAttachmentsByCommentIds(rows.map((r) => r.id))
        : [];
    const attachmentPayload = buildMcpCommentAttachmentPayload(
      attachmentRecords,
      summary.project.id,
    );

    return formatMcpSuccess({
      summary: `Ditemukan ${rows.length} komentar desain.`,
      data: {
        comments: rows.map((c) => ({
          id: c.id,
          page_key: c.pageKey,
          element: { vk_id: c.vkId, tag: c.tag, text: c.textSnippet },
          text: c.text,
          from_version: c.fromVersion,
          status: c.status,
          resolution_note: c.resolutionNote,
          attachments: attachmentPayload.byCommentId.get(c.id) ?? [],
        })),
      },
      nextSteps: [
        "Untuk mengerjakan revisi komentar terbuka secara berurutan, panggil get_next_design_work.",
      ],
    });
  },
};

