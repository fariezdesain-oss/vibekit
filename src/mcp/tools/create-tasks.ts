import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { createTasksTx } from "@/db/repositories/tasks-repo";
import { createTasksSchema } from "@/lib/schemas/task";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import {
  getCreateTasksNextSteps,
  getUnlinkedDesignPagesSteps,
} from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const createTasksTool: McpToolDefinition<typeof createTasksSchema> = {
  name: "create_tasks",
  description:
    "Membuat daftar task implementasi (1..100 per panggilan) yang terikat pada fitur di struktur (atau feature_key '_foundation' untuk task setup/tema lintas fitur), bebas siklus dependensi, dan opsional menautkan design_page_key untuk task UI DesignKit.",
  inputSchema: createTasksSchema,
  fixHint:
    "Pastikan setiap task punya key unik T-001.., feature_key ada di struktur (atau '_foundation' tanpa sub_feature_key untuk setup/fondasi), out_of_scope terisi jika fitur belum punya non_goals, design_page_key valid (jika ada DesignKit), serta depends_on tidak membentuk siklus.",
  example: {
    project_id: "<uuid>",
    mode: "append",
    tasks: [
      {
        key: "T-001",
        title: "Bangun layar kasir dan keranjang sesuai DesignKit",
        description:
          "Implementasi UI kasir dengan data contoh mengikuti DESIGN.md dan token --vk-*.",
        feature_key: "layar-kasir",
        sub_feature_key: "pilih-barang",
        phase: 1,
        priority: "high",
        design_page_key: "layar-kasir",
        acceptance_criteria: [
          "Tampilan layar kasir sesuai halaman DesignKit layar-kasir",
        ],
        out_of_scope: [
          "Jangan menambahkan modul autentikasi atau integrasi payment gateway eksternal.",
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
      if (saved.code === "FORBIDDEN_STAGE") {
        return formatMcpError({
          code: "FORBIDDEN_STAGE",
          problem: saved.errors.join(" "),
          fix: "Pastikan PRD sudah lengkap dan disetujui user sebelum memanggil create_tasks.",
        });
      }
      if (saved.code === "CONFLICT" || saved.code === "QUOTA_EXCEEDED") {
        return formatMcpError({
          code: "CONFLICT",
          problem: saved.errors.join(" "),
          fix: `Gunakan mode 'append' dengan key task baru, atau selesaikan/kurangi task agar tidak melebihi ${1_000} task.`,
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
    const unlinkedDesignPages = saved.unlinkedDesignPages ?? [];
    const baseNextSteps = getCreateTasksNextSteps(project.language, tasksUrl, {
      executionApproved:
        Boolean(project.executionApprovedAt) ||
        stageAtLeast(project.stage, "implementation"),
    });
    const nextSteps =
      unlinkedDesignPages.length > 0
        ? [
            ...getUnlinkedDesignPagesSteps(
              project.language,
              unlinkedDesignPages,
              project.id,
            ),
            ...baseNextSteps,
          ]
        : baseNextSteps;

    return formatMcpSuccess({
      summary: `${saved.tasks.length} task tersimpan untuk project "${project.title}".`,
      data: {
        created_count: saved.tasks.length,
        tasks_url: tasksUrl,
        ...(unlinkedDesignPages.length > 0
          ? { unlinked_design_pages: unlinkedDesignPages }
          : {}),
      },
      nextSteps,
    });
  },
};

