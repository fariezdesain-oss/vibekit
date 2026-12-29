import { assertAllowedDesignStage } from "@/core/design-state";
import { listDesignCommentsForProject } from "@/db/repositories/design-comments-repo";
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
          attachments: (c.attachments ?? []).map((att) => ({
            id: att.id,
            filename: att.filename,
            mime_type: att.mimeType,
            kind: att.kind,
            size_bytes: att.sizeBytes,
            has_image_block:
              att.kind === "image" && att.hasBinaryBlob !== false,
            resource_uri: `vibekit://project/${summary.project.id}/design/comment-attachments/${att.id}`,
          })),
        })),
      },
      nextSteps: [
        "Untuk mengerjakan revisi komentar terbuka secara berurutan, panggil get_next_design_work.",
      ],
    });
  },
};

