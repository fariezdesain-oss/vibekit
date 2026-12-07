import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { listTasksSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const listTasksTool: McpToolDefinition<typeof listTasksSchema> = {
  name: "list_tasks",
  description:
    "Menampilkan daftar ringkas task dalam project (bisa difilter berdasarkan status).",
  inputSchema: listTasksSchema,
  fixHint:
    "Berikan project_id UUID dan opsional status ('todo'|'in_progress'|'done'|'failed').",
  example: { project_id: "<uuid>", status: "todo" },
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

    return formatMcpSuccess({
      summary: `Menampilkan ${data.tasks.length} task untuk "${data.project.title}".`,
      data: {
        counts: data.counts,
        tasks: data.tasks.map((t) => ({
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
        "Gunakan get_next_task untuk mengambil task berikutnya yang siap dikerjakan.",
      ],
    });
  },
};

