import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { listTasksSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const listTasksTool: McpToolDefinition<typeof listTasksSchema> = {
  name: "list_tasks",
  description:
    "Menampilkan daftar ringkas task dalam project (opsional filter status, phase, feature_key, serta paginasi limit/offset).",
  inputSchema: listTasksSchema,
  fixHint:
    "Berikan project_id UUID dan opsional status, phase (1..6), feature_key, limit (1..200), offset (>=0).",
  example: { project_id: "<uuid>", status: "todo", limit: 100 },
  async execute(input, ctx) {
    const data = await listTasksForProject(
      ctx.auth.userId,
      input.project_id,
      input.status,
    );
    if (!data) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    const filteredTasks = data.tasks.filter((t) => {
      if (input.phase !== undefined && t.phase !== input.phase) return false;
      if (input.feature_key !== undefined && t.featureKey !== input.feature_key) {
        return false;
      }
      return true;
    });
    const shouldPaginate =
      input.limit !== undefined ||
      input.offset !== undefined ||
      filteredTasks.length > 200;
    const offset = input.offset ?? 0;
    const limit = input.limit ?? 200;
    const pageTasks = shouldPaginate
      ? filteredTasks.slice(offset, offset + limit)
      : filteredTasks;
    const hasMore = shouldPaginate && offset + pageTasks.length < filteredTasks.length;

    return formatMcpSuccess({
      summary: shouldPaginate
        ? `Menampilkan ${pageTasks.length} dari ${filteredTasks.length} task (offset ${offset}) untuk "${data.project.title}".`
        : `Menampilkan ${pageTasks.length} task untuk "${data.project.title}".`,
      data: {
        counts: data.counts,
        ...(shouldPaginate
          ? {
              total: filteredTasks.length,
              offset,
              limit,
              has_more: hasMore,
              next_offset: hasMore ? offset + pageTasks.length : null,
            }
          : {}),
        tasks: pageTasks.map((t) => ({
          key: t.key,
          title: t.title,
          feature_key: t.featureKey,
          phase: t.phase,
          priority: t.priority,
          status: t.status,
          out_of_scope: t.outOfScope ?? [],
          depends_on: t.dependsOn,
          design_page_key: t.designPageKey,
          design_version: t.designVersion,
          design_stale: t.designStale,
          fail_reason: t.failReason,
          retryable: t.retryable,
          attempts: t.attempts,
        })),
      },
      nextSteps: [
        ...(hasMore
          ? [
              `Masih ada task lain; panggil list_tasks dengan offset=${offset + pageTasks.length} atau filter status/phase/feature_key.`,
            ]
          : []),
        "Gunakan get_next_task untuk mengambil task berikutnya yang siap dikerjakan.",
      ],
    });
  },
};

