import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { validateStructureInput } from "@/core/structure-validator";
import { replaceProjectStructureTx } from "@/db/repositories/features-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { saveStructureSchema } from "@/lib/schemas/structure";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getSaveStructureNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const saveStructureTool: McpToolDefinition<typeof saveStructureSchema> =
  {
    name: "save_structure",
    description:
      "Menyimpan peta fitur utama (3-24) beserta sub-fitur (1-12), fase (1-6), batasan (constraints), dan hal yang dilarang dibuat (non_goals). Mengganti seluruh struktur sebelumnya jika belum ada task.",
    inputSchema: saveStructureSchema,
    fixHint:
      "Koreksi daftar fitur (3..24 fitur, 1..12 sub_features, minimal 1 fitur Fase 1, key kebab-case unik, dan wajib minimal 1 constraints + 1 non_goals untuk setiap fitur Fase 1) lalu panggil ulang save_structure.",
    example: {
      project_id: "<uuid>",
      features: [
        {
          key: "layar-kasir",
          title: "Layar Kasir",
          description: "Antarmuka utama untuk mencatat penjualan.",
          phase: 1,
          priority: "high",
          constraints: ["Hanya transaksi tunai Rupiah tanpa pajak/diskon bertingkat"],
          non_goals: ["Tidak mengintegrasikan payment gateway atau login multi-kasir"],
          sub_features: [
            {
              key: "pilih-barang",
              title: "Pilih Barang",
              description: "Cari dan tambahkan barang ke keranjang.",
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
        "save_structure",
        { answersSubmitted: project.answersSubmittedAt !== null },
      );
      if (!stageCheck.allowed) {
        return formatMcpError({
          code: stageCheck.code,
          problem: stageCheck.problem,
          fix: stageCheck.fix,
        });
      }

      const validation = validateStructureInput(input);
      if (!validation.valid) {
        return formatMcpError({
          code: "VALIDATION_FAILED",
          problem: `\n${validation.errors.map((e) => `- ${e}`).join("\n")}`,
          fix: "Perbaiki kesalahan di atas lalu panggil ulang save_structure dengan seluruh daftar fitur.",
          example: saveStructureTool.example,
        });
      }

      const saved = await replaceProjectStructureTx({
        userId: ctx.auth.userId,
        projectId: project.id,
        summary: input.summary,
        features: input.features,
        source: "mcp",
      });

      if (!saved.ok) {
        if (saved.code === "FORBIDDEN_STAGE") {
          return formatMcpError({
            code: "FORBIDDEN_STAGE",
            problem:
              saved.message ??
              "Struktur tidak dapat ditimpa lewat MCP pada tahap proyek saat ini.",
            fix: "Periksa status proyek melalui get_project_status.",
          });
        }
        if (saved.code === "CONFLICT") {
          return formatMcpError({
            code: "CONFLICT",
            problem:
              "Struktur tidak bisa ditimpa lewat MCP karena project sudah memiliki task.",
            fix: "Minta user mengedit struktur langsung lewat dashboard web atau menghapus task terlebih dahulu.",
          });
        }
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Project "${input.project_id}" tidak ditemukan.`,
          fix: "Periksa project_id melalui list_projects.",
        });
      }

      const mapUrl = `${ctx.appBaseUrl}/app/p/${project.id}/map`;
      return formatMcpSuccess({
        summary: `Struktur berisi ${saved.featureCount} fitur utama tersimpan untuk "${project.title}".`,
        data: {
          project_id: project.id,
          feature_count: saved.featureCount,
          map_url: mapUrl,
        },
        nextSteps: getSaveStructureNextSteps(project.language, mapUrl, {
          structureApproved:
            Boolean(project.structureApprovedAt) ||
            stageAtLeast(project.stage, "prd"),
        }),
      });
    },
  };

