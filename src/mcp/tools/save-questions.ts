import { assertAllowedStageForTool } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { saveQuestionsTx } from "@/db/repositories/questions-repo";
import {
  getTemplateBySlug,
  listActiveTemplates,
} from "@/db/repositories/templates-repo";
import { saveQuestionsSchema } from "@/lib/schemas/questions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getSaveQuestionsNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const saveQuestionsTool: McpToolDefinition<typeof saveQuestionsSchema> =
  {
    name: "save_questions",
    description:
      "Menyimpan 3 sampai 8 pertanyaan klarifikasi untuk dijawab oleh pengguna di halaman web (pertanyaan pilihan mendukung 2 hingga 30 opsi terstruktur { label, description } dengan keterangan maksud/alur kerja untuk tooltip), serta dapat mengisi metadata platforms/storage_mode/template_slug secara opsional bila masih kosong pada project.",
    inputSchema: saveQuestionsSchema,
    fixHint:
      "Pastikan 3..8 pertanyaan memiliki key kebab-case unik dan pertanyaan select memiliki 2..30 opsi berupa objek { label (maks 40 karakter), description (10..280 karakter) }.",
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
          options: [
            {
              label: "Catat transaksi",
              description: "Langsung membuka form input item dan nominal transaksi baru di awal sesi.",
            },
            {
              label: "Lihat laporan",
              description: "Menampilkan ringkasan transaksi harian dan saldo kas sebelum melakukan input.",
            },
          ],
        },
        {
          key: "fitur-wajib",
          text: "Fitur mana saja yang Anda inginkan di versi pertama?",
          type: "multi_select",
          options: [
            {
              label: "Kasir cepat",
              description: "Pilih produk dari daftar atau barcode, hitung total otomatis, lalu simpan pembayaran.",
            },
            {
              label: "Pantau stok",
              description: "Stok berkurang otomatis tiap penjualan dan memberi tanda saat mendekati batas minimum.",
            },
            {
              label: "Cetak struk",
              description: "Cetak nota transaksi ke printer thermal atau bagikan struk digital ke pelanggan.",
            },
            {
              label: "Laporan harian",
              description: "Rekap omzet, laba kotor, dan produk terlaris per hari atau rentang tanggal.",
            },
          ],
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

      const warnings: string[] = [];
      let resolvedTemplateSlug: string | null | undefined = undefined;
      if (input.template_slug && !project.templateSlug) {
        const tpl = await getTemplateBySlug(input.template_slug);
        if (tpl) {
          resolvedTemplateSlug = tpl.slug;
        } else {
          const available = await listActiveTemplates();
          const slugs = available.map((item) => item.slug).join(", ");
          warnings.push(
            `template_slug "${input.template_slug}" tidak ditemukan sehingga diabaikan. Pilihan yang tersedia: ${slugs}.`,
          );
        }
      }

      const saved = await saveQuestionsTx(
        ctx.auth.userId,
        project.id,
        input.questions,
        {
          platforms: input.platforms,
          storageMode: input.storage_mode,
          templateSlug: resolvedTemplateSlug,
        },
      );

      if (!saved.ok) {
        if (saved.code === "FORBIDDEN_STAGE") {
          return formatMcpError({
            code: "FORBIDDEN_STAGE",
            problem:
              "Pertanyaan tidak dapat disimpan karena proyek sudah melewati tahap klarifikasi.",
            fix: "Periksa status proyek melalui get_project_status.",
          });
        }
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
          platforms: saved.project.platforms ?? [],
          storage_mode: saved.project.storageMode ?? null,
          template: saved.project.templateSlug ?? null,
          ...(saved.metadataBackfilled.length > 0
            ? { metadata_filled: saved.metadataBackfilled }
            : {}),
          ...(warnings.length > 0 ? { warnings } : {}),
        },
        nextSteps: getSaveQuestionsNextSteps({
          language: project.language,
          answerUrl,
        }),
      });
    },
  };

