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
    "Menampilkan daftar komentar elemen pada halaman desain (filter opsional page_key, status open/resolved, dan paginasi limit/offset default 100 maks 200).",
  inputSchema: listDesignCommentsSchema,
  fixHint:
    "Berikan project_id UUID, opsional page_key, status, limit (1..200), dan offset (0..4000).",
  example: { project_id: "<uuid>", status: "open", limit: 100 },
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

    const shouldPaginate =
      input.limit !== undefined ||
      input.offset !== undefined ||
      rows.length > 100;
    const offset = input.offset ?? 0;
    const limit = input.limit ?? 100;
    const pageRows = shouldPaginate ? rows.slice(offset, offset + limit) : rows;
    const hasMore = shouldPaginate && offset + pageRows.length < rows.length;

    return formatMcpSuccess({
      summary: shouldPaginate
        ? `Menampilkan ${pageRows.length} dari ${rows.length} komentar desain (offset ${offset}).`
        : `Ditemukan ${pageRows.length} komentar desain.`,
      data: {
        ...(shouldPaginate
          ? {
              total: rows.length,
              offset,
              limit,
              has_more: hasMore,
              next_offset: hasMore ? offset + pageRows.length : null,
            }
          : {}),
        comments: pageRows.map((c) => ({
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
        ...(hasMore
          ? [
              `Masih ada komentar lain; panggil list_design_comments dengan offset=${offset + pageRows.length} atau filter page_key/status.`,
            ]
          : []),
        "Untuk mengerjakan revisi komentar terbuka secara berurutan, panggil get_next_design_work.",
      ],
    });
  },
};

