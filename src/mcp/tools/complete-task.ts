import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { completeTaskTx } from "@/db/repositories/tasks-repo";
import { completeTaskSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getImplementationLoopSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const completeTaskTool: McpToolDefinition<typeof completeTaskSchema> = {
  name: "complete_task",
  description:
    "Menandai task selesai (done) beserta ringkasan hasil dan daftar file yang diubah.",
  inputSchema: completeTaskSchema,
  fixHint:
    "Berikan project_id UUID, task_key (T-001..), summary (10..1500 karakter), dan files_changed opsional.",
  example: {
    project_id: "<uuid>",
    task_key: "T-001",
    summary: "Berhasil membuat skema database dan verifikasi migrasi lulus.",
    files_changed: ["src/db/schema.ts"],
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

    const stageCheck = assertAllowedStageForTool(
      project.stage,
      "complete_task",
      {
        executionApproved:
          Boolean(project.executionApprovedAt) ||
          stageAtLeast(project.stage, "implementation"),
      },
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const completed = await completeTaskTx({
      userId: ctx.auth.userId,
      projectId: project.id,
      taskKey: input.task_key,
      summary: input.summary,
      filesChanged: input.files_changed,
    });

    if (!completed.ok) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Task "${input.task_key}" tidak ditemukan pada project ini.`,
        fix: "Periksa daftar task melalui list_tasks.",
      });
    }

    return formatMcpSuccess({
      summary: completed.allDone
        ? `Task ${completed.task.key} selesai. Seluruh task pada "${project.title}" telah selesai!`
        : `Task ${completed.task.key} selesai.`,
      data: {
        task_key: completed.task.key,
        status: completed.task.status,
        all_done: completed.allDone,
      },
      nextSteps: completed.allDone
        ? [
            "Seluruh task sudah berstatus done! Laporkan ringkasan hasil akhir ke pengguna.",
          ]
        : [
            "Panggil get_next_task untuk mengambil task berikutnya.",
            ...getImplementationLoopSteps(project.language),
          ],
    });
  },
};

