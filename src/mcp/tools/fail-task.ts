import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { failTaskTx } from "@/db/repositories/tasks-repo";
import { failTaskSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const failTaskTool: McpToolDefinition<typeof failTaskSchema> = {
  name: "fail_task",
  description:
    "Melaporkan task gagal dikerjakan (failed) beserta alasan dan apakah dapat dicoba ulang.",
  inputSchema: failTaskSchema,
  fixHint:
    "Berikan project_id UUID, task_key (T-001..), reason (10..1500 karakter), dan retryable (boolean).",
  example: {
    project_id: "<uuid>",
    task_key: "T-003",
    reason: "Kredensial API pembayaran belum tersedia di environment lokal.",
    retryable: false,
  },
  async execute(input, ctx) {
    const project = await getProjectForUser(ctx.auth.userId, input.project_id);
    if (!project) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    const stageCheck = assertAllowedStageForTool(project.stage, "fail_task", {
      executionApproved:
        Boolean(project.executionApprovedAt) ||
        stageAtLeast(project.stage, "implementation"),
    });
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const failed = await failTaskTx({
      userId: ctx.auth.userId,
      projectId: project.id,
      taskKey: input.task_key,
      reason: input.reason,
      retryable: input.retryable,
    });

    if (!failed.ok) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Task "${input.task_key}" tidak ditemukan pada project ini.`,
        fix: "Periksa daftar task melalui list_tasks.",
      });
    }

    return formatMcpSuccess({
      summary: `Task ${failed.task.key} ditandai gagal (retryable=${failed.task.retryable}).`,
      data: {
        task_key: failed.task.key,
        status: failed.task.status,
        retryable: failed.task.retryable,
      },
      nextSteps: failed.task.retryable
        ? ["Panggil get_next_task untuk melanjutkan ke task lain."]
        : [
            "Task memerlukan bantuan user (retryable=false). Jelaskan masalahnya ke user, lalu panggil get_next_task jika ada task lain yang independen.",
          ],
    });
  },
};

