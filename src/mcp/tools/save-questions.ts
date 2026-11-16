import { assertAllowedStageForTool } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { saveQuestionsTx } from "@/db/repositories/questions-repo";
import { saveQuestionsSchema } from "@/lib/schemas/questions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getSaveQuestionsNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const saveQuestionsTool: McpToolDefinition<typeof saveQuestionsSchema> =
  {
    name: "save_questions",
    description:
      "Menyimpan 3 sampai 7 pertanyaan klarifikasi untuk dijawab oleh pengguna di halaman web.",
    inputSchema: saveQuestionsSchema,
    fixHint:
      "Pastikan 3..7 pertanyaan memiliki key kebab-case unik dan pertanyaan select memiliki 2..6 opsi (maks 40 karakter).",
    example: {
      project_id: "<uuid>",
      questions: [
        {
          key: "pengguna-utama",
          text: "Siapa pengguna utama aplikasi ini?",
          type: "text",
        },
        {
          key: "aksi-pertama",
          text: "Aksi pertama saat membuka aplikasi?",
          type: "single_select",
          options: ["Catat transaksi", "Lihat laporan"],
        },
        {
          key: "fitur-wajib",
          text: "Pilih 3 fitur paling wajib:",
          type: "multi_select",
          options: ["Kasir", "Stok", "Struk", "Laporan"],
          max_select: 3,
        },
      ],
    },
    async execute(input, ctx) {
      const project = await getProjectForUser(
        ctx.auth.userId,
        input.project_id,
      );
      if (!project) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Project "${input.project_id}" tidak ditemukan.`,
          fix: "Periksa project_id melalui list_projects.",
        });
      }

      const stageCheck = assertAllowedStageForTool(
        project.stage,
        "save_questions",
      );
      if (!stageCheck.allowed) {
        return formatMcpError({
          code: stageCheck.code,
          problem: stageCheck.problem,
          fix: stageCheck.fix,
        });
      }

      const saved = await saveQuestionsTx(
        ctx.auth.userId,
        project.id,
        input.questions,
      );

      if (!saved.ok) {
        if (saved.code === "CONFLICT") {
          return formatMcpError({
            code: "CONFLICT",
            problem:
              "Pertanyaan tidak dapat ditimpa karena pengguna sudah mulai menjawab atau mengirimkan jawaban.",
            fix: "Panggil get_answers untuk membaca jawaban yang sudah ada.",
          });
        }
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Project "${input.project_id}" tidak ditemukan.`,
          fix: "Periksa project_id melalui list_projects.",
        });
      }

      const answerUrl = `${ctx.appBaseUrl}/app/p/${project.id}/questions`;
      return formatMcpSuccess({
        summary: `${saved.questions.length} pertanyaan tersimpan untuk project "${project.title}".`,
        data: {
          question_count: saved.questions.length,
          answer_url: answerUrl,
        },
        nextSteps: getSaveQuestionsNextSteps({
          language: project.language,
          answerUrl,
        }),
      });
    },
  };

