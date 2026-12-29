import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { completeTaskTx } from "@/db/repositories/tasks-repo";
import { completeTaskSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getCompleteTaskNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const completeTaskTool: McpToolDefinition<typeof completeTaskSchema> = {
  name: "complete_task",
  description:
    "Menandai task selesai (done) beserta ringkasan hasil dan daftar file yang diubah. Untuk task UI/foundation DesignKit, wajib memverifikasi pemasangan primitif motion (MotionProvider, SplitWordsHeading, RevealCard, RevealSection), whileInView + whileHover, ScrollTrigger, prefers-reduced-motion, kesetiaan tampilan, dan state (empty/loading/error) di summary.",
  inputSchema: completeTaskSchema,
  fixHint:
    "Berikan project_id UUID, task_key (T-001..), summary (10..1500 karakter, cantumkan verifikasi build/test serta kesetiaan UI, state, primitif motion SplitWordsHeading/RevealCard, ScrollTrigger, dan prefers-reduced-motion untuk task desain), dan files_changed opsional.",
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
      if (completed.code === "FORBIDDEN_STAGE") {
        return formatMcpError({
          code: "FORBIDDEN_STAGE",
          problem:
            "Task belum dapat diselesaikan karena tahap eksekusi proyek belum disetujui atau belum siap.",
          fix: "Pastikan proyek sudah berada pada tahap eksekusi yang disetujui melalui get_project_status.",
        });
      }
      if (completed.code === "CONFLICT") {
        return formatMcpError({
          code: "CONFLICT",
          problem: `Task "${input.task_key}" berstatus "${completed.currentStatus}" dan belum diklaim (in_progress).`,
          fix: "Panggil get_next_task terlebih dahulu untuk mengklaim task yang siap dikerjakan.",
        });
      }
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
      nextSteps: getCompleteTaskNextSteps(project.language, completed.allDone),
    });
  },
};

