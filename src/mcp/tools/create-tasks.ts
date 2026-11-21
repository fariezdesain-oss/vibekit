import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { createTasksTx } from "@/db/repositories/tasks-repo";
import { createTasksSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getCreateTasksNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const createTasksTool: McpToolDefinition<typeof createTasksSchema> = {
  name: "create_tasks",
  description:
    "Membuat daftar task implementasi (1..100 per panggilan) yang terikat pada fitur di struktur dan bebas siklus dependensi.",
  inputSchema: createTasksSchema,
  fixHint:
    "Pastikan setiap task punya key unik T-001.., feature_key dan sub_feature_key ada di struktur, serta depends_on tidak membentuk siklus.",
  example: {
    project_id: "<uuid>",
    mode: "append",
    tasks: [
      {
        key: "T-001",
        title: "Inisialisasi proyek dan konfigurasi database",
        description:
          "Setup struktur folder dasar dan koneksi PostgreSQL sesuai tech_stack di PRD.",
        feature_key: "layar-kasir",
        sub_feature_key: "pilih-barang",
        phase: 1,
        priority: "high",
        acceptance_criteria: [
          "Aplikasi dapat dijalankan secara lokal tanpa error",
        ],
        depends_on: [],
      },
    ],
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
      "create_tasks",
      {
        prdApproved:
          Boolean(project.prdApprovedAt) ||
          stageAtLeast(project.stage, "tasks"),
      },
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const saved = await createTasksTx({
      userId: ctx.auth.userId,
      projectId: project.id,
      mode: input.mode,
      items: input.tasks,
    });

    if (!saved.ok) {
      if (saved.code === "NOT_FOUND") {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Project "${input.project_id}" tidak ditemukan.`,
          fix: "Periksa project_id melalui list_projects.",
        });
      }
      if (saved.code === "CONFLICT" || saved.code === "QUOTA_EXCEEDED") {
        return formatMcpError({
          code: "CONFLICT",
          problem: saved.errors.join(" "),
          fix: "Gunakan mode 'append' dengan key task baru, atau selesaikan/kurangi task agar tidak melebihi 500 task.",
        });
      }
      return formatMcpError({
        code: "VALIDATION_FAILED",
        problem: `\n${saved.errors.map((e) => `- ${e}`).join("\n")}`,
        fix: "Periksa field yang bermasalah terhadap get_structure lalu panggil ulang create_tasks.",
        example: createTasksTool.example,
      });
    }

    const tasksUrl = `${ctx.appBaseUrl}/app/p/${project.id}/tasks`;
    return formatMcpSuccess({
      summary: `${saved.tasks.length} task tersimpan untuk project "${project.title}".`,
      data: {
        created_count: saved.tasks.length,
        tasks_url: tasksUrl,
      },
      nextSteps: getCreateTasksNextSteps(project.language, tasksUrl, {
        executionApproved:
          Boolean(project.executionApprovedAt) ||
          stageAtLeast(project.stage, "implementation"),
      }),
    });
  },
};

